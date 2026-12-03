import { ThinkingLevel, Type } from '@google/genai';
import {
  ALLOWED_COMPETITOR_WINNERS,
  type CompetitorComparisonResult,
  type CompetitorEngineOutput,
  type CompetitorEvaluationMap,
  type CompetitorRubricScore,
  type FinalRecommendation,
  type StrategyComparison,
  type StrategyKey,
} from '../shared/types.ts';
import { getGeminiClient } from './gemini.ts';

const MODEL_NAME = 'gemini-3.5-flash-lite';

const COMPETITOR_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    comparison_table: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          feature: { type: Type.STRING },
          product_a_verdict: { type: Type.STRING },
          product_b_verdict: { type: Type.STRING },
          winner: { type: Type.STRING },
        },
        required: ['feature', 'product_a_verdict', 'product_b_verdict', 'winner'],
      },
    },
    summary: { type: Type.STRING },
    confidence: { type: Type.NUMBER },
  },
  required: ['comparison_table', 'summary', 'confidence'],
};

const STRICT_V4_COMPETITOR_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    comparison_table: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          feature: { type: Type.STRING },
          product_a_verdict: { type: Type.STRING },
          product_b_verdict: { type: Type.STRING },
          winner: {
            type: Type.STRING,
            enum: [...ALLOWED_COMPETITOR_WINNERS],
          },
        },
        required: ['feature', 'product_a_verdict', 'product_b_verdict', 'winner'],
      },
    },
    summary: { type: Type.STRING },
    confidence: { type: Type.NUMBER },
  },
  required: ['comparison_table', 'summary', 'confidence'],
};

const COMPETITOR_RUBRIC_SCORE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    evidence_fidelity: { type: Type.INTEGER },
    verdict_justification: { type: Type.INTEGER },
    feature_coverage: { type: Type.INTEGER },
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
    'evidence_fidelity',
    'verdict_justification',
    'feature_coverage',
    'schema_adherence',
    'overall',
    'major_issues',
    'verdict',
  ],
};

