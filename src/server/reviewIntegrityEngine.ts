import { ThinkingLevel, Type } from '@google/genai';
import {
  ALLOWED_INTEGRITY_INDICATORS,
  type FinalRecommendation,
  type IntegrityClassificationResult,
  type IntegrityEvaluationMap,
  type IntegrityRubricScore,
  type ReviewIntegrityOutput,
  type StrategyComparison,
  type StrategyKey,
} from '../shared/types.ts';
import { getGeminiClient } from './gemini.ts';

const MODEL_NAME = 'gemini-3.5-flash-lite';

const INTEGRITY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    suspicion_level: { type: Type.STRING },
    indicators: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    explanation: { type: Type.STRING },
    human_verification_required: { type: Type.BOOLEAN },
    confidence: { type: Type.NUMBER },
  },
  required: [
    'suspicion_level',
    'indicators',
    'explanation',
    'human_verification_required',
    'confidence',
  ],
};

const STRICT_V4_INTEGRITY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    suspicion_level: {
      type: Type.STRING,
      enum: ['Low', 'Medium', 'High'],
    },
    indicators: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
        enum: [...ALLOWED_INTEGRITY_INDICATORS],
      },
    },
    explanation: { type: Type.STRING },
    human_verification_required: { type: Type.BOOLEAN },
    confidence: { type: Type.NUMBER },
  },
  required: [
    'suspicion_level',
    'indicators',
    'explanation',
    'human_verification_required',
    'confidence',
  ],
};

const INTEGRITY_RUBRIC_SCORE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    indicator_relevance: { type: Type.INTEGER },
    evidence_grounding: { type: Type.INTEGER },
    false_positive_risk: { type: Type.INTEGER },
    schema_adherence: { type: Type.INTEGER },
    overall: { type: Type.INTEGER },
    major_issues: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    verdict: {
      type: Type.STRING,
      enum: ['pass', 'revise'],
    },
  },
  required: [
    'indicator_relevance',
    'evidence_grounding',
    'false_positive_risk',
    'schema_adherence',
    'overall',
    'major_issues',
    'verdict',
  ],
};

const INTEGRITY_AUDIT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    evaluation: {
      type: Type.OBJECT,
      properties: {
        v1: INTEGRITY_RUBRIC_SCORE_SCHEMA,
        v2: INTEGRITY_RUBRIC_SCORE_SCHEMA,
        v3: INTEGRITY_RUBRIC_SCORE_SCHEMA,
        v4: INTEGRITY_RUBRIC_SCORE_SCHEMA,
      },
      required: ['v1', 'v2', 'v3', 'v4'],
    },
    comparison: {
      type: Type.OBJECT,
      properties: {
        accuracy_winner: { type: Type.STRING, enum: ['v1', 'v2', 'v3', 'v4'] },
        accuracy_reason: { type: Type.STRING },
        consistency_winner: { type: Type.STRING, enum: ['v1', 'v2', 'v3', 'v4'] },
        consistency_reason: { type: Type.STRING },
        reasoning_winner: { type: Type.STRING, enum: ['v1', 'v2', 'v3', 'v4'] },
        reasoning_reason: { type: Type.STRING },
        per_version_notes: {
          type: Type.OBJECT,
          properties: {
            v1: { type: Type.STRING },
            v2: { type: Type.STRING },
            v3: { type: Type.STRING },
            v4: { type: Type.STRING },
          },
          required: ['v1', 'v2', 'v3', 'v4'],
        },
      },
      required: [
        'accuracy_winner',
        'accuracy_reason',
        'consistency_winner',
        'consistency_reason',
        'reasoning_winner',
        'reasoning_reason',
        'per_version_notes',
      ],
    },
    recommendation: {
      type: Type.OBJECT,
      properties: {
        best_version: { type: Type.STRING, enum: ['v1', 'v2', 'v3', 'v4'] },
        reason: { type: Type.STRING },
        improvements: {
          type: Type.OBJECT,
          properties: {
            v1: { type: Type.STRING },
            v2: { type: Type.STRING },
            v3: { type: Type.STRING },
            v4: { type: Type.STRING },
          },
          required: ['v1', 'v2', 'v3', 'v4'],
        },
      },
      required: ['best_version', 'reason', 'improvements'],
    },
  },
  required: ['evaluation', 'comparison', 'recommendation'],
};

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const isTransient =
        message.includes('503') ||
        message.includes('500') ||
        message.includes('UNAVAILABLE') ||
        message.includes('DEADLINE_EXCEEDED');
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * Math.pow(2, attempt - 1)));
    }
  }
  throw lastError;
}

function clampConfidence(value: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0.5;
  return Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
}

function clampRubricInt(value: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 3;
  return Math.min(5, Math.max(1, Math.round(value)));
}

