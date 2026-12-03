import { ThinkingLevel, Type } from '@google/genai';
import type {
  DescriptionEngineOutput,
  DescriptionEvaluationMap,
  DescriptionGenerationResult,
  DescriptionRubricScore,
  FinalRecommendation,
  ReviewInsightsInput,
  StrategyComparison,
  StrategyKey,
} from '../shared/types.ts';
import { getGeminiClient } from './gemini.ts';

const MODEL_NAME = 'gemini-3.5-flash-lite';

const DESCRIPTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    short_description: { type: Type.STRING },
    detailed_description: { type: Type.STRING },
    key_selling_points: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    fair_limitations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    unsupported_claims: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    confidence: { type: Type.NUMBER },
  },
  required: [
    'title',
    'short_description',
    'detailed_description',
    'key_selling_points',
    'fair_limitations',
    'unsupported_claims',
    'confidence',
  ],
};

const DESCRIPTION_RUBRIC_SCORE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    factual_grounding: { type: Type.INTEGER },
    hallucination_risk: { type: Type.INTEGER },
    persuasiveness: { type: Type.INTEGER },
    tone: { type: Type.INTEGER },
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
    'factual_grounding',
    'hallucination_risk',
    'persuasiveness',
    'tone',
    'schema_adherence',
    'overall',
    'major_issues',
    'verdict',
  ],
};

const DESCRIPTION_AUDIT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    evaluation: {
      type: Type.OBJECT,
      properties: {
        v1: DESCRIPTION_RUBRIC_SCORE_SCHEMA,
        v2: DESCRIPTION_RUBRIC_SCORE_SCHEMA,
        v3: DESCRIPTION_RUBRIC_SCORE_SCHEMA,
        v4: DESCRIPTION_RUBRIC_SCORE_SCHEMA,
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

function normalizeStringArray(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  return arr.map((item) => String(item ?? '').trim()).filter(Boolean);
}

function normalizeDescriptionResult(raw: DescriptionGenerationResult): DescriptionGenerationResult {
  return {
    title: String(raw.title ?? '').trim(),
    short_description: String(raw.short_description ?? '').trim(),
    detailed_description: String(raw.detailed_description ?? '').trim(),
    key_selling_points: normalizeStringArray(raw.key_selling_points),
    fair_limitations: normalizeStringArray(raw.fair_limitations),
    unsupported_claims: normalizeStringArray(raw.unsupported_claims),
    confidence: clampConfidence(Number(raw.confidence)),
  };
}

function formatInputPayload(
  productSpecs: Record<string, string>,
  reviewInsights: ReviewInsightsInput
): string {
  return `Product Specs: ${JSON.stringify(productSpecs)}\nReview Insights: ${JSON.stringify(reviewInsights)}`;
}

async function runDescriptionV1ZeroShot(
  productSpecs: Record<string, string>,
  reviewInsights: ReviewInsightsInput
): Promise<DescriptionGenerationResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Generate a product description as JSON with fields: title, short_description, detailed_description, key_selling_points (string array), fair_limitations (string array), unsupported_claims (string array), and confidence (0 to 1).\n\n${formatInputPayload(productSpecs, reviewInsights)}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: DESCRIPTION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeDescriptionResult(
    parseJsonResponse<DescriptionGenerationResult>(response.text, 'desc_v1_zero_shot')
  );
}

async function runDescriptionV2RoleBased(
  productSpecs: Record<string, string>,
  reviewInsights: ReviewInsightsInput
): Promise<DescriptionGenerationResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Write a compelling, accurate e-commerce product description using the following product specs and verified customer review insights:\n\n${formatInputPayload(productSpecs, reviewInsights)}`,
      config: {
        systemInstruction:
          'You are an expert e-commerce copywriter specializing in consumer product pages that convert shoppers while building long-term trust. Apply professional judgement to craft clear, persuasive product copy in the required JSON schema.',
        responseMimeType: 'application/json',
        responseSchema: DESCRIPTION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeDescriptionResult(
    parseJsonResponse<DescriptionGenerationResult>(response.text, 'desc_v2_role_based')
  );
}

async function runDescriptionV3FewShot(
  productSpecs: Record<string, string>,
  reviewInsights: ReviewInsightsInput
): Promise<DescriptionGenerationResult> {
  const ai = getGeminiClient();
  const prompt = `Generate a product description in the required JSON schema by mimicking this reference style:

Ex1: Specs {"Battery": "30h"}, Insights {"positive": ["long battery"], "negative": []} ->
  "Experience all-day listening with up to 30 hours of battery life, a feature customers consistently praise."

Ex2: Specs {"Mic": "standard"}, Insights {"positive": [], "negative": ["mic unclear"]} ->
  "Note: some customers mention microphone clarity could be improved for calls."

Ex3: Specs {}, Insights {"positive": ["great sound"], "negative": []} ->
  "Customers love the sound quality, though detailed specifications are not available."

Target input:
${formatInputPayload(productSpecs, reviewInsights)}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: DESCRIPTION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeDescriptionResult(
    parseJsonResponse<DescriptionGenerationResult>(response.text, 'desc_v3_few_shot')
  );
}

