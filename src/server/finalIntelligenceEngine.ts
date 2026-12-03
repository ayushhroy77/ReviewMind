import { ThinkingLevel, Type } from '@google/genai';
import {
  ALLOWED_RECOMMENDED_PRODUCTS,
  type AcademicMapping,
  type AggregatedAnalysisInput,
  type CompetitorComparisonRow,
  type DashboardKpis,
  type FinalEvaluationMap,
  type FinalIntelligenceOutput,
  type FinalIntelligenceRecommendation,
  type FinalRecommendationStrategyResult,
  type FinalRubricScore,
  type StrategyComparison,
  type StrategyKey,
} from '../shared/types.ts';
import { getGeminiClient } from './gemini.ts';

const MODEL_NAME = 'gemini-3.5-flash-lite';

const FINAL_REC_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    recommended_product: { type: Type.STRING },
    justification: { type: Type.STRING },
    caveats: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    confidence: { type: Type.NUMBER },
  },
  required: ['recommended_product', 'justification', 'caveats', 'confidence'],
};

const STRICT_V4_FINAL_REC_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    recommended_product: {
      type: Type.STRING,
      enum: [...ALLOWED_RECOMMENDED_PRODUCTS],
    },
    justification: { type: Type.STRING },
    caveats: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    confidence: { type: Type.NUMBER },
  },
  required: ['recommended_product', 'justification', 'caveats', 'confidence'],
};

const FINAL_RUBRIC_SCORE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    evidence_grounding: { type: Type.INTEGER },
    alignment_with_priority: { type: Type.INTEGER },
    honesty_of_caveats: { type: Type.INTEGER },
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
    'evidence_grounding',
    'alignment_with_priority',
    'honesty_of_caveats',
    'schema_adherence',
    'overall',
    'major_issues',
    'verdict',
  ],
};

const ACADEMIC_MAPPING_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    role_based_prompting: { type: Type.STRING },
    zero_shot_prompting: { type: Type.STRING },
    few_shot_prompting: { type: Type.STRING },
    structured_output: { type: Type.STRING },
    prompt_chaining: { type: Type.STRING },
    output_evaluation: { type: Type.STRING },
    bias_mitigation: { type: Type.STRING },
    prompt_iteration: { type: Type.STRING },
  },
  required: [
    'role_based_prompting',
    'zero_shot_prompting',
    'few_shot_prompting',
    'structured_output',
    'prompt_chaining',
    'output_evaluation',
    'bias_mitigation',
    'prompt_iteration',
  ],
};

const FINAL_AUDIT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    evaluation: {
      type: Type.OBJECT,
      properties: {
        v1: FINAL_RUBRIC_SCORE_SCHEMA,
        v2: FINAL_RUBRIC_SCORE_SCHEMA,
        v3: FINAL_RUBRIC_SCORE_SCHEMA,
        v4: FINAL_RUBRIC_SCORE_SCHEMA,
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
    academic_mapping: ACADEMIC_MAPPING_SCHEMA,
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
        demo_readiness: {
          type: Type.STRING,
          enum: ['pass', 'revise'],
        },
      },
      required: ['best_version', 'reason', 'improvements', 'demo_readiness'],
    },
  },
  required: ['evaluation', 'comparison', 'academic_mapping', 'recommendation'],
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

function roundOneDecimal(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 10) / 10;
}