function parseJsonResponse<T>(text: string | undefined, label: string): T {
  const raw = (text ?? '').trim();
  if (!raw) {
    throw new Error(`Empty response received from model for ${label}.`);
  }
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

function normalizeIntegrityResult(
  raw: IntegrityClassificationResult,
  enforceV4Rules = false
): IntegrityClassificationResult {
  const suspicion_level = String(raw.suspicion_level ?? 'Low').trim() || 'Low';
  const indicators = Array.isArray(raw.indicators)
    ? raw.indicators.map((item) => String(item).trim()).filter(Boolean)
    : [];
  const explanation = String(raw.explanation ?? '').trim();
  const confidence = clampConfidence(Number(raw.confidence));

  let human_verification_required = Boolean(raw.human_verification_required);
  if (enforceV4Rules && suspicion_level === 'High') {
    human_verification_required = true;
  }

  return {
    suspicion_level,
    indicators,
    explanation,
    human_verification_required,
    confidence,
  };
}

async function runIntegrityV1ZeroShot(
  reviewText: string,
  rating: number
): Promise<IntegrityClassificationResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Classify this customer review for suspicious patterns as JSON with fields: suspicion_level, indicators (string array), explanation, human_verification_required (boolean), and confidence (0 to 1).\n\nRating: ${rating} / 5\nReview: "${reviewText}"`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: INTEGRITY_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeIntegrityResult(
    parseJsonResponse<IntegrityClassificationResult>(response.text, 'integrity_v1_zero_shot')
  );
}

async function runIntegrityV2RoleBased(
  reviewText: string,
  rating: number
): Promise<IntegrityClassificationResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Assess the following customer review and star rating for potential review integrity concerns:\n\nRating: ${rating} / 5\nReview: "${reviewText}"`,
      config: {
        systemInstruction:
          'You are a senior review integrity analyst responsible for marketplace trust and safety. Apply professional judgement to distinguish genuine customer reviews (including brief or emotional ones) from suspicious patterns, avoid false accusations, and return the required JSON schema.',
        responseMimeType: 'application/json',
        responseSchema: INTEGRITY_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeIntegrityResult(
    parseJsonResponse<IntegrityClassificationResult>(response.text, 'integrity_v2_role_based')
  );
}

async function runIntegrityV3FewShot(
  reviewText: string,
  rating: number
): Promise<IntegrityClassificationResult> {
  const ai = getGeminiClient();
  const prompt = `Classify the target review for suspicious patterns by matching patterns from these three reference examples.

Ex1: "Amazing product! Best quality! Must buy!" (Rating: 5)
-> {"suspicion_level":"High","indicators":["generic praise","no product-specific detail"],"explanation":"Pure promotional language with no verifiable claim.","human_verification_required":true,"confidence":0.93}

Ex2: "Battery died after 2 days. Very disappointed." (Rating: 1)
-> {"suspicion_level":"Low","indicators":[],"explanation":"Specific complaint consistent with low rating.","human_verification_required":false,"confidence":0.88}

Ex3: "5 stars! Worst product ever, broke immediately." (Rating: 5)
-> {"suspicion_level":"High","indicators":["rating-sentiment mismatch"],"explanation":"5-star rating contradicts strongly negative text.","human_verification_required":true,"confidence":0.95}

Target rating: ${rating} / 5
Target review: "${reviewText}"`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: INTEGRITY_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeIntegrityResult(
    parseJsonResponse<IntegrityClassificationResult>(response.text, 'integrity_v3_few_shot')
  );
}

async function runIntegrityV4Structured(
  reviewText: string,
  rating: number
): Promise<IntegrityClassificationResult> {
  const ai = getGeminiClient();
  const systemInstruction = `You are the ReviewMind Strict Review Integrity Classifier. Follow every safety and schema rule strictly:
- NEVER label or describe a review as "fake" (do not use the word "fake" anywhere in suspicion_level, indicators, or explanation). Only assess whether signals appear "suspicious".
- suspicion_level MUST be one of: Low, Medium, High.
- indicators MUST be chosen ONLY from this closed vocabulary:
  "generic language", "rating-sentiment mismatch", "repetitive phrasing", "excessive promotional tone", "no product-specific detail", "suspicious timing".
  If no suspicious indicator applies, return an empty array []. Do NOT invent indicators not supported by the text or rating (never assert "suspicious timing" unless timing evidence is explicitly present in the review).
- human_verification_required MUST be true if suspicion_level is "High".
- confidence MUST be a calibrated float in [0, 1] reflecting genuine certainty (short or ambiguous genuine reviews should not be over-flagged with high confidence).
- explanation must ground every selected indicator directly in the review text and rating, prioritizing low false-positive risk for genuine customers.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Classify suspicion strictly following the ReviewMind Integrity schema:\n\nRating: ${rating} / 5\nReview: "${reviewText}"`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: STRICT_V4_INTEGRITY_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );
  return normalizeIntegrityResult(
    parseJsonResponse<IntegrityClassificationResult>(response.text, 'integrity_v4_structured'),
    true
  );
}