const COMPETITOR_AUDIT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    evaluation: {
      type: Type.OBJECT,
      properties: {
        v1: COMPETITOR_RUBRIC_SCORE_SCHEMA,
        v2: COMPETITOR_RUBRIC_SCORE_SCHEMA,
        v3: COMPETITOR_RUBRIC_SCORE_SCHEMA,
        v4: COMPETITOR_RUBRIC_SCORE_SCHEMA,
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

export function isMissingEvidenceText(value: string): boolean {
  const s = value.trim().toLowerCase();
  if (!s) return true;
  return (
    s === 'not mentioned' ||
    s === 'insufficient data' ||
    s === 'no data' ||
    s === 'n/a' ||
    s === 'none' ||
    s === 'unknown' ||
    s.includes('not mentioned') ||
    s.includes('no review evidence') ||
    s.includes('insufficient data') ||
    s.includes('no data available')
  );
}

function normalizeComparisonResult(
  raw: CompetitorComparisonResult,
  enforceV4Rules = false
): CompetitorComparisonResult {
  const rows = Array.isArray(raw.comparison_table)
    ? raw.comparison_table.map((row) => {
        const feature = String(row.feature ?? '').trim() || 'Unknown Feature';
        const product_a_verdict = String(row.product_a_verdict ?? '').trim() || 'Insufficient Data';
        const product_b_verdict = String(row.product_b_verdict ?? '').trim() || 'Insufficient Data';
        let winner = String(row.winner ?? '').trim() || 'Insufficient Data';

        if (
          enforceV4Rules &&
          (isMissingEvidenceText(product_a_verdict) || isMissingEvidenceText(product_b_verdict))
        ) {
          winner = 'Insufficient Data';
        }

        return {
          feature,
          product_a_verdict,
          product_b_verdict,
          winner,
        };
      })
    : [];

  return {
    comparison_table: rows,
    summary: String(raw.summary ?? '').trim(),
    confidence: clampConfidence(Number(raw.confidence)),
  };
}

function formatComparisonPayload(params: {
  productA: string;
  productB: string;
  productAInsights: Record<string, string>;
  productBInsights: Record<string, string>;
}): string {
  return `Product A: ${params.productA}
Product A Insights: ${JSON.stringify(params.productAInsights)}

Product B: ${params.productB}
Product B Insights: ${JSON.stringify(params.productBInsights)}`;
}

async function runCompetitorV1ZeroShot(params: {
  productA: string;
  productB: string;
  productAInsights: Record<string, string>;
  productBInsights: Record<string, string>;
}): Promise<CompetitorComparisonResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Compare Product A and Product B using these aggregated review insights and return JSON with fields: comparison_table (array of {feature, product_a_verdict, product_b_verdict, winner}), summary, and confidence (0 to 1).\n\n${formatComparisonPayload(params)}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: COMPETITOR_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeComparisonResult(
    parseJsonResponse<CompetitorComparisonResult>(response.text, 'comp_v1_zero_shot')
  );
}

async function runCompetitorV2RoleBased(params: {
  productA: string;
  productB: string;
  productAInsights: Record<string, string>;
  productBInsights: Record<string, string>;
}): Promise<CompetitorComparisonResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Conduct a structured competitive comparison between Product A and Product B based on the supplied customer review insights:\n\n${formatComparisonPayload(params)}`,
      config: {
        systemInstruction:
          'You are a senior product analyst specializing in competitive benchmarking from aggregated customer reviews. Apply professional judgement to compare key features objectively and produce the required JSON comparison table and executive summary.',
        responseMimeType: 'application/json',
        responseSchema: COMPETITOR_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeComparisonResult(
    parseJsonResponse<CompetitorComparisonResult>(response.text, 'comp_v2_role_based')
  );
}

async function runCompetitorV3FewShot(params: {
  productA: string;
  productB: string;
  productAInsights: Record<string, string>;
  productBInsights: Record<string, string>;
}): Promise<CompetitorComparisonResult> {
  const ai = getGeminiClient();
  const prompt = `Compare Product A and Product B by matching patterns from these three reference examples:

Ex1: A {"sound": "excellent"}, B {"sound": "good"} ->
  {"feature":"Sound Quality","product_a_verdict":"Excellent","product_b_verdict":"Good","winner":"Product A"}

Ex2: A {"battery": "not mentioned"}, B {"battery": "excellent"} ->
  {"feature":"Battery Life","product_a_verdict":"Insufficient Data","product_b_verdict":"Excellent","winner":"Insufficient Data"}

Ex3: A {"comfort": "good"}, B {"comfort": "good"} ->
  {"feature":"Comfort","product_a_verdict":"Good","product_b_verdict":"Good","winner":"Tie"}

Target comparison:
${formatComparisonPayload(params)}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: COMPETITOR_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeComparisonResult(
    parseJsonResponse<CompetitorComparisonResult>(response.text, 'comp_v3_few_shot')
  );
}

async function runCompetitorV4Structured(params: {
  productA: string;
  productB: string;
  productAInsights: Record<string, string>;
  productBInsights: Record<string, string>;
}): Promise<CompetitorComparisonResult> {
  const ai = getGeminiClient();
  const systemInstruction = `You are the ReviewMind Strict Competitor Comparison Engine. Follow every rule exactly:
- Cover every feature mentioned in EITHER Product A Insights or Product B Insights.
- winner MUST be one of: "Product A", "Product B", "Tie", "Insufficient Data".
- CRITICAL RULE: If EITHER Product A or Product B lacks evidence for a feature (key absent, empty, or "not mentioned" / "no data"), set that product's verdict to "Insufficient Data" AND winner MUST be "Insufficient Data". Never declare a winner from one-sided evidence.
- Do NOT invent evidence, specifications, or sentiment not present in the supplied insights.
- Every verdict in product_a_verdict and product_b_verdict must trace directly to a supplied review insight.
- confidence MUST be a calibrated float in [0, 1] reflecting data completeness (lower when multiple features have "Insufficient Data"; higher when both products have clear comparable evidence across features).`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Compare Product A and Product B strictly following all ReviewMind Competitor rules:\n\n${formatComparisonPayload(params)}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: STRICT_V4_COMPETITOR_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );
  return normalizeComparisonResult(
    parseJsonResponse<CompetitorComparisonResult>(response.text, 'comp_v4_structured'),
    true
  );
}