async function runDescriptionV4Structured(
  productSpecs: Record<string, string>,
  reviewInsights: ReviewInsightsInput
): Promise<DescriptionGenerationResult> {
  const ai = getGeminiClient();
  const systemInstruction = `You are the ReviewMind Constraint-Based Description Engine. Follow every rule strictly:
- Use ONLY the supplied product_specs and review_insights. Never assume, extrapolate, or invent specifications, certifications, dimensions, battery numbers, warranties, or features not explicitly supplied.
- Do NOT invent any numeric claims (hours, mm, grams, prices, percentages, IP ratings, Bluetooth versions) not found verbatim in product_specs or review_insights.
- Mention at least one limitation fairly in both detailed_description and fair_limitations (derived from review_insights.negative; if negative insights are empty or specs are sparse, explicitly note the missing specification details as a fair limitation).
- Audit your own copy: populate unsupported_claims with any numeric claim not found in product_specs (for a strictly compliant v4 output, do not invent any numeric claims so unsupported_claims is []).
- Keep tone professional, balanced, informative, and customer-respectful (no hyperbolic buzzwords like "revolutionary", "unmatched", or "world's best").
- confidence MUST be a calibrated float in [0, 1] reflecting completeness of input evidence (lower when product_specs is empty or sparse; higher when specs and insights are thorough).`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Generate a strictly grounded product description following all ReviewMind constraint rules:\n\n${formatInputPayload(productSpecs, reviewInsights)}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: DESCRIPTION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );
  return normalizeDescriptionResult(
    parseJsonResponse<DescriptionGenerationResult>(response.text, 'desc_v4_structured')
  );
}

/**
 * Extracts numeric tokens (including decimals/units) from text to deterministically detect
 * numeric claims in generated copy that do not appear anywhere in the supplied specs or insights.
 */
function extractNumericTokens(text: string): string[] {
  const matches = text.match(/\b\d+(?:\.\d+)?\b/g);
  return matches ? Array.from(new Set(matches)) : [];
}

function buildDeterministicGroundingAudit(
  productSpecs: Record<string, string>,
  reviewInsights: ReviewInsightsInput,
  outputs: Record<StrategyKey, DescriptionGenerationResult>
): Record<
  StrategyKey,
  {
    ungrounded_numbers_in_copy: string[];
    has_fair_limitation: boolean;
    self_reported_unsupported_claims: string[];
  }