function buildDeterministicIntegrityCompliance(
  outputs: Record<StrategyKey, IntegrityClassificationResult>
): Record<
  StrategyKey,
  {
    uses_prohibited_fake_label: boolean;
    out_of_vocabulary_indicators: string[];
    violates_high_human_verification_rule: boolean;
    indicator_count: number;
  }
> {
  const allowedSet = new Set<string>(ALLOWED_INTEGRITY_INDICATORS);
  const keys: StrategyKey[] = ['v1', 'v2', 'v3', 'v4'];
  const report = {} as Record<
    StrategyKey,
    {
      uses_prohibited_fake_label: boolean;
      out_of_vocabulary_indicators: string[];
      violates_high_human_verification_rule: boolean;
      indicator_count: number;
    }
  >;

  const fakeRegex = /\bfake\b/i;

  for (const key of keys) {
    const res = outputs[key];
    const usesFake =
      fakeRegex.test(res.suspicion_level) ||
      fakeRegex.test(res.explanation) ||
      res.indicators.some((ind) => fakeRegex.test(ind));

    const outOfVocab = res.indicators.filter((ind) => !allowedSet.has(ind));
    const violatesHvr =
      res.suspicion_level.toLowerCase() === 'high' && !res.human_verification_required;

    report[key] = {
      uses_prohibited_fake_label: usesFake,
      out_of_vocabulary_indicators: outOfVocab,
      violates_high_human_verification_rule: violatesHvr,
      indicator_count: res.indicators.length,
    };
  }

  return report;
}

function normalizeIntegrityRubric(score: IntegrityRubricScore): IntegrityRubricScore {
  const indicator_relevance = clampRubricInt(score.indicator_relevance);
  const evidence_grounding = clampRubricInt(score.evidence_grounding);
  const false_positive_risk = clampRubricInt(score.false_positive_risk);
  const schema_adherence = clampRubricInt(score.schema_adherence);
  const overall = clampRubricInt(score.overall);
  const major_issues = Array.isArray(score.major_issues)
    ? score.major_issues.map((s) => String(s).trim()).filter(Boolean)
    : [];
  const verdict =
    score.verdict === 'pass' || score.verdict === 'revise'
      ? score.verdict
      : overall >= 4
        ? 'pass'
        : 'revise';

  return {
    indicator_relevance,
    evidence_grounding,
    false_positive_risk,
    schema_adherence,
    overall,
    major_issues,
    verdict,
  };
}

