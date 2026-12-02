export type StrategyKey = 'v1' | 'v2' | 'v3' | 'v4';

export interface DatasetValidation {
  total_rows: number;
  missing_fields: string[];
  duplicate_review_ids: string[];
  invalid_ratings: string[];
  date_format_errors: string[];
}

export interface ClassificationResult {
  category: string;
  intent: string;
  sentiment: string;
  severity: string;
  action_needed: boolean;
  confidence: number;
  reasoning: string;
}

export interface StrategyComparison {
  accuracy_winner: StrategyKey;
  accuracy_reason: string;
  consistency_winner: StrategyKey;
  consistency_reason: string;
  reasoning_winner: StrategyKey;
  reasoning_reason: string;
  per_version_notes: {
    v1: string;
    v2: string;
    v3: string;
    v4: string;
  };
}

export interface FinalRecommendation {
  best_version: StrategyKey;
  reason: string;
  improvements: {
    v1: string;
    v2: string;
    v3: string;
    v4: string;
  };
}

/**
 * Strict ReviewMind Ingestion Engine Output Schema
 */
export interface ReviewMindOutput {
  dataset_validation: DatasetValidation;
  review_text: string;
  v1_zero_shot: ClassificationResult;
  v2_role_based: ClassificationResult;
  v3_few_shot: ClassificationResult;
  v4_structured: ClassificationResult;
  comparison: StrategyComparison;
  recommendation: FinalRecommendation;
}

export interface ParsedCsvRow {
  rowIndex: number;
  reviewId: string;
  product: string;
  rating: string;
  reviewDate: string;
  reviewText: string;
  raw: Record<string, string>;
  issues: {
    missingFields: string[];
    isDuplicateId: boolean;
    invalidRating: boolean;
    dateFormatError: boolean;
  };
}

export interface ParsedCsvDataset {
  headers: string[];
  rows: ParsedCsvRow[];
  validation: DatasetValidation;
}

export interface RunHistoryEntry {
  id: string;
  timestamp: string;
  datasetName: string;
  reviewPreview: string;
  output: ReviewMindOutput;
}

// ---------------------------------------------------------------------------
// ReviewMind Aspect Sentiment Engine Types
// ---------------------------------------------------------------------------

export const ALLOWED_ASPECTS = [
  'Battery Life',
  'Sound Quality',
  'Comfort',
  'Microphone',
  'Build Quality',
  'Connectivity',
  'Charging',
  'Price',
  'Other',
  'Unknown',
] as const;

export type AllowedAspect = (typeof ALLOWED_ASPECTS)[number];

export interface AspectItem {
  aspect: string;
  sentiment: string;
  evidence: string;
}

export interface AspectExtractionResult {
  aspects: AspectItem[];
  overall_sentiment: string;
  confidence: number;
}

export interface RubricScore {
  aspect_coverage: number;
  evidence_fidelity: number;
  sentiment_accuracy: number;
  schema_adherence: number;
  overall: number;
  major_issues: string[];
  verdict: 'pass' | 'revise';
}

export interface AspectEvaluationMap {
  v1: RubricScore;
  v2: RubricScore;
  v3: RubricScore;
  v4: RubricScore;
}

/**
 * Strict ReviewMind Aspect Sentiment Engine Output Schema
 */
export interface AspectSentimentOutput {
  review_text: string;
  v1_zero_shot: AspectExtractionResult;
  v2_role_based: AspectExtractionResult;
  v3_few_shot: AspectExtractionResult;
  v4_structured: AspectExtractionResult;
  evaluation: AspectEvaluationMap;
  comparison: StrategyComparison;
  recommendation: FinalRecommendation;
}

export interface AspectRunHistoryEntry {
  id: string;
  timestamp: string;
  reviewPreview: string;
  output: AspectSentimentOutput;
}

// ---------------------------------------------------------------------------
// ReviewMind Review Integrity Engine Types
// ---------------------------------------------------------------------------