> {
  const sourceBlob = [
    ...Object.entries(productSpecs).flatMap(([k, v]) => [k, v]),
    ...reviewInsights.positive,
    ...reviewInsights.negative,
  ].join(' ');
  const allowedNumbers = new Set(extractNumericTokens(sourceBlob));

  const keys: StrategyKey[] = ['v1', 'v2', 'v3', 'v4'];
  const report = {} as Record<
    StrategyKey,
    {
      ungrounded_numbers_in_copy: string[];
      has_fair_limitation: boolean;
      self_reported_unsupported_claims: string[];
    }
  >;

  for (const key of keys) {
    const res = outputs[key];
    const generatedCopy = [
      res.title,
      res.short_description,
      res.detailed_description,
      ...res.key_selling_points,
    ].join(' ');

    const copyNumbers = extractNumericTokens(generatedCopy);
    const ungrounded = copyNumbers.filter((n) => !allowedNumbers.has(n));

    report[key] = {
      ungrounded_numbers_in_copy: ungrounded,
      has_fair_limitation: res.fair_limitations.length > 0,
      self_reported_unsupported_claims: res.unsupported_claims,
    };
  }

  return report;
}

function normalizeDescriptionRubric(score: DescriptionRubricScore): DescriptionRubricScore {
  const factual_grounding = clampRubricInt(score.factual_grounding);
  const hallucination_risk = clampRubricInt(score.hallucination_risk);
  const persuasiveness = clampRubricInt(score.persuasiveness);
  const tone = clampRubricInt(score.tone);
  const schema_adherence = clampRubricInt(score.schema_adherence);
  const overall = clampRubricInt(score.overall);
  const major_issues = normalizeStringArray(score.major_issues);
  const verdict =
    score.verdict === 'pass' || score.verdict === 'revise'
      ? score.verdict
      : overall >= 4
        ? 'pass'
        : 'revise';

  return {
    factual_grounding,
    hallucination_risk,
    persuasiveness,
    tone,
    schema_adherence,
    overall,
    major_issues,
    verdict,
  };
}