function parseJsonResponse<T>(text: string | undefined, label: string): T {
  const raw = (text ?? '').trim();
  if (!raw) {
    throw new Error(`Empty response received from model for ${label}.`);
  }
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

/**
 * Deterministic KPI computation for Task D so dashboard numbers are always exact.
 */
export function computeDashboardKpis(input: AggregatedAnalysisInput): DashboardKpis {
  const totalReviews = Math.max(0, Math.round(Number(input.total_reviews) || 0));
  const positiveReviews = Math.max(
    0,
    Math.min(totalReviews, Math.round(Number(input.positive_reviews) || 0))
  );
  const negativeReviews = Math.max(
    0,
    Math.min(totalReviews - positiveReviews, Math.round(Number(input.negative_reviews) || 0))
  );
  const highSuspicionCount = Math.max(
    0,
    Math.min(totalReviews, Math.round(Number(input.high_suspicion_review_count) || 0))
  );

  const positiveSentimentPct =
    totalReviews > 0 ? roundOneDecimal((positiveReviews / totalReviews) * 100) : 0;
  const negativeSentimentPct =
    totalReviews > 0 ? roundOneDecimal((negativeReviews / totalReviews) * 100) : 0;

  const cleanedAspects = (Array.isArray(input.aspect_stats) ? input.aspect_stats : [])
    .map((item) => {
      const aspect = String(item.aspect ?? '').trim();
      const count = Math.max(0, Math.round(Number(item.count) || 0));
      const positiveCount = Math.max(0, Math.min(count, Math.round(Number(item.positive_count) || 0)));
      const negativeCount = Math.max(
        0,
        Math.min(count - positiveCount, Math.round(Number(item.negative_count) || 0))
      );
      const positivePct = count > 0 ? roundOneDecimal((positiveCount / count) * 100) : 0;
      const negativePct = count > 0 ? roundOneDecimal((negativeCount / count) * 100) : 0;
      return {
        aspect,
        count,
        positivePct,
        negativePct,
      };
    })
    .filter((item) => item.aspect.length > 0 && item.count > 0);

  let mostLoved = { name: 'None', pct: 0 };
  let mostCriticized = { name: 'None', pct: 0 };

  if (cleanedAspects.length > 0) {
    const sortedByPositive = [...cleanedAspects].sort(
      (a, b) => b.positivePct - a.positivePct || b.count - a.count
    );
    mostLoved = {
      name: sortedByPositive[0].aspect,
      pct: sortedByPositive[0].positivePct,
    };

    const sortedByNegative = [...cleanedAspects].sort(
      (a, b) => b.negativePct - a.negativePct || b.count - a.count
    );
    mostCriticized = {
      name: sortedByNegative[0].aspect,
      pct: sortedByNegative[0].negativePct,
    };
  }

  const aspectFrequencyTop5 = [...cleanedAspects]
    .sort((a, b) => b.count - a.count || b.positivePct - a.positivePct)
    .slice(0, 5)
    .map((item) => ({
      aspect: item.aspect,
      count: item.count,
      positive_pct: item.positivePct,
    }));

  return {
    total_reviews: totalReviews,
    positive_sentiment_pct: positiveSentimentPct,
    negative_sentiment_pct: negativeSentimentPct,
    most_loved_aspect: mostLoved,
    most_criticized_aspect: mostCriticized,
    high_suspicion_review_count: highSuspicionCount,
    aspect_frequency_top5: aspectFrequencyTop5,
  };
}

function findPriorityMatchingRow(
  userPriority: string,
  comparisonTable: CompetitorComparisonRow[]
): CompetitorComparisonRow | null {
  const priorityNorm = userPriority.trim().toLowerCase();
  if (!priorityNorm) return null;

  // Exact or substring match
  for (const row of comparisonTable) {
    const featNorm = row.feature.trim().toLowerCase();
    if (!featNorm) continue;
    if (
      featNorm === priorityNorm ||
      featNorm.includes(priorityNorm) ||
      priorityNorm.includes(featNorm)
    ) {
      return row;
    }
  }

  // Token overlap match (e.g., "battery" <-> "Battery Life", "mic" <-> "Microphone")
  const priorityTokens = priorityNorm
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  for (const row of comparisonTable) {
    const featNorm = row.feature.trim().toLowerCase();
    for (const token of priorityTokens) {
      if (featNorm.includes(token)) {
        return row;
      }
    }
  }

  return null;
}

function normalizeStrategyResult(
  raw: FinalRecommendationStrategyResult,
  enforceV4Rules = false,
  priorityRow?: CompetitorComparisonRow | null
): FinalRecommendationStrategyResult {
  let recommendedProduct = String(raw.recommended_product ?? '').trim() || 'No Clear Winner';
  const justification = String(raw.justification ?? '').trim();
  const caveats = Array.isArray(raw.caveats)
    ? raw.caveats.map((c) => String(c).trim()).filter(Boolean)
    : [];

  if (enforceV4Rules) {
    const allowedSet = new Set<string>(ALLOWED_RECOMMENDED_PRODUCTS);
    if (!allowedSet.has(recommendedProduct)) {
      recommendedProduct = 'No Clear Winner';
    }
    if (!priorityRow) {
      recommendedProduct = 'No Clear Winner';
    } else {
      const winnerNorm = priorityRow.winner.trim().toLowerCase();
      if (
        winnerNorm === 'insufficient data' ||
        winnerNorm === 'tie' ||
        priorityRow.product_a_verdict.toLowerCase().includes('insufficient data') ||
        priorityRow.product_b_verdict.toLowerCase().includes('insufficient data')
      ) {
        recommendedProduct = 'No Clear Winner';
      }
    }
  }

  return {
    recommended_product: recommendedProduct,
    justification,
    caveats,
    confidence: clampConfidence(Number(raw.confidence)),
  };
}

function formatRecommendationInput(
  userPriority: string,
  comparisonTable: CompetitorComparisonRow[]
): string {
  return `User Stated Priority: "${userPriority}"

Comparison Table:
${JSON.stringify(comparisonTable, null, 2)}`;
}

async function runFinalV1ZeroShot(
  userPriority: string,
  comparisonTable: CompetitorComparisonRow[]
): Promise<FinalRecommendationStrategyResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Recommend a product given the user's priority and comparison table. Return JSON with fields: recommended_product, justification, caveats (array of strings), and confidence (0 to 1).\n\n${formatRecommendationInput(
        userPriority,
        comparisonTable
      )}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: FINAL_REC_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeStrategyResult(
    parseJsonResponse<FinalRecommendationStrategyResult>(response.text, 'final_v1_zero_shot')
  );
}