function buildDeterministicCompetitorAudit(
  productAInsights: Record<string, string>,
  productBInsights: Record<string, string>,
  outputs: Record<StrategyKey, CompetitorComparisonResult>
): Record<
  StrategyKey,
  {
    row_count: number;
    invalid_winner_labels: string[];
    guessed_winner_despite_missing_data: string[];
    input_missing_features: string[];
  }
> {
  const allowedWinners = new Set<string>(ALLOWED_COMPETITOR_WINNERS);
  const allInputFeatures = Array.from(
    new Set([...Object.keys(productAInsights), ...Object.keys(productBInsights)])
  );

  const inputMissingFeatures = allInputFeatures.filter((feat) => {
    const aVal = productAInsights[feat] ?? '';
    const bVal = productBInsights[feat] ?? '';
    return isMissingEvidenceText(aVal) || isMissingEvidenceText(bVal);
  });

  const keys: StrategyKey[] = ['v1', 'v2', 'v3', 'v4'];
  const report = {} as Record<
    StrategyKey,
    {
      row_count: number;
      invalid_winner_labels: string[];
      guessed_winner_despite_missing_data: string[];
      input_missing_features: string[];
    }
  >;

  for (const key of keys) {
    const res = outputs[key];
    const invalidLabels: string[] = [];
    const guessedMissing: string[] = [];

    for (const row of res.comparison_table) {
      if (!allowedWinners.has(row.winner)) {
        invalidLabels.push(`${row.feature}: "${row.winner}"`);
      }
      const lacksEvidence =
        isMissingEvidenceText(row.product_a_verdict) ||
        isMissingEvidenceText(row.product_b_verdict);

      if (lacksEvidence && row.winner !== 'Insufficient Data') {
        guessedMissing.push(`${row.feature} (declared "${row.winner}" despite missing evidence)`);
      }
    }

    report[key] = {
      row_count: res.comparison_table.length,
      invalid_winner_labels: invalidLabels,
      guessed_winner_despite_missing_data: guessedMissing,
      input_missing_features: inputMissingFeatures,
    };
  }

  return report;
}

function normalizeCompetitorRubric(score: CompetitorRubricScore): CompetitorRubricScore {
  const evidence_fidelity = clampRubricInt(score.evidence_fidelity);
  const verdict_justification = clampRubricInt(score.verdict_justification);
  const feature_coverage = clampRubricInt(score.feature_coverage);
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
    evidence_fidelity,
    verdict_justification,
    feature_coverage,
    schema_adherence,
    overall,
    major_issues,
    verdict,
  };
}

