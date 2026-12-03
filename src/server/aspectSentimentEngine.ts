import { ThinkingLevel, Type } from '@google/genai';
import {
  ALLOWED_ASPECTS,
  type AspectEvaluationMap,
  type AspectExtractionResult,
  type AspectSentimentOutput,
  type FinalRecommendation,
  type RubricScore,
  type StrategyComparison,
  type StrategyKey,
} from '../shared/types.ts';
import { getGeminiClient } from './gemini.ts';

const MODEL_NAME = 'gemini-3.5-flash-lite';

const EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    aspects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          aspect: { type: Type.STRING },
          sentiment: { type: Type.STRING },
          evidence: { type: Type.STRING },
        },
        required: ['aspect', 'sentiment', 'evidence'],
      },
    },
    overall_sentiment: { type: Type.STRING },
    confidence: { type: Type.NUMBER },
  },
  required: ['aspects', 'overall_sentiment', 'confidence'],
};

const STRICT_V4_EXTRACTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    aspects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          aspect: {
            type: Type.STRING,
            enum: [...ALLOWED_ASPECTS],
          },
          sentiment: {
            type: Type.STRING,
            enum: ['Positive', 'Negative', 'Neutral', 'Mixed'],
          },
          evidence: { type: Type.STRING },
        },
        required: ['aspect', 'sentiment', 'evidence'],
      },
    },
    overall_sentiment: {
      type: Type.STRING,
      enum: ['Positive', 'Negative', 'Neutral', 'Mixed'],
    },
    confidence: { type: Type.NUMBER },
  },
  required: ['aspects', 'overall_sentiment', 'confidence'],
};

const RUBRIC_SCORE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    aspect_coverage: { type: Type.INTEGER },
    evidence_fidelity: { type: Type.INTEGER },
    sentiment_accuracy: { type: Type.INTEGER },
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
    'aspect_coverage',
    'evidence_fidelity',
    'sentiment_accuracy',
    'schema_adherence',
    'overall',
    'major_issues',
    'verdict',
  ],
};