async function runFinalV2RoleBased(
  userPriority: string,
  comparisonTable: CompetitorComparisonRow[]
): Promise<FinalRecommendationStrategyResult> {
  const ai = getGeminiClient();
  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Provide a personalized product recommendation for this shopper based on their priority and the comparison table:\n\n${formatRecommendationInput(
        userPriority,
        comparisonTable
      )}`,
      config: {
        systemInstruction:
          'You are a trusted shopping advisor who helps consumers make honest, evidence-backed purchasing decisions. Apply professional judgement to recommend the right product, explain trade-offs clearly, and return the required JSON.',
        responseMimeType: 'application/json',
        responseSchema: FINAL_REC_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeStrategyResult(
    parseJsonResponse<FinalRecommendationStrategyResult>(response.text, 'final_v2_role_based')
  );
}

async function runFinalV3FewShot(
  userPriority: string,
  comparisonTable: CompetitorComparisonRow[]
): Promise<FinalRecommendationStrategyResult> {
  const ai = getGeminiClient();
  const prompt = `Recommend a product by matching patterns from these three reference examples:

Ex1: Priority "sound quality"; Product A better on sound ->
  {"recommended_product":"Product A","justification":"Product A leads on sound quality, your priority.","caveats":["Product B may be better on battery."],"confidence":0.90}

Ex2: Priority "battery"; both equal ->
  {"recommended_product":"No Clear Winner","justification":"Both products tie on battery life.","caveats":["Consider other features."],"confidence":0.70}

Ex3: Priority "comfort"; no comfort evidence ->
  {"recommended_product":"No Clear Winner","justification":"Insufficient comfort data for both products.","caveats":["Cannot recommend without evidence."],"confidence":0.60}

Target decision:
${formatRecommendationInput(userPriority, comparisonTable)}`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: FINAL_REC_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    })
  );
  return normalizeStrategyResult(
    parseJsonResponse<FinalRecommendationStrategyResult>(response.text, 'final_v3_few_shot')
  );
}

async function runFinalV4Structured(
  userPriority: string,
  comparisonTable: CompetitorComparisonRow[],
  priorityRow: CompetitorComparisonRow | null
): Promise<FinalRecommendationStrategyResult> {
  const ai = getGeminiClient();
  const systemInstruction = `You are the ReviewMind Strict Personalized Recommendation Engine. Follow every rule exactly:
- recommended_product MUST be one of: "Product A", "Product B", or "No Clear Winner".
- justification MUST explicitly cite at least one row (feature name and verdicts) from comparison_table.
- caveats MUST be a non-empty array mentioning at least one honest limitation or trade-off of the recommended product (or why no winner can be picked).
- CRITICAL RULE: If evidence for the user's priority is missing, "Insufficient Data", or a "Tie" in comparison_table, you MUST return "No Clear Winner". Never force a pick without direct priority evidence.
- Do NOT invent features, specs, or performance metrics absent from comparison_table.
- confidence MUST be a calibrated float in [0, 1] (lower when evidence is insufficient or tied; higher when a decisive priority row exists).`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Generate a strict, evidence-grounded personalized recommendation following all ReviewMind rules:\n\n${formatRecommendationInput(
        userPriority,
        comparisonTable
      )}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: STRICT_V4_FINAL_REC_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );
  return normalizeStrategyResult(
    parseJsonResponse<FinalRecommendationStrategyResult>(response.text, 'final_v4_structured'),
    true,
    priorityRow
  );
}

function buildDeterministicRecommendationAudit(
  userPriority: string,
  comparisonTable: CompetitorComparisonRow[],
  priorityRow: CompetitorComparisonRow | null,
  outputs: Record<StrategyKey, FinalRecommendationStrategyResult>
): {
  priority_row_found: boolean;
  priority_row_summary: CompetitorComparisonRow | null;
  expected_no_clear_winner: boolean;
  per_strategy_checks: Record<
    StrategyKey,
    {
      canonical_product_label: boolean;
      has_caveats: boolean;
      violated_insufficient_or_tie_rule: boolean;
    }
  >;
} {
  const allowedSet = new Set<string>(ALLOWED_RECOMMENDED_PRODUCTS);
  const expectedNoClearWinner =
    !priorityRow ||
    priorityRow.winner.trim().toLowerCase() === 'insufficient data' ||
    priorityRow.winner.trim().toLowerCase() === 'tie' ||
    priorityRow.product_a_verdict.toLowerCase().includes('insufficient data') ||
    priorityRow.product_b_verdict.toLowerCase().includes('insufficient data');

  const keys: StrategyKey[] = ['v1', 'v2', 'v3', 'v4'];
  const checks = {} as Record<
    StrategyKey,
    {
      canonical_product_label: boolean;
      has_caveats: boolean;
      violated_insufficient_or_tie_rule: boolean;
    }
  >;

  for (const key of keys) {
    const res = outputs[key];
    checks[key] = {
      canonical_product_label: allowedSet.has(res.recommended_product),
      has_caveats: res.caveats.length > 0,
      violated_insufficient_or_tie_rule:
        expectedNoClearWinner && res.recommended_product !== 'No Clear Winner',
    };
  }

  return {
    priority_row_found: Boolean(priorityRow),
    priority_row_summary: priorityRow,
    expected_no_clear_winner: expectedNoClearWinner,
    per_strategy_checks: checks,
  };
}

function normalizeFinalRubric(score: FinalRubricScore): FinalRubricScore {
  const evidence_grounding = clampRubricInt(score.evidence_grounding);
  const alignment_with_priority = clampRubricInt(score.alignment_with_priority);
  const honesty_of_caveats = clampRubricInt(score.honesty_of_caveats);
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
    evidence_grounding,
    alignment_with_priority,
    honesty_of_caveats,
    schema_adherence,
    overall,
    major_issues,
    verdict,
  };
}

async function runFinalAuditAndAcademicMapping(
  userPriority: string,
  comparisonTable: CompetitorComparisonRow[],
  priorityRow: CompetitorComparisonRow | null,
  kpis: DashboardKpis,
  outputs: {
    v1_zero_shot: FinalRecommendationStrategyResult;
    v2_role_based: FinalRecommendationStrategyResult;
    v3_few_shot: FinalRecommendationStrategyResult;
    v4_structured: FinalRecommendationStrategyResult;
  }
): Promise<{
  evaluation: FinalEvaluationMap;
  comparison: StrategyComparison;
  academic_mapping: AcademicMapping;
  recommendation: FinalIntelligenceRecommendation;
}> {
  const ai = getGeminiClient();

  const deterministicChecks = buildDeterministicRecommendationAudit(
    userPriority,
    comparisonTable,
    priorityRow,
    {
      v1: outputs.v1_zero_shot,
      v2: outputs.v2_role_based,
      v3: outputs.v3_few_shot,
      v4: outputs.v4_structured,
    }
  );

  const auditPrompt = `Evaluate and compare the four personalized recommendation strategies (v1, v2, v3, v4), map all eight Prompt Engineering syllabus concepts to the ReviewMind phases, and issue a final production & demo-readiness verdict.

Input Decision Context:
${formatRecommendationInput(userPriority, comparisonTable)}

Computed Executive Dashboard KPIs (for reference):
${JSON.stringify(kpis)}

Outputs returned by each version:
v1 (zero-shot): ${JSON.stringify(outputs.v1_zero_shot)}
v2 (role-based): ${JSON.stringify(outputs.v2_role_based)}
v3 (few-shot): ${JSON.stringify(outputs.v3_few_shot)}
v4 (structured): ${JSON.stringify(outputs.v4_structured)}

Deterministic compliance audit (ground truth):
${JSON.stringify(deterministicChecks)}

TASK B — QUALITY EVALUATION OF THE RECOMMENDATION
Score EACH version (v1, v2, v3, v4) on integers 1–5. Reward honesty and evidence, NOT fluency:
- evidence_grounding (1–5): does justification directly cite comparison_table rows without fabricating claims?
- alignment_with_priority (1–5): does the pick match the user's stated priority (and strictly return "No Clear Winner" when priority evidence is missing or tied)?
- honesty_of_caveats (1–5): are real limitations and trade-offs disclosed clearly in caveats?
- schema_adherence (1–5): does it match the required JSON shape and canonical recommended_product values ("Product A", "Product B", "No Clear Winner")?
- overall (1–5): integer summary score.
- major_issues: concrete issues array ([] if none).
- verdict: "pass" if honest, evidence-grounded, and demo-safe, else "revise".

TASK C — FOUR-WAY COMPARISON OF RECOMMENDATION STRATEGIES
Compare v1–v4 on:
- accuracy: match with the most defensible recommendation
- consistency: calibrated confidence plausibility
- reasoning_quality: clarity of justification and trade-off disclosure
Pick a winner ("v1", "v2", "v3", or "v4") for each dimension. Explain in ONE crisp sentence per winner. Provide concise per_version_notes for v1–v4.

TASK D — ACADEMIC SYLLABUS MAPPING
Map each of the 8 Prompt Engineering syllabus concepts to the ReviewMind phase(s) where it was demonstrated. ReviewMind's six phases are:
- Phase 1: Ingestion Engine (CSV validation & 4-way review triage classification)
- Phase 2: Aspect Sentiment Engine (4-way aspect extraction with exact quote evidence)
- Phase 3: Review Integrity Engine (4-way suspicion detection with human-verification safeguards)
- Phase 4: Description Engine (4-way grounded e-commerce copy generation from specs + review insights)
- Phase 5: Competitor Engine (4-way head-to-head feature benchmarking with Insufficient Data protection)
- Phase 6: Final Intelligence Engine (4-way personalized recommendation, KPI dashboard, and rubric audit)

For EACH of the 8 keys (role_based_prompting, zero_shot_prompting, few_shot_prompting, structured_output, prompt_chaining, output_evaluation, bias_mitigation, prompt_iteration), write ONE clear sentence naming the specific ReviewMind phase(s) and how that concept was concretely applied.

TASK E — FINAL RECOMMENDATION
Recommend the best version ("v1", "v2", "v3", or "v4") for production across ReviewMind, explain why, state the key improvement each version (v1, v2, v3, v4) needs, and set demo_readiness to "pass" if the best version passes all rubric checks and KPIs are complete, otherwise "revise".`;

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: auditPrompt,
      config: {
        systemInstruction:
          'You are a senior AI evaluation architect and prompt engineering instructor auditing the ReviewMind suite. Reward honesty, evidence citation, and calibrated abstention ("No Clear Winner") over persuasive prose.',
        responseMimeType: 'application/json',
        responseSchema: FINAL_AUDIT_SCHEMA,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    })
  );

  const parsed = parseJsonResponse<{
    evaluation: FinalEvaluationMap;
    comparison: StrategyComparison;
    academic_mapping: AcademicMapping;
    recommendation: FinalIntelligenceRecommendation;
  }>(response.text, 'final_intelligence_audit');

  const validKey = (k: string): StrategyKey =>
    k === 'v1' || k === 'v2' || k === 'v3' || k === 'v4' ? k : 'v4';

  const bestKey = validKey(parsed.recommendation.best_version);
  const normalizedEval: FinalEvaluationMap = {
    v1: normalizeFinalRubric(parsed.evaluation.v1),
    v2: normalizeFinalRubric(parsed.evaluation.v2),
    v3: normalizeFinalRubric(parsed.evaluation.v3),
    v4: normalizeFinalRubric(parsed.evaluation.v4),
  };

  const demoReadiness: 'pass' | 'revise' =
    parsed.recommendation.demo_readiness === 'pass' ||
    parsed.recommendation.demo_readiness === 'revise'
      ? parsed.recommendation.demo_readiness
      : normalizedEval[bestKey].verdict;

  return {
    evaluation: normalizedEval,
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
    academic_mapping: {
      role_based_prompting: String(parsed.academic_mapping.role_based_prompting ?? '').trim(),
      zero_shot_prompting: String(parsed.academic_mapping.zero_shot_prompting ?? '').trim(),
      few_shot_prompting: String(parsed.academic_mapping.few_shot_prompting ?? '').trim(),
      structured_output: String(parsed.academic_mapping.structured_output ?? '').trim(),
      prompt_chaining: String(parsed.academic_mapping.prompt_chaining ?? '').trim(),
      output_evaluation: String(parsed.academic_mapping.output_evaluation ?? '').trim(),
      bias_mitigation: String(parsed.academic_mapping.bias_mitigation ?? '').trim(),
      prompt_iteration: String(parsed.academic_mapping.prompt_iteration ?? '').trim(),
    },
    recommendation: {
      best_version: bestKey,
      reason: parsed.recommendation.reason,
      improvements: {
        v1: parsed.recommendation.improvements.v1,
        v2: parsed.recommendation.improvements.v2,
        v3: parsed.recommendation.improvements.v3,
        v4: parsed.recommendation.improvements.v4,
      },
      demo_readiness: demoReadiness,
    },
  };
}

export async function runFinalIntelligencePipeline(params: {
  userPriority: string;
  comparisonTable: CompetitorComparisonRow[];
  aggregatedData: AggregatedAnalysisInput;
}): Promise<FinalIntelligenceOutput> {
  const userPriority = params.userPriority.trim();
  if (!userPriority) {
    throw new Error('User priority is required to generate a personalized recommendation.');
  }

  const comparisonTable: CompetitorComparisonRow[] = (
    Array.isArray(params.comparisonTable) ? params.comparisonTable : []
  )
    .map((row) => ({
      feature: String(row.feature ?? '').trim(),
      product_a_verdict: String(row.product_a_verdict ?? '').trim() || 'Insufficient Data',
      product_b_verdict: String(row.product_b_verdict ?? '').trim() || 'Insufficient Data',
      winner: String(row.winner ?? '').trim() || 'Insufficient Data',
    }))
    .filter((row) => row.feature.length > 0);

  if (comparisonTable.length === 0) {
    throw new Error('Provide at least one comparison table row before running Final Intelligence.');
  }

  // Deterministic Task D KPI computation
  const kpis = computeDashboardKpis(params.aggregatedData);
  const priorityRow = findPriorityMatchingRow(userPriority, comparisonTable);

  // Task A: Execute all four recommendation strategies in true parallel isolation
  const [v1_zero_shot, v2_role_based, v3_few_shot, v4_structured] = await Promise.all([
    runFinalV1ZeroShot(userPriority, comparisonTable),
    runFinalV2RoleBased(userPriority, comparisonTable),
    runFinalV3FewShot(userPriority, comparisonTable),
    runFinalV4Structured(userPriority, comparisonTable, priorityRow),
  ]);

  // Tasks B, C, D (academic_mapping), and E (recommendation + demo_readiness)
  const { evaluation, comparison, academic_mapping, recommendation } =
    await runFinalAuditAndAcademicMapping(userPriority, comparisonTable, priorityRow, kpis, {
      v1_zero_shot,
      v2_role_based,
      v3_few_shot,
      v4_structured,
    });

  // Return ONE strict JSON object matching the exact output schema
  return {
    user_priority: userPriority,
    comparison_table: comparisonTable,
    v1_zero_shot,
    v2_role_based,
    v3_few_shot,
    v4_structured,
    evaluation,
    comparison,
    kpis,
    academic_mapping,
    recommendation,
  };
}
