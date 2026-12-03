import { ThinkingLevel, Type } from '@google/genai';
import { validateReviewCsv } from '../shared/csvValidator.ts';
import type {
  ClassificationResult,
  FinalRecommendation,
  ReviewMindOutput,
  StrategyComparison,
  StrategyKey,
} from '../shared/types.ts';
import { getGeminiClient } from './gemini.ts';

const MODEL_NAME = 'gemini-3.5-flash-lite';

const CLASSIFICATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    category: { type: Type.STRING },
    intent: { type: Type.STRING },
    sentiment: { type: Type.STRING },
    severity: { type: Type.STRING },
    action_needed: { type: Type.BOOLEAN },
    confidence: { type: Type.NUMBER },
    reasoning: { type: Type.STRING },
  },
  required: [
    'category',
    'intent',
    'sentiment',
    'severity',
    'action_needed',
    'confidence',
    'reasoning',
  ],
};

const STRICT_V4_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    category: { type: Type.STRING },
    intent: { type: Type.STRING },
    sentiment: {
      type: Type.STRING,
      enum: ['Positive', 'Negative', 'Neutral', 'Mixed'],
    },
    severity: {
      type: Type.STRING,
      enum: ['Low', 'Medium', 'High', 'Critical'],
    },
    action_needed: { type: Type.BOOLEAN },
    confidence: { type: Type.NUMBER },
    reasoning: { type: Type.STRING },
  },
  required: [
    'category',
    'intent',
    'sentiment',
    'severity',
    'action_needed',
    'confidence',
    'reasoning',
  ],
};

const EVALUATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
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
  required: ['comparison', 'recommendation'],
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

function normalizeClassification(raw: ClassificationResult): ClassificationResult {
  return {
    category: String(raw.category ?? 'Unknown').trim() || 'Unknown',
    intent: String(raw.intent ?? 'Unknown').trim() || 'Unknown',
    sentiment: String(raw.sentiment ?? 'Neutral').trim() || 'Neutral',
    severity: String(raw.severity ?? 'Low').trim() || 'Low',
    action_needed: Boolean(raw.action_needed),
    confidence: clampConfidence(Number(raw.confidence)),
    reasoning: String(raw.reasoning ?? '').trim(),
  };
}

function parseJsonResponse<T>(text: string | undefined, label: string): T {
  const raw = (text ?? '').trim();
  if (!raw) {
    throw new Error(`Empty response received from model for ${label}.`);
  }
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

async function runV1ZeroShot(reviewText: string): Promise<ClassificationResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Classify this review into JSON with category, intent, sentiment, severity, action_needed, confidence (0 to 1), and reasoning:\n\n"${reviewText}"`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: CLASSIFICATION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeClassification(parseJsonResponse<ClassificationResult>(response.text, 'v1_zero_shot'));
}

async function runV2RoleBased(reviewText: string): Promise<ClassificationResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Analyze and classify the following customer review:\n\n"${reviewText}"`,
      config: {
        systemInstruction:
          'You are a senior e-commerce review analyst with deep experience in customer operations, product quality triage, and marketplace risk assessment. Apply professional judgement to classify the review into the required JSON schema with clear, concise analyst reasoning.',
        responseMimeType: 'application/json',
        responseSchema: CLASSIFICATION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeClassification(parseJsonResponse<ClassificationResult>(response.text, 'v2_role_based'));
}

async function runV3FewShot(reviewText: string): Promise<ClassificationResult> {
  const ai = getGeminiClient();
  const prompt = `Classify the target review by matching patterns from these three reference examples.

Ex1: "Battery dies in 3 hours. Useless."
-> {"category":"Battery Life","intent":"Complaint","sentiment":"Negative","severity":"High","action_needed":true,"confidence":0.94,"reasoning":"Explicit battery failure with strong negative wording."}

Ex2: "Sound is great, but mic is average."
-> {"category":"Mixed Feedback","intent":"Feedback","sentiment":"Neutral","severity":"Low","action_needed":false,"confidence":0.86,"reasoning":"Both positive and negative aspects; no urgent issue."}

Ex3: "Perfect! Best purchase ever!!!"
-> {"category":"Positive Feedback","intent":"Appreciation","sentiment":"Positive","severity":"Low","action_needed":false,"confidence":0.80,"reasoning":"Short generic praise; low information content."}

Target review: "${reviewText}"`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: CLASSIFICATION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeClassification(parseJsonResponse<ClassificationResult>(response.text, 'v3_few_shot'));
}

async function runV4Structured(reviewText: string): Promise<ClassificationResult> {
  const ai = getGeminiClient();
  const systemInstruction = `You are the ReviewMind Structured Classifier. Follow every rule strictly:
- Use "Unknown" for category or intent if the aspect cannot be determined from the review text; never guess or invent unstated details.
- sentiment MUST be one of: Positive, Negative, Neutral, Mixed.
- severity MUST be one of: Low, Medium, High, Critical.
- action_needed MUST be true if and only if sentiment is "Negative" AND severity is "High" or "Critical"; otherwise action_needed MUST be false.
- confidence MUST be a calibrated float in [0, 1] reflecting actual certainty (lower for short, ambiguous, sarcastic, or underspecified reviews; higher for explicit, unambiguous evidence).
- reasoning must briefly cite exact evidence from the review and explain how the rules determined severity, action_needed, and confidence.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Classify this review using the strict ReviewMind schema:\n\n"${reviewText}"`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: STRICT_V4_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );

  const parsed = normalizeClassification(
    parseJsonResponse<ClassificationResult>(response.text, 'v4_structured')
  );
  // Enforce the deterministic v4 action rule on output to ensure schema fidelity
  const enforcedAction =
    parsed.sentiment === 'Negative' &&
    (parsed.severity === 'High' || parsed.severity === 'Critical');

  return {
    ...parsed,
    action_needed: enforcedAction,
  };
}