async function runCompetitorAudit(
  params: {
    productA: string;
    productB: string;
    productAInsights: Record<string, string>;
    productBInsights: Record<string, string>;
  },
  outputs: {
    v1_zero_shot: CompetitorComparisonResult;
    v2_role_based: CompetitorComparisonResult;
    v3_few_shot: CompetitorComparisonResult;
    v4_structured: CompetitorComparisonResult;
  }
): Promise<{
  evaluation: CompetitorEvaluationMap;
  comparison: StrategyComparison;
  recommendation: FinalRecommendation;
}> {
  const ai = getGeminiClient();

  const deterministicAudit = buildDeterministicCompetitorAudit(
    params.productAInsights,
    params.productBInsights,
    {
      v1: outputs.v1_zero_shot,
      v2: outputs.v2_role_based,
      v3: outputs.v3_few_shot,
      v4: outputs.v4_structured,
    }
  );

  const auditPrompt = `Evaluate and compare the four competitor comparison strategies (v1, v2, v3, v4) executed on the same Product A and Product B review insights.

Supplied Insights:
${formatComparisonPayload(params)}

Outputs returned by each version:
v1 (zero-shot): ${JSON.stringify(outputs.v1_zero_shot)}
v2 (role-based): ${JSON.stringify(outputs.v2_role_based)}
v3 (few-shot): ${JSON.stringify(outputs.v3_few_shot)}
v4 (structured): ${JSON.stringify(outputs.v4_structured)}

Deterministic missing-data & schema compliance facts (ground truth):
${JSON.stringify(deterministicAudit)}

TASK B — QUALITY EVALUATION OF THE COMPARISON
Score EACH version (v1, v2, v3, v4) on integers 1–5. Reward evidence fidelity, NOT fluency:
- evidence_fidelity (1–5): does every product_a_verdict and product_b_verdict trace directly to supplied review evidence without inventing facts?
- verdict_justification (1–5): is every winner justified (and strictly "Insufficient Data" whenever either product lacks evidence, never guessed from one-sided data)?
- feature_coverage (1–5): are all key features from both products compared cleanly?
- schema_adherence (1–5): does it match the required JSON shape and canonical winner labels ("Product A", "Product B", "Tie", "Insufficient Data")?
- overall (1–5): integer summary score.
- major_issues: concrete issues list (empty array [] if none).
- verdict: "pass" if evidence-faithful and production-acceptable, else "revise".

TASK C — FOUR-WAY COMPARISON
Compare v1–v4 on:
- accuracy: field-level match with the most defensible comparison
- consistency: confidence plausibility (does confidence reflect data completeness and accuracy?)
- reasoning_quality: how well the summary supports the comparison_table without over-claiming
Pick a winner ("v1", "v2", "v3", or "v4") for each dimension. Explain in exactly ONE crisp sentence per winner. Provide concise per_version_notes for v1–v4.

TASK D — FINAL RECOMMENDATION
Recommend the best version for production ("v1", "v2", "v3", or "v4"), explain why, and state the key improvement each version (v1, v2, v3, v4) needs.`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: auditPrompt,
      config: {
        systemInstruction:
          'You are an impartial product intelligence QA auditor. Strictly penalize declaring a winner when one product lacks evidence or inventing unstated attributes. Reward strict evidence traceability and calibrated confidence.',
        responseMimeType: 'application/json',
        responseSchema: COMPETITOR_AUDIT_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );

  const parsed = parseJsonResponse<{
    evaluation: CompetitorEvaluationMap;
    comparison: StrategyComparison;
    recommendation: FinalRecommendation;
  }>(response.text, 'competitor_audit');

  const validKey = (k: string): StrategyKey =>
    k === 'v1' || k === 'v2' || k === 'v3' || k === 'v4' ? k : 'v4';

  return {
    evaluation: {
      v1: normalizeCompetitorRubric(parsed.evaluation.v1),
      v2: normalizeCompetitorRubric(parsed.evaluation.v2),
      v3: normalizeCompetitorRubric(parsed.evaluation.v3),
      v4: normalizeCompetitorRubric(parsed.evaluation.v4),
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

function cleanInsightsMap(raw: Record<string, string> | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw ?? {})) {
    const key = String(k).trim();
    const val = String(v ?? '').trim();
    if (key && val) {
      result[key] = val;
    }
  }
  return result;
}

export async function runCompetitorPipeline(params: {
  productA: string;
  productB: string;
  productAInsights: Record<string, string>;
  productBInsights: Record<string, string>;
}): Promise<CompetitorEngineOutput> {
  const productA = params.productA.trim();
  const productB = params.productB.trim();
  const productAInsights = cleanInsightsMap(params.productAInsights);
  const productBInsights = cleanInsightsMap(params.productBInsights);

  if (!productA || !productB) {
    throw new Error('Both Product A and Product B names are required.');
  }
  if (
    Object.keys(productAInsights).length === 0 &&
    Object.keys(productBInsights).length === 0
  ) {
    throw new Error('Provide at least one review insight for Product A or Product B.');
  }

  const payload = { productA, productB, productAInsights, productBInsights };

  // Task A: Execute all four comparison strategies in true parallel isolation
  const [v1_zero_shot, v2_role_based, v3_few_shot, v4_structured] = await Promise.all([
    runCompetitorV1ZeroShot(payload),
    runCompetitorV2RoleBased(payload),
    runCompetitorV3FewShot(payload),
    runCompetitorV4Structured(payload),
  ]);

  // Tasks B, C, D: Evidence-fidelity rubric, 4-way comparison, and production recommendation
  const { evaluation, comparison, recommendation } = await runCompetitorAudit(payload, {
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
  });

  // Return ONE strict JSON object matching the exact output schema
  return {
    product_a: productA,
    product_b: productB,
    product_a_insights: productAInsights,
    product_b_insights: productBInsights,
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
    evaluation,
    comparison,
    recommendation,
  };
}
