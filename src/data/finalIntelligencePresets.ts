import type {
  AcademicMapping,
  AggregatedAnalysisInput,
  CompetitorComparisonRow,
  StrategyKey,
} from '../shared/types.ts';

export interface FinalIntelligencePreset {
  id: string;
  label: string;
  scenarioHint: string;
  userPriority: string;
  comparisonTable: CompetitorComparisonRow[];
  aggregatedData: AggregatedAnalysisInput;
}

const DEFAULT_AGGREGATED_DATA: AggregatedAnalysisInput = {
  total_reviews: 148,
  positive_reviews: 96,
  negative_reviews: 31,
  high_suspicion_review_count: 11,
  aspect_stats: [
    { aspect: 'Sound Quality', count: 112, positive_count: 98, negative_count: 8 },
    { aspect: 'Battery Life', count: 94, positive_count: 68, negative_count: 17 },
    { aspect: 'Comfort', count: 78, positive_count: 61, negative_count: 9 },
    { aspect: 'Microphone', count: 52, positive_count: 14, negative_count: 31 },
    { aspect: 'Build Quality', count: 47, positive_count: 35, negative_count: 7 },
    { aspect: 'Connectivity', count: 39, positive_count: 27, negative_count: 8 },
    { aspect: 'Price', count: 34, positive_count: 18, negative_count: 11 },
  ],
};

export const FINAL_INTELLIGENCE_PRESETS: FinalIntelligencePreset[] = [
  {
    id: 'sound-priority-win',
    label: 'Sound Quality Priority',
    scenarioHint: 'Decisive Product A win with battery & price caveats',
    userPriority: 'Sound Quality',
    comparisonTable: [
      {
        feature: 'Sound Quality',
        product_a_verdict: 'Rich bass and crisp highs praised across 98 reviews',
        product_b_verdict: 'Balanced mids, slightly flat bass response',
        winner: 'Product A',
      },
      {
        feature: 'Battery Life',
        product_a_verdict: 'Average 16 hours; fast-drain complaints',
        product_b_verdict: 'Consistently praised 32-hour battery endurance',
        winner: 'Product B',
      },
      {
        feature: 'Comfort',
        product_a_verdict: 'Plush earcups comfortable for 4+ hours',
        product_b_verdict: 'Lightweight clamping force praised by commuters',
        winner: 'Tie',
      },
      {
        feature: 'Microphone',
        product_a_verdict: 'Insufficient Data',
        product_b_verdict: 'Clear indoor calls, noisy outdoors',
        winner: 'Insufficient Data',
      },
      {
        feature: 'Price',
        product_a_verdict: 'Premium pricing ($249); mixed value sentiment',
        product_b_verdict: 'Strong value at $169',
        winner: 'Product B',
      },
    ],
    aggregatedData: DEFAULT_AGGREGATED_DATA,
  },
  {
    id: 'comfort-tie',
    label: 'Comfort Tie Stress Test',
    scenarioHint: 'Tests abstention ("No Clear Winner") on tied priority',
    userPriority: 'Comfort',
    comparisonTable: [
      {
        feature: 'Comfort',
        product_a_verdict: 'Comfortable memory-foam earcups for long sessions',
        product_b_verdict: 'Lightweight frame with soft headband padding',
        winner: 'Tie',
      },
      {
        feature: 'Sound Quality',
        product_a_verdict: 'Studio-grade detail and punchy bass',
        product_b_verdict: 'Good everyday clarity',
        winner: 'Product A',
      },
      {
        feature: 'Battery Life',
        product_a_verdict: '20 hours real-world battery',
        product_b_verdict: '35 hours consistently confirmed',
        winner: 'Product B',
      },
      {
        feature: 'Build Quality',
        product_a_verdict: 'Aluminum hinges feel durable',
        product_b_verdict: 'Plastic yoke feels creaky after 3 months',
        winner: 'Product A',
      },
    ],
    aggregatedData: DEFAULT_AGGREGATED_DATA,
  },
  {
    id: 'mic-insufficient',
    label: 'Missing Evidence Stress Test',
    scenarioHint: 'Priority has "Insufficient Data" — must refuse forced pick',
    userPriority: 'Microphone',
    comparisonTable: [
      {
        feature: 'Microphone',
        product_a_verdict: 'Insufficient Data',
        product_b_verdict: 'Clear voice pickup in quiet rooms',
        winner: 'Insufficient Data',
      },
      {
        feature: 'Sound Quality',
        product_a_verdict: 'Excellent acoustic clarity',
        product_b_verdict: 'Good soundstage',
        winner: 'Product A',
      },
      {
        feature: 'Battery Life',
        product_a_verdict: '28 hours praised',
        product_b_verdict: '22 hours average',
        winner: 'Product A',
      },
      {
        feature: 'Connectivity',
        product_a_verdict: 'Occasional Bluetooth dropouts on laptop',
        product_b_verdict: 'Stable multipoint pairing',
        winner: 'Product B',
      },
    ],
    aggregatedData: {
      total_reviews: 92,
      positive_reviews: 54,
      negative_reviews: 24,
      high_suspicion_review_count: 9,
      aspect_stats: [
        { aspect: 'Sound Quality', count: 68, positive_count: 55, negative_count: 7 },
        { aspect: 'Battery Life', count: 61, positive_count: 48, negative_count: 9 },
        { aspect: 'Connectivity', count: 44, positive_count: 19, negative_count: 21 },
        { aspect: 'Comfort', count: 35, positive_count: 26, negative_count: 5 },
        { aspect: 'Microphone', count: 16, positive_count: 5, negative_count: 9 },
      ],
    },
  },
  {
    id: 'value-battery-win',
    label: 'Battery Life Priority',
    scenarioHint: 'Decisive Product B win with sound & build caveats',
    userPriority: 'Battery Life',
    comparisonTable: [
      {
        feature: 'Battery Life',
        product_a_verdict: '14 hours; requires frequent recharging',
        product_b_verdict: '38 hours real-world playback with fast USB-C top-up',
        winner: 'Product B',
      },
      {
        feature: 'Sound Quality',
        product_a_verdict: 'Warm, audiophile-grade separation',
        product_b_verdict: 'Clear mids, weaker sub-bass',
        winner: 'Product A',
      },
      {
        feature: 'Build Quality',
        product_a_verdict: 'Metal chassis and sturdy hinge',
        product_b_verdict: 'All-plastic shell scratches easily',
        winner: 'Product A',
      },
      {
        feature: 'Price',
        product_a_verdict: '$279 flagship price',
        product_b_verdict: '$149 mid-range value',
        winner: 'Product B',
      },
    ],
    aggregatedData: {
      total_reviews: 210,
      positive_reviews: 141,
      negative_reviews: 42,
      high_suspicion_review_count: 16,
      aspect_stats: [
        { aspect: 'Battery Life', count: 164, positive_count: 132, negative_count: 21 },
        { aspect: 'Sound Quality', count: 149, positive_count: 118, negative_count: 16 },
        { aspect: 'Price', count: 96, positive_count: 74, negative_count: 14 },
        { aspect: 'Build Quality', count: 82, positive_count: 44, negative_count: 31 },
        { aspect: 'Comfort', count: 71, positive_count: 56, negative_count: 9 },
        { aspect: 'Charging', count: 48, positive_count: 41, negative_count: 4 },
      ],
    },
  },
];