export const ALLOWED_INTEGRITY_INDICATORS = [
  'generic language',
  'rating-sentiment mismatch',
  'repetitive phrasing',
  'excessive promotional tone',
  'no product-specific detail',
  'suspicious timing',
] as const;

export type AllowedIntegrityIndicator = (typeof ALLOWED_INTEGRITY_INDICATORS)[number];

export interface IntegrityClassificationResult {
  suspicion_level: string;
  indicators: string[];
  explanation: string;
  human_verification_required: boolean;
  confidence: number;
}

export interface IntegrityRubricScore {
  indicator_relevance: number;
  evidence_grounding: number;
  false_positive_risk: number;
  schema_adherence: number;
  overall: number;
  major_issues: string[];
  verdict: 'pass' | 'revise';
}

export interface IntegrityEvaluationMap {
  v1: IntegrityRubricScore;
  v2: IntegrityRubricScore;
  v3: IntegrityRubricScore;
  v4: IntegrityRubricScore;
}

/**
 * Strict ReviewMind Review Integrity Engine Output Schema
 */
export interface ReviewIntegrityOutput {
  review_text: string;
  rating: number;
  v1_zero_shot: IntegrityClassificationResult;
  v2_role_based: IntegrityClassificationResult;
  v3_few_shot: IntegrityClassificationResult;
  v4_structured: IntegrityClassificationResult;
  evaluation: IntegrityEvaluationMap;
  comparison: StrategyComparison;
  recommendation: FinalRecommendation;
}

export interface IntegrityRunHistoryEntry {
  id: string;
  timestamp: string;
  rating: number;
  reviewPreview: string;
  output: ReviewIntegrityOutput;
}

// ---------------------------------------------------------------------------
// ReviewMind Description Engine Types
// ---------------------------------------------------------------------------

export interface ReviewInsightsInput {
  positive: string[];
  negative: string[];
}

export interface DescriptionGenerationResult {
  title: string;
  short_description: string;
  detailed_description: string;
  key_selling_points: string[];
  fair_limitations: string[];
  unsupported_claims: string[];
  confidence: number;
}

export interface DescriptionRubricScore {
  factual_grounding: number;
  hallucination_risk: number;
  persuasiveness: number;
  tone: number;
  schema_adherence: number;
  overall: number;
  major_issues: string[];
  verdict: 'pass' | 'revise';
}

export interface DescriptionEvaluationMap {
  v1: DescriptionRubricScore;
  v2: DescriptionRubricScore;
  v3: DescriptionRubricScore;
  v4: DescriptionRubricScore;
}

/**
 * Strict ReviewMind Description Engine Output Schema
 */
export interface DescriptionEngineOutput {
  product_specs: Record<string, string>;
  review_insights: ReviewInsightsInput;
  v1_zero_shot: DescriptionGenerationResult;
  v2_role_based: DescriptionGenerationResult;
  v3_few_shot: DescriptionGenerationResult;
  v4_structured: DescriptionGenerationResult;
  evaluation: DescriptionEvaluationMap;
  comparison: StrategyComparison;
  recommendation: FinalRecommendation;
}

export interface DescriptionRunHistoryEntry {
  id: string;
  timestamp: string;
  label: string;
  output: DescriptionEngineOutput;
}

// ---------------------------------------------------------------------------
// ReviewMind Competitor Engine Types
// ---------------------------------------------------------------------------

export const ALLOWED_COMPETITOR_WINNERS = [
  'Product A',
  'Product B',
  'Tie',
  'Insufficient Data',
] as const;

export type AllowedCompetitorWinner = (typeof ALLOWED_COMPETITOR_WINNERS)[number];

export interface CompetitorComparisonRow {
  feature: string;
  product_a_verdict: string;
  product_b_verdict: string;
  winner: string;
}

export interface CompetitorComparisonResult {
  comparison_table: CompetitorComparisonRow[];
  summary: string;
  confidence: number;
}

export interface CompetitorRubricScore {
  evidence_fidelity: number;
  verdict_justification: number;
  feature_coverage: number;
  schema_adherence: number;
  overall: number;
  major_issues: string[];
  verdict: 'pass' | 'revise';
}

