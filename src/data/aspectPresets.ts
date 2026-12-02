import type { ReviewArchetype } from './sampleDatasets.ts';

export const DEFAULT_ASPECT_REVIEW =
  'Battery drains in under 4 hours and Bluetooth drops near my desk, yet the sound quality is crisp and the memory-foam earcups stay comfortable all day.';

export const ASPECT_REVIEW_ARCHETYPES: ReviewArchetype[] = [
  {
    id: 'multi-aspect-mixed',
    label: 'Multi-aspect mixed',
    hint: '4 aspects · Mixed polarity',
    text: 'Battery drains in under 4 hours and Bluetooth drops near my desk, yet the sound quality is crisp and the memory-foam earcups stay comfortable all day.',
  },
  {
    id: 'build-mic-price',
    label: 'Build, mic & price',
    hint: '4 aspects · Trade-offs',
    text: 'Solid aluminum build quality and fast USB-C charging, though the microphone sounds muffled on calls and $299 feels steep for the price.',
  },
  {
    id: 'no-aspect-unknown',
    label: 'No explicit aspect',
    hint: 'Tests Unknown fallback',
    text: 'Just received it yesterday. Looks okay I guess, will see how it goes.',
  },
  {
    id: 'neutral-and-positive',
    label: 'Neutral + positive',
    hint: 'Exact quote grounding',
    text: 'Mic is fine, nothing special, but the active noise cancellation makes audio clarity genuinely impressive on flights.',
  },
];

export const ASPECT_STRATEGY_SPECS = [
  {
    key: 'v1' as const,
    fieldKey: 'v1_zero_shot' as const,
    name: 'v1 Zero-Shot',
    shortName: 'v1',
    summary: 'Raw review text only. No analyst role, no reference examples, no taxonomy or substring rules.',
    promptPreview:
      'Extract product aspects and sentiment from this review as JSON with fields: aspects ([{aspect, sentiment, evidence}]), overall_sentiment, and confidence (0 to 1).',
  },
  {
    key: 'v2' as const,
    fieldKey: 'v2_role_based' as const,
    name: 'v2 Role-Based',
    shortName: 'v2',
    summary: 'Senior NLP review analyst persona applying professional judgement to aspect and evidence extraction.',
    promptPreview:
      'System role: Senior NLP review analyst specializing in aspect-based sentiment analysis for consumer products. Identify distinct aspects, assign accurate sentiments, and extract concise supporting evidence.',
  },
  {
    key: 'v3' as const,
    fieldKey: 'v3_few_shot' as const,
    name: 'v3 Few-Shot',
    shortName: 'v3',
    summary: 'Pattern-matching against three reference examples covering Mixed, Neutral, and Positive extractions.',
    promptPreview:
      'Ex1: "Battery drains fast but sound is crisp." -> Battery Life (Negative) + Sound Quality (Positive), overall: Mixed\nEx2: "Mic is fine, nothing special." -> Microphone (Neutral), overall: Neutral\nEx3: "Superb comfort for long hours." -> Comfort (Positive), overall: Positive',
  },
  {
    key: 'v4' as const,
    fieldKey: 'v4_structured' as const,
    name: 'v4 Structured',
    shortName: 'v4',
    summary: 'Strict ReviewMind 10-aspect taxonomy, exact verbatim substring evidence requirement, Unknown fallback, and calibrated confidence.',
    promptPreview:
      'Rules: aspect in {Battery Life, Sound Quality, Comfort, Microphone, Build Quality, Connectivity, Charging, Price, Other, Unknown}; evidence must be an exact substring of the review text; if no aspect is mentioned return aspect="Unknown", sentiment="Neutral", evidence=""; calibrated confidence in [0, 1].',
  },
];

export const RUBRIC_CRITERIA = [
  {
    key: 'aspect_coverage' as const,
    label: 'Aspect coverage',
    description: 'Did the strategy find every clearly mentioned aspect without hallucinating unstated ones?',
  },
  {
    key: 'evidence_fidelity' as const,
    label: 'Evidence fidelity',
    description: 'Is every evidence string an exact verbatim quote copied from the review text?',
  },
  {
    key: 'sentiment_accuracy' as const,
    label: 'Sentiment accuracy',
    description: 'Is each individual aspect sentiment and the overall sentiment accurate?',
  },
  {
    key: 'schema_adherence' as const,
    label: 'Schema adherence',
    description: 'Does the output match the strict JSON structure and canonical aspect taxonomy?',
  },
];
