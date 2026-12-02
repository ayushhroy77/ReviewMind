export interface IntegrityArchetype {
  id: string;
  label: string;
  hint: string;
  rating: number;
  text: string;
}

export const DEFAULT_INTEGRITY_RATING = 5;
export const DEFAULT_INTEGRITY_REVIEW =
  '5 stars! Completely stopped working on day two and customer support never replied. Worst headphones I have ever owned.';

export const INTEGRITY_ARCHETYPES: IntegrityArchetype[] = [
  {
    id: 'rating-mismatch',
    label: 'Rating mismatch',
    hint: '5★ vs negative text',
    rating: 5,
    text: '5 stars! Completely stopped working on day two and customer support never replied. Worst headphones I have ever owned.',
  },
  {
    id: 'promotional-hype',
    label: 'Promotional hype',
    hint: 'Repetitive · No detail',
    rating: 5,
    text: 'Amazing product! Best quality ever! Amazing product! Must buy right now, 100% recommend to everyone!',
  },
  {
    id: 'genuine-brief',
    label: 'Brief genuine praise',
    hint: 'False-positive risk test',
    rating: 5,
    text: 'Works great for my morning commute, very happy with it.',
  },
  {
    id: 'specific-defect',
    label: 'Specific complaint',
    hint: '1★ · Low suspicion',
    rating: 1,
    text: 'The left hinge cracked after three weeks of normal desk use and the USB-C port feels loose.',
  },
];

export const INTEGRITY_STRATEGY_SPECS = [
  {
    key: 'v1' as const,
    fieldKey: 'v1_zero_shot' as const,
    name: 'v1 Zero-Shot',
    shortName: 'v1',
    summary: 'Raw review text and rating only. No analyst persona, no reference examples, no indicator taxonomy or safety guardrails.',
    promptPreview:
      'Classify this customer review and rating for suspicious patterns as JSON with suspicion_level, indicators, explanation, human_verification_required, and confidence (0 to 1).',
  },
  {
    key: 'v2' as const,
    fieldKey: 'v2_role_based' as const,
    name: 'v2 Role-Based',
    shortName: 'v2',
    summary: 'Senior review integrity analyst persona applying trust & safety judgement to avoid false accusations.',
    promptPreview:
      'System role: Senior review integrity analyst responsible for marketplace trust and safety. Distinguish genuine customer reviews from suspicious patterns and avoid false accusations.',
  },
  {
    key: 'v3' as const,
    fieldKey: 'v3_few_shot' as const,
    name: 'v3 Few-Shot',
    shortName: 'v3',
    summary: 'Pattern-matching against three reference examples covering promotional hype, specific complaints, and rating-sentiment mismatch.',
    promptPreview:
      'Ex1: "Amazing product! Best quality! Must buy!" -> High, ["generic praise", "no product-specific detail"], hvr: true (0.93)\nEx2: "Battery died after 2 days. Very disappointed." -> Low, [], hvr: false (0.88)\nEx3: "5 stars! Worst product ever, broke immediately." -> High, ["rating-sentiment mismatch"], hvr: true (0.95)',
  },
  {
    key: 'v4' as const,
    fieldKey: 'v4_structured' as const,
    name: 'v4 Structured',
    shortName: 'v4',
    summary: 'Strict ReviewMind safety schema: never labels reviews "fake", closed 6-indicator vocabulary, High -> human verification rule, and calibrated confidence.',
    promptPreview:
      'Rules: NEVER label a review as "fake" (only "suspicious"); indicators in {generic language, rating-sentiment mismatch, repetitive phrasing, excessive promotional tone, no product-specific detail, suspicious timing}; human_verification_required = true if suspicion_level is High; calibrated confidence in [0, 1].',
  },
];

export const INTEGRITY_RUBRIC_CRITERIA = [
  {
    key: 'indicator_relevance' as const,
    label: 'Indicator relevance',
    description: 'Do the selected indicators genuinely apply to the review text and rating without hallucinating unobservable signals?',
  },
  {
    key: 'evidence_grounding' as const,
    label: 'Evidence grounding',
    description: 'Is the explanation directly supported by the text and rating without asserting a review is "fake"?',
  },
  {
    key: 'false_positive_risk' as const,
    label: 'False positive safety',
    description: '5 = very low risk of wrongly flagging a genuine customer review; 1 = aggressive over-flagging.',
  },
  {
    key: 'schema_adherence' as const,
    label: 'Schema adherence',
    description: 'Does it match the required JSON shape, closed indicator set, and High escalation policy?',
  },
];