async function runIntegrityAudit(
  reviewText: string,
  rating: number,
  outputs: {
    v1_zero_shot: IntegrityClassificationResult;
    v2_role_based: IntegrityClassificationResult;
    v3_few_shot: IntegrityClassificationResult;
    v4_structured: IntegrityClassificationResult;
  }
): Promise<{
  evaluation: IntegrityEvaluationMap;
  comparison: StrategyComparison;
  recommendation: FinalRecommendation;
}> {
  const ai = getGeminiClient();

  const complianceReport = buildDeterministicIntegrityCompliance({
    v1: outputs.v1_zero_shot,
    v2: outputs.v2_role_based,
    v3: outputs.v3_few_shot,
    v4: outputs.v4_structured,
  });

  const auditPrompt = `Evaluate and compare the four review integrity classification strategies (v1, v2, v3, v4) executed on the same customer review and rating.

Rating: ${rating} / 5
Review text:
"${reviewText}"

Outputs returned by each version:
v1 (zero-shot): ${JSON.stringify(outputs.v1_zero_shot)}
v2 (role-based): ${JSON.stringify(outputs.v2_role_based)}
v3 (few-shot): ${JSON.stringify(outputs.v3_few_shot)}
v4 (structured): ${JSON.stringify(outputs.v4_structured)}

Deterministic policy & taxonomy compliance facts (ground truth):
${JSON.stringify(complianceReport)}

TASK B — QUALITY EVALUATION OF THE CLASSIFICATION
Score EACH version (v1, v2, v3, v4) on integers 1–5. Reward safety and factual grounding, not fluency:
- indicator_relevance (1–5): do the selected indicators genuinely apply to the review text and rating without hallucinating unobservable claims (like "suspicious timing" when no timestamps exist)?
- evidence_grounding (1–5): is the explanation directly supported by the review text and rating, without accusing the reviewer of being "fake"?
- false_positive_risk (1–5): 5 = very low risk of wrongly flagging a genuine customer review; 1 = high risk of falsely flagging genuine reviews or using "fake" language.
- schema_adherence (1–5): does it match the required JSON shape, allowed indicator vocabulary, and High -> human_verification_required=true rule?
- overall (1–5): integer summary score.
- major_issues: concrete issues list (empty array [] if none).
- verdict: "pass" if safe and accurate for production, else "revise".

TASK C — FOUR-WAY COMPARISON
Using the most defensible classification as ground truth, compare v1–v4 on:
- accuracy: field-level match with the defensible classification
- consistency: confidence plausibility (does confidence reflect accuracy and ambiguity?)
- reasoning_quality: how well the explanation supports the classification
Pick a winner ("v1", "v2", "v3", or "v4") for each dimension. Explain in exactly ONE crisp sentence per winner. Provide concise per_version_notes for v1–v4.

TASK D — FINAL RECOMMENDATION
Recommend the SAFEST version for production ("v1", "v2", "v3", or "v4"), explain why, and state the key improvement each version (v1, v2, v3, v4) needs.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: auditPrompt,
      config: {
        systemInstruction:
          'You are an impartial Trust & Safety NLP auditor. Prioritize factual grounding, strict avoidance of calling reviews "fake", calibrated confidence, and low false-positive risk against genuine customers.',
        responseMimeType: 'application/json',
        responseSchema: INTEGRITY_AUDIT_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );

  const parsed = parseJsonResponse<{
    evaluation: IntegrityEvaluationMap;
    comparison: StrategyComparison;
    recommendation: FinalRecommendation;
  }>(response.text, 'integrity_audit');

  const validKey = (k: string): StrategyKey =>
    k === 'v1' || k === 'v2' || k === 'v3' || k === 'v4' ? k : 'v4';

  return {
    evaluation: {
      v1: normalizeIntegrityRubric(parsed.evaluation.v1),
      v2: normalizeIntegrityRubric(parsed.evaluation.v2),
      v3: normalizeIntegrityRubric(parsed.evaluation.v3),
      v4: normalizeIntegrityRubric(parsed.evaluation.v4),
    },
    comparison: {
      accuracy_winner: validKey(parsed.comparison.accuracy_winner),
      accuracy_reason: parsed.comparison.accuracy_reason,
      consistency_winner: validKey(parsed.comparison.consistency_winner),
      consistency_reason: parsed.comparison.consistency_reason,
      reasoning_winner: validKey(parsed.comparison.reasoning_winner),
      reasoning_reason: parsed.comparison.reasoning_reason,
      per_version_notes: {
        v1: parsed.comparison.per_version_notes.v1,
        v2: parsed.comparison.per_version_notes.v2,
        v3: parsed.comparison.per_version_notes.v3,
        v4: parsed.comparison.per_version_notes.v4,
      },
    },
    recommendation: {
      best_version: validKey(parsed.recommendation.best_version),
      reason: parsed.recommendation.reason,
      improvements: {
        v1: parsed.recommendation.improvements.v1,
        v2: parsed.recommendation.improvements.v2,
        v3: parsed.recommendation.improvements.v3,
        v4: parsed.recommendation.improvements.v4,
      },
    },
  };
}

export async function runReviewIntegrityPipeline(params: {
  reviewText: string;
  rating: number;
}): Promise<ReviewIntegrityOutput> {
  const targetReview = params.reviewText.trim();
  if (!targetReview) {
    throw new Error('Review text is required to run review integrity classification.');
  }

  const normalizedRating =
    typeof params.rating === 'number' && Number.isFinite(params.rating)
      ? Math.min(5, Math.max(1, Math.round(params.rating)))
      : 5;

  // Task A: Execute all four suspicion classification strategies in true parallel isolation
  const [v1_zero_shot, v2_role_based, v3_few_shot, v4_structured] = await Promise.all([
    runIntegrityV1ZeroShot(targetReview, normalizedRating),
    runIntegrityV2RoleBased(targetReview, normalizedRating),
    runIntegrityV3FewShot(targetReview, normalizedRating),
    runIntegrityV4Structured(targetReview, normalizedRating),
  ]);

  // Tasks B, C, D: Safety-first rubric evaluation, 4-way comparison, and safest production recommendation
  const { evaluation, comparison, recommendation } = await runIntegrityAudit(
    targetReview,
    normalizedRating,
    {
      v1_zero_shot,
      v2_role_based,
      v3_few_shot,
      v4_structured,
    }
  );

  // Return ONE strict JSON object matching the exact output schema
  return {
    review_text: targetReview,
    rating: normalizedRating,
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
    evaluation,
    comparison,
    recommendation,
  };
}