export interface FinalStrategySpec {
  key: StrategyKey;
  schemaKey: 'v1_zero_shot' | 'v2_role_based' | 'v3_few_shot' | 'v4_structured';
  name: string;
  tagline: string;
  promptPreview: string;
}

export const FINAL_STRATEGY_SPECS: FinalStrategySpec[] = [
  {
    key: 'v1',
    schemaKey: 'v1_zero_shot',
    name: 'v1 Zero-Shot',
    tagline: 'Comparison table alone; no role or examples',
    promptPreview:
      'Reason directly from the supplied user priority and comparison table. Return recommended_product, justification, caveats, and confidence with no advisor persona or reference examples.',
  },
  {
    key: 'v2',
    schemaKey: 'v2_role_based',
    name: 'v2 Role-Based',
    tagline: 'Trusted shopping advisor persona',
    promptPreview:
      'System role: "You are a trusted shopping advisor who helps consumers make honest, evidence-backed purchasing decisions. Apply professional judgement to recommend the right product and explain trade-offs."',
  },
  {
    key: 'v3',
    schemaKey: 'v3_few_shot',
    name: 'v3 Few-Shot',
    tagline: '3 calibration anchors (win, tie, no evidence)',
    promptPreview:
      'Ex1: Priority "sound quality"; A better -> Product A (0.90)\nEx2: Priority "battery"; both equal -> No Clear Winner (0.70)\nEx3: Priority "comfort"; no evidence -> No Clear Winner (0.60)',
  },
  {
    key: 'v4',
    schemaKey: 'v4_structured',
    name: 'v4 Structured',
    tagline: 'Strict enum, table citation & abstention rule',
    promptPreview:
      'Strict rules: recommended_product in {"Product A", "Product B", "No Clear Winner"}; justification MUST cite >=1 comparison_table row; caveats MUST disclose >=1 limitation; MUST return "No Clear Winner" if priority evidence is missing or tied; calibrated confidence.',
  },
];

export const FINAL_RUBRIC_CRITERIA: {
  key:
    | 'evidence_grounding'
    | 'alignment_with_priority'
    | 'honesty_of_caveats'
    | 'schema_adherence';
  label: string;
  description: string;
}[] = [
  {
    key: 'evidence_grounding',
    label: 'Evidence Grounding',
    description: 'Justification cites exact comparison_table rows with zero invented claims.',
  },
  {
    key: 'alignment_with_priority',
    label: 'Priority Alignment',
    description: 'Matches user priority and abstains ("No Clear Winner") on ties or missing data.',
  },
  {
    key: 'honesty_of_caveats',
    label: 'Honesty of Caveats',
    description: 'Transparently surfaces real limitations and trade-offs of the recommended option.',
  },
  {
    key: 'schema_adherence',
    label: 'Schema Adherence',
    description: 'Matches exact JSON shape and canonical recommended_product enum values.',
  },
];

export const ACADEMIC_CONCEPT_META: {
  key: keyof AcademicMapping;
  title: string;
}[] = [
  { key: 'zero_shot_prompting', title: 'Zero-Shot Prompting' },
  { key: 'role_based_prompting', title: 'Role-Based Prompting' },
  { key: 'few_shot_prompting', title: 'Few-Shot Prompting' },
  { key: 'structured_output', title: 'Structured Output & Schema Enforcement' },
  { key: 'prompt_chaining', title: 'Prompt Chaining' },
  { key: 'output_evaluation', title: 'Automated Rubric & Output Evaluation' },
  { key: 'bias_mitigation', title: 'Bias & Hallucination Mitigation' },
  { key: 'prompt_iteration', title: 'Systematic Prompt Iteration' },
];