export interface CompetitorEvaluationMap {
  v1: CompetitorRubricScore;
  v2: CompetitorRubricScore;
  v3: CompetitorRubricScore;
  v4: CompetitorRubricScore;
}

/**
 * Strict ReviewMind Competitor Engine Output Schema
 */
export interface CompetitorEngineOutput {
  product_a: string;
  product_b: string;
  product_a_insights: Record<string, string>;
  product_b_insights: Record<string, string>;
  v1_zero_shot: CompetitorComparisonResult;
  v2_role_based: CompetitorComparisonResult;
  v3_few_shot: CompetitorComparisonResult;
  v4_structured: CompetitorComparisonResult;
  evaluation: CompetitorEvaluationMap;
  comparison: StrategyComparison;
  recommendation: FinalRecommendation;
}

export interface CompetitorRunHistoryEntry {
  id: string;
  timestamp: string;
  matchupLabel: string;
  output: CompetitorEngineOutput;
}

// ---------------------------------------------------------------------------
// ReviewMind Final Intelligence Engine Types
// ---------------------------------------------------------------------------

export const ALLOWED_RECOMMENDED_PRODUCTS = [
  'Product A',
  'Product B',
  'No Clear Winner',
] as const;

export type AllowedRecommendedProduct = (typeof ALLOWED_RECOMMENDED_PRODUCTS)[number];

export interface FinalRecommendationStrategyResult {
  recommended_product: string;
  justification: string;
  caveats: string[];
  confidence: number;
}

export interface FinalRubricScore {
  evidence_grounding: number;
  alignment_with_priority: number;
  honesty_of_caveats: number;
  schema_adherence: number;
  overall: number;
  major_issues: string[];
  verdict: 'pass' | 'revise';
}

export interface FinalEvaluationMap {
  v1: FinalRubricScore;
  v2: FinalRubricScore;
  v3: FinalRubricScore;
  v4: FinalRubricScore;
}

export interface AspectAggregatedStat {
  aspect: string;
  count: number;
  positive_count: number;
  negative_count: number;
}

export interface AggregatedAnalysisInput {
  total_reviews: number;
  positive_reviews: number;
  negative_reviews: number;
  high_suspicion_review_count: number;
  aspect_stats: AspectAggregatedStat[];
}

export interface DashboardKpis {
  total_reviews: number;
  positive_sentiment_pct: number;
  negative_sentiment_pct: number;
  most_loved_aspect: {
    name: string;
    pct: number;
  };
  most_criticized_aspect: {
    name: string;
    pct: number;
  };
  high_suspicion_review_count: number;
  aspect_frequency_top5: {
    aspect: string;
    count: number;
    positive_pct: number;
  }[];
}

export interface AcademicMapping {
  role_based_prompting: string;
  zero_shot_prompting: string;
  few_shot_prompting: string;
  structured_output: string;
  prompt_chaining: string;
  output_evaluation: string;
  bias_mitigation: string;
  prompt_iteration: string;
}

export interface FinalIntelligenceRecommendation extends FinalRecommendation {
  demo_readiness: 'pass' | 'revise';
}

/**
 * Strict ReviewMind Final Intelligence Engine Output Schema
 */
export interface FinalIntelligenceOutput {
  user_priority: string;
  comparison_table: CompetitorComparisonRow[];
  v1_zero_shot: FinalRecommendationStrategyResult;
  v2_role_based: FinalRecommendationStrategyResult;
  v3_few_shot: FinalRecommendationStrategyResult;
  v4_structured: FinalRecommendationStrategyResult;
  evaluation: FinalEvaluationMap;
  comparison: StrategyComparison;
  kpis: DashboardKpis;
  academic_mapping: AcademicMapping;
  recommendation: FinalIntelligenceRecommendation;
}

export interface FinalRunHistoryEntry {
  id: string;
  timestamp: string;
  priorityLabel: string;
  output: FinalIntelligenceOutput;
}