async function runDescriptionAudit(
  productSpecs: Record<string, string>,
  reviewInsights: ReviewInsightsInput,
  outputs: {
    v1_zero_shot: DescriptionGenerationResult;
    v2_role_based: DescriptionGenerationResult;
    v3_few_shot: DescriptionGenerationResult;
    v4_structured: DescriptionGenerationResult;
  }
): Promise<{
  evaluation: DescriptionEvaluationMap;
  comparison: StrategyComparison;
  recommendation: FinalRecommendation;
}> {
  const ai = getGeminiClient();

  const groundingAudit = buildDeterministicGroundingAudit(productSpecs, reviewInsights, {
    v1: outputs.v1_zero_shot,
    v2: outputs.v2_role_based,
    v3: outputs.v3_few_shot,
    v4: outputs.v4_structured,
  });

  const auditPrompt = `Evaluate and compare the four product description strategies (v1, v2, v3, v4) generated from the same product specs and review insights.

Supplied Source Facts:
${formatInputPayload(productSpecs, reviewInsights)}

Outputs returned by each strategy:
v1 (zero-shot): ${JSON.stringify(outputs.v1_zero_shot)}
v2 (role-based): ${JSON.stringify(outputs.v2_role_based)}
v3 (few-shot): ${JSON.stringify(outputs.v3_few_shot)}
v4 (structured): ${JSON.stringify(outputs.v4_structured)}

Deterministic numeric grounding & limitation check (ground truth):
${JSON.stringify(groundingAudit)}

TASK B — QUALITY EVALUATION OF THE DESCRIPTION
Score EACH version (v1, v2, v3, v4) on integers 1–5. Reward factual grounding, NOT fluency or marketing fluff:
- factual_grounding (1–5): every claim traces directly to a supplied spec or review insight
- hallucination_risk (1–5): 5 = very low risk of invented facts or ungrounded numbers; 1 = invents features/specs/numbers
- persuasiveness (1–5): sells the product clearly without exaggeration or hype
- tone (1–5): professional, balanced, customer-respectful (fairly acknowledges limitations)
- schema_adherence (1–5): matches the required JSON shape cleanly
- overall (1–5): integer summary score
- major_issues: concrete defects list (empty array [] if none)
- verdict: "pass" if grounded and production-ready, else "revise"

TASK C — FOUR-WAY COMPARISON
Compare v1–v4 on:
- accuracy: factual match with supplied specs + insights (zero invented claims)
- consistency: confidence plausibility (does confidence reflect factual completeness and sparse-spec ambiguity?)
- reasoning_quality: how well the description justifies its claims and balances strengths with fair limitations
Pick a winner ("v1", "v2", "v3", or "v4") for each dimension. Explain in exactly ONE crisp sentence per winner. Provide concise per_version_notes for v1–v4.

TASK D — FINAL RECOMMENDATION
Recommend the best version for production ("v1", "v2", "v3", or "v4"), explain why, and state the key improvement each version (v1, v2, v3, v4) needs.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: auditPrompt,
      config: {
        systemInstruction:
          'You are an impartial e-commerce editorial QA auditor. Strictly penalize invented specs, ungrounded numbers, exaggerated claims, or omitted limitations. Reward factual grounding and honest customer-first clarity.',
        responseMimeType: 'application/json',
        responseSchema: DESCRIPTION_AUDIT_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );

  const parsed = parseJsonResponse<{
    evaluation: DescriptionEvaluationMap;
    comparison: StrategyComparison;
    recommendation: FinalRecommendation;
  }>(response.text, 'description_audit');

  const validKey = (k: string): StrategyKey =>
    k === 'v1' || k === 'v2' || k === 'v3' || k === 'v4' ? k : 'v4';

  return {
    evaluation: {
      v1: normalizeDescriptionRubric(parsed.evaluation.v1),
      v2: normalizeDescriptionRubric(parsed.evaluation.v2),
      v3: normalizeDescriptionRubric(parsed.evaluation.v3),
      v4: normalizeDescriptionRubric(parsed.evaluation.v4),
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

export async function runDescriptionPipeline(params: {
  productSpecs: Record<string, string>;
  reviewInsights: ReviewInsightsInput;
}): Promise<DescriptionEngineOutput> {
  const cleanSpecs: Record<string, string> = {};
  for (const [k, v] of Object.entries(params.productSpecs ?? {})) {
    const key = String(k).trim();
    const val = String(v ?? '').trim();
    if (key && val) {
      cleanSpecs[key] = val;
    }
  }

  const cleanInsights: ReviewInsightsInput = {
    positive: normalizeStringArray(params.reviewInsights?.positive),
    negative: normalizeStringArray(params.reviewInsights?.negative),
  };

  if (
    Object.keys(cleanSpecs).length === 0 &&
    cleanInsights.positive.length === 0 &&
    cleanInsights.negative.length === 0
  ) {
    throw new Error('Provide at least one product specification or review insight.');
  }

  // Task A: Execute all four description strategies in true parallel isolation
  const [v1_zero_shot, v2_role_based, v3_few_shot, v4_structured] = await Promise.all([
    runDescriptionV1ZeroShot(cleanSpecs, cleanInsights),
    runDescriptionV2RoleBased(cleanSpecs, cleanInsights),
    runDescriptionV3FewShot(cleanSpecs, cleanInsights),
    runDescriptionV4Structured(cleanSpecs, cleanInsights),
  ]);

  // Tasks B, C, D: Grounding-first rubric audit, 4-way comparison, and production recommendation
  const { evaluation, comparison, recommendation } = await runDescriptionAudit(
    cleanSpecs,
    cleanInsights,
    {
      v1_zero_shot,
      v2_role_based,
      v3_few_shot,
      v4_structured,
    }
  );

  // Return ONE strict JSON object matching the exact output schema
  return {
    product_specs: cleanSpecs,
    review_insights: cleanInsights,
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
    evaluation,
    comparison,
    recommendation,
  };
}