async function runComparisonAndRecommendation(
  reviewText: string,
  outputs: {
    v1_zero_shot: ClassificationResult;
    v2_role_based: ClassificationResult;
    v3_few_shot: ClassificationResult;
    v4_structured: ClassificationResult;
  }
): Promise<{ comparison: StrategyComparison; recommendation: FinalRecommendation }> {
  const ai = getGeminiClient();

  const judgePrompt = `Evaluate and compare the four prompt classification strategies (v1, v2, v3, v4) executed on the same customer review.

Review text:
"${reviewText}"

Outputs produced by the four strategies:
v1 (zero-shot): ${JSON.stringify(outputs.v1_zero_shot)}
v2 (role-based): ${JSON.stringify(outputs.v2_role_based)}
v3 (few-shot): ${JSON.stringify(outputs.v3_few_shot)}
v4 (structured): ${JSON.stringify(outputs.v4_structured)}

TASK C — FOUR-WAY COMPARISON
Compare v1–v4 on:
- accuracy: field-level match with the most defensible classification for the review text
- consistency: confidence plausibility (does the confidence score genuinely reflect ambiguity/evidence and align with the fields?)
- reasoning_quality: how well the reasoning supports the classification without over-claiming

Pick a winner ("v1", "v2", "v3", or "v4") for each dimension. Explain in exactly ONE crisp sentence per winner.
Provide concise per_version_notes for v1, v2, v3, and v4.

TASK D — FINAL RECOMMENDATION
Recommend the best version ("v1", "v2", "v3", or "v4") for production deployment, explain why, and state the key concrete improvement needed for each version (v1, v2, v3, v4).`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: judgePrompt,
      config: {
        systemInstruction:
          'You are an impartial NLP evaluation auditor. Judge each version strictly on the actual fields, confidence calibration, and reasoning it returned. Be objective and concise.',
        responseMimeType: 'application/json',
        responseSchema: EVALUATION_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );

  const parsed = parseJsonResponse<{
    comparison: StrategyComparison;
    recommendation: FinalRecommendation;
  }>(response.text, 'comparison_and_recommendation');

  const validKey = (k: string): StrategyKey =>
    k === 'v1' || k === 'v2' || k === 'v3' || k === 'v4' ? k : 'v4';

  return {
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

export async function runReviewMindPipeline(params: {
  csvContent: string;
  reviewText: string;
}): Promise<ReviewMindOutput> {
  const { validation } = validateReviewCsv(params.csvContent);
  const targetReview = params.reviewText.trim();

  if (!targetReview) {
    throw new Error('Review text is required to run four-way classification.');
  }

  // Execute Task B: all four prompt strategies run simultaneously in true isolation
  const [v1_zero_shot, v2_role_based, v3_few_shot, v4_structured] = await Promise.all([
    runV1ZeroShot(targetReview),
    runV2RoleBased(targetReview),
    runV3FewShot(targetReview),
    runV4Structured(targetReview),
  ]);

  // Execute Task C & Task D: impartial audit & production recommendation
  const { comparison, recommendation } = await runComparisonAndRecommendation(targetReview, {
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
  });

  // Return ONE strict JSON object matching the exact output schema
  return {
    dataset_validation: validation,
    review_text: targetReview,
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
    comparison,
    recommendation,
  };
}