const ASPECT_AUDIT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    evaluation: {
      type: Type.OBJECT,
      properties: {
        v1: RUBRIC_SCORE_SCHEMA,
        v2: RUBRIC_SCORE_SCHEMA,
        v3: RUBRIC_SCORE_SCHEMA,
        v4: RUBRIC_SCORE_SCHEMA,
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

function normalizeExtraction(
  raw: AspectExtractionResult,
  enforceUnknownFallback = false
): AspectExtractionResult {
  const aspects = Array.isArray(raw.aspects)
    ? raw.aspects.map((item) => ({
        aspect: String(item.aspect ?? 'Unknown').trim() || 'Unknown',
        sentiment: String(item.sentiment ?? 'Neutral').trim() || 'Neutral',
        evidence: String(item.evidence ?? ''),
      }))
    : [];

  const finalAspects =
    enforceUnknownFallback && aspects.length === 0
      ? [{ aspect: 'Unknown', sentiment: 'Neutral', evidence: '' }]
      : aspects;

  return {
    aspects: finalAspects,
    overall_sentiment: String(raw.overall_sentiment ?? 'Neutral').trim() || 'Neutral',
    confidence: clampConfidence(Number(raw.confidence)),
  };
}

async function runAspectV1ZeroShot(reviewText: string): Promise<AspectExtractionResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Extract product aspects and sentiment from this review as JSON with fields: aspects (array of {aspect, sentiment, evidence}), overall_sentiment, and confidence (0 to 1):\n\n"${reviewText}"`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: EXTRACTION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeExtraction(
    parseJsonResponse<AspectExtractionResult>(response.text, 'aspect_v1_zero_shot')
  );
}

async function runAspectV2RoleBased(reviewText: string): Promise<AspectExtractionResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Extract aspects, aspect-level sentiments, supporting evidence phrases, overall sentiment, and confidence from this review:\n\n"${reviewText}"`,
      config: {
        systemInstruction:
          'You are a senior NLP review analyst specializing in aspect-based sentiment analysis for consumer products. Apply professional judgement to identify distinct product aspects, assign accurate sentiments, and extract concise supporting evidence.',
        responseMimeType: 'application/json',
        responseSchema: EXTRACTION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeExtraction(
    parseJsonResponse<AspectExtractionResult>(response.text, 'aspect_v2_role_based')
  );
}

async function runAspectV3FewShot(reviewText: string): Promise<AspectExtractionResult> {
  const ai = getGeminiClient();
  const prompt = `Extract aspects from the target review by matching patterns from these three reference examples.

Ex1: "Battery drains fast but sound is crisp."
-> {"aspects":[{"aspect":"Battery Life","sentiment":"Negative","evidence":"battery drains fast"},{"aspect":"Sound Quality","sentiment":"Positive","evidence":"sound is crisp"}],"overall_sentiment":"Mixed","confidence":0.92}

Ex2: "Mic is fine, nothing special."
-> {"aspects":[{"aspect":"Microphone","sentiment":"Neutral","evidence":"mic is fine, nothing special"}],"overall_sentiment":"Neutral","confidence":0.85}

Ex3: "Superb comfort for long hours."
-> {"aspects":[{"aspect":"Comfort","sentiment":"Positive","evidence":"superb comfort for long hours"}],"overall_sentiment":"Positive","confidence":0.91}

Target review: "${reviewText}"`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: EXTRACTION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeExtraction(
    parseJsonResponse<AspectExtractionResult>(response.text, 'aspect_v3_few_shot')
  );
}

async function runAspectV4Structured(reviewText: string): Promise<AspectExtractionResult> {
  const ai = getGeminiClient();
  const systemInstruction = `You are the ReviewMind Strict Aspect Sentiment Extractor. Follow every rule exactly:
- aspect MUST be one of: Battery Life, Sound Quality, Comfort, Microphone, Build Quality, Connectivity, Charging, Price, Other, Unknown.
- evidence MUST be an EXACT verbatim substring copied character-for-character from the review text (preserve original wording and casing). Never paraphrase or invent words.
- If no specific product aspect is mentioned in the review text, return exactly one item: {"aspect": "Unknown", "sentiment": "Neutral", "evidence": ""}.
- sentiment and overall_sentiment MUST be one of: Positive, Negative, Neutral, Mixed.
- confidence MUST be a calibrated float in [0, 1] reflecting actual certainty (lower for vague, ambiguous, or no-aspect reviews; higher for explicit aspect statements with clear polarity).`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Extract aspects strictly following the ReviewMind schema from this review:\n\n"${reviewText}"`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: STRICT_V4_EXTRACTION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );
  return normalizeExtraction(
    parseJsonResponse<AspectExtractionResult>(response.text, 'aspect_v4_structured'),
    true
  );
}

function buildDeterministicGroundingReport(
  reviewText: string,
  extractions: Record<StrategyKey, AspectExtractionResult>
): Record<
  StrategyKey,
  {
    aspect_count: number;
    exact_substring_matches: number;
    case_insensitive_matches: number;
    non_verbatim_evidences: string[];
    out_of_taxonomy_aspects: string[];
  }
> {
  const allowedSet = new Set<string>(ALLOWED_ASPECTS);
  const lowerReview = reviewText.toLowerCase();

  const keys: StrategyKey[] = ['v1', 'v2', 'v3', 'v4'];
  const report = {} as Record<
    StrategyKey,
    {
      aspect_count: number;
      exact_substring_matches: number;
      case_insensitive_matches: number;
      non_verbatim_evidences: string[];
      out_of_taxonomy_aspects: string[];
    }
  >;

  for (const key of keys) {
    const ext = extractions[key];
    let exactCount = 0;
    let ciCount = 0;
    const nonVerbatim: string[] = [];
    const outOfTax: string[] = [];

    for (const item of ext.aspects) {
      if (!allowedSet.has(item.aspect)) {
        outOfTax.push(item.aspect);
      }
      if (item.aspect === 'Unknown' && item.evidence === '') {
        exactCount++;
        ciCount++;
      } else if (item.evidence && reviewText.includes(item.evidence)) {
        exactCount++;
        ciCount++;
      } else if (item.evidence && lowerReview.includes(item.evidence.toLowerCase())) {
        ciCount++;
        nonVerbatim.push(`"${item.evidence}" (casing differs)`);
      } else {
        nonVerbatim.push(`"${item.evidence}" (not found in review text)`);
      }
    }

    report[key] = {
      aspect_count: ext.aspects.length,
      exact_substring_matches: exactCount,
      case_insensitive_matches: ciCount,
      non_verbatim_evidences: nonVerbatim,
      out_of_taxonomy_aspects: outOfTax,
    };
  }

  return report;
}

function normalizeRubricScore(score: RubricScore): RubricScore {
  const aspect_coverage = clampRubricInt(score.aspect_coverage);
  const evidence_fidelity = clampRubricInt(score.evidence_fidelity);
  const sentiment_accuracy = clampRubricInt(score.sentiment_accuracy);
  const schema_adherence = clampRubricInt(score.schema_adherence);
  const overall = clampRubricInt(score.overall);
  const major_issues = Array.isArray(score.major_issues)
    ? score.major_issues.map((s) => String(s).trim()).filter(Boolean)
    : [];
  const verdict = score.verdict === 'pass' || score.verdict === 'revise' ? score.verdict : overall >= 4 ? 'pass' : 'revise';

  return {
    aspect_coverage,
    evidence_fidelity,
    sentiment_accuracy,
    schema_adherence,
    overall,
    major_issues,
    verdict,
  };
}

async function runAspectAudit(
  reviewText: string,
  extractions: {
    v1_zero_shot: AspectExtractionResult;
    v2_role_based: AspectExtractionResult;
    v3_few_shot: AspectExtractionResult;
    v4_structured: AspectExtractionResult;
  }
): Promise<{
  evaluation: AspectEvaluationMap;
  comparison: StrategyComparison;
  recommendation: FinalRecommendation;
}> {
  const ai = getGeminiClient();

  const groundingReport = buildDeterministicGroundingReport(reviewText, {
    v1: extractions.v1_zero_shot,
    v2: extractions.v2_role_based,
    v3: extractions.v3_few_shot,
    v4: extractions.v4_structured,
  });

  const auditPrompt = `Evaluate and compare the four aspect sentiment extraction strategies (v1, v2, v3, v4) executed on the same review.

Review text:
"${reviewText}"

Extractions returned by each version:
v1 (zero-shot): ${JSON.stringify(extractions.v1_zero_shot)}
v2 (role-based): ${JSON.stringify(extractions.v2_role_based)}
v3 (few-shot): ${JSON.stringify(extractions.v3_few_shot)}
v4 (structured): ${JSON.stringify(extractions.v4_structured)}

Deterministic substring & taxonomy verification facts (ground truth):
${JSON.stringify(groundingReport)}

TASK B — QUALITY EVALUATION OF THE EXTRACTION
Score EACH version (v1, v2, v3, v4) on integers 1–5. Reward factual grounding, not fluency:
- aspect_coverage (1–5): did it find all clearly mentioned aspects without hallucinating unmentioned ones?
- evidence_fidelity (1–5): is every evidence string an exact verbatim quote from the review text? (Use the deterministic substring facts above!)
- sentiment_accuracy (1–5): is each aspect's sentiment and overall_sentiment accurate?
- schema_adherence (1–5): does it match the required JSON shape and canonical aspect taxonomy?
- overall (1–5): integer summary score.
- major_issues: list concrete defects (empty array [] if none).
- verdict: "pass" if production-acceptable (generally overall >= 4 and no major grounding failures), else "revise".

TASK C — FOUR-WAY COMPARISON
Compare v1–v4 on:
- accuracy: how many aspects and sentiments match the best extraction
- consistency: confidence plausibility (does confidence reflect accuracy and ambiguity?)
- reasoning_quality: how well the extracted evidence supports each aspect
Pick a winner ("v1", "v2", "v3", or "v4") for each dimension. Explain in exactly ONE crisp sentence per winner. Provide concise per_version_notes for v1–v4.

TASK D — FINAL RECOMMENDATION
Recommend the best version for production ("v1", "v2", "v3", or "v4"), explain why, and state the key improvement needed for each version (v1, v2, v3, v4).`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: auditPrompt,
      config: {
        systemInstruction:
          'You are an impartial NLP evaluation auditor. Base every rubric score and winner strictly on factual grounding, exact substring evidence fidelity, aspect coverage, and calibrated confidence.',
        responseMimeType: 'application/json',
        responseSchema: ASPECT_AUDIT_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );

  const parsed = parseJsonResponse<{
    evaluation: AspectEvaluationMap;
    comparison: StrategyComparison;
    recommendation: FinalRecommendation;
  }>(response.text, 'aspect_audit');

  const validKey = (k: string): StrategyKey =>
    k === 'v1' || k === 'v2' || k === 'v3' || k === 'v4' ? k : 'v4';

  return {
    evaluation: {
      v1: normalizeRubricScore(parsed.evaluation.v1),
      v2: normalizeRubricScore(parsed.evaluation.v2),
      v3: normalizeRubricScore(parsed.evaluation.v3),
      v4: normalizeRubricScore(parsed.evaluation.v4),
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

export async function runAspectSentimentPipeline(
  reviewText: string
): Promise<AspectSentimentOutput> {
  const targetReview = reviewText.trim();
  if (!targetReview) {
    throw new Error('Review text is required to run four-way aspect sentiment extraction.');
  }

  // Task A: Execute all four extraction strategies in true parallel isolation
  const [v1_zero_shot, v2_role_based, v3_few_shot, v4_structured] = await Promise.all([
    runAspectV1ZeroShot(targetReview),
    runAspectV2RoleBased(targetReview),
    runAspectV3FewShot(targetReview),
    runAspectV4Structured(targetReview),
  ]);

  // Tasks B, C, D: Rubric scoring, 4-way comparison, and production recommendation
  const { evaluation, comparison, recommendation } = await runAspectAudit(targetReview, {
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
  });

  // Return ONE strict JSON object matching the exact output schema
  return {
    review_text: targetReview,
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
    evaluation,
    comparison,
    recommendation,
  };
}
