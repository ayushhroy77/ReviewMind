import type { ReviewInsightsInput } from '../shared/types.ts';

export interface DescriptionPreset {
  id: string;
  label: string;
  hint: string;
  specs: Record<string, string>;
  insights: ReviewInsightsInput;
}

export const DESCRIPTION_PRESETS: DescriptionPreset[] = [
  {
    id: 'aerobuds-pro',
    label: 'AeroBuds Pro',
    hint: '5 specs · Mixed insights',
    specs: {
      Product: 'AeroBuds Pro Wireless Headphones',
      Battery: '30h',
      Charging: 'USB-C',
      Mic: 'Standard built-in microphone',
      Weight: '245g',
    },
    insights: {
      positive: [
        'long battery easily lasts through multi-day travel',
        'crisp sound clarity on vocals and acoustic tracks',
        'comfortable earcups for extended work sessions',
      ],
      negative: [
        'microphone clarity could be improved in noisy offices',
        'carrying case hinge feels lightweight',
      ],
    },
  },
  {
    id: 'sparse-specs',
    label: 'Sparse specs test',
    hint: 'Empty specs {} · Anti-hallucination',
    specs: {},
    insights: {
      positive: ['great sound quality', 'straightforward setup out of the box'],
      negative: ['included cable feels short'],
    },
  },
  {
    id: 'voltcharge-65w',
    label: 'VoltCharge 65W',
    hint: '3 specs · Thermal trade-off',
    specs: {
      Product: 'VoltCharge 65W Dual-Port Charger',
      Output: '65W USB-C PD',
      Design: 'Foldable prongs',
    },
    insights: {
      positive: [
        'compact footprint fits easily in a travel pouch',
        'reliably powers laptops and phones at full speed',
      ],
      negative: ['runs noticeably warm when both ports are at peak load'],
    },
  },
  {
    id: 'lumadesk-lamp',
    label: 'LumaDesk Lamp',
    hint: '3 specs · Ergonomic note',
    specs: {
      Product: 'LumaDesk LED Desk Lamp',
      Material: 'Anodized aluminum',
      Lighting: '3 brightness levels',
    },
    insights: {
      positive: [
        'sturdy weighted base never tips over',
        'flicker-free illumination reduces eye strain at night',
      ],
      negative: ['touch dimmer is overly sensitive', 'power cord could be longer'],
    },
  },
];

export const DESCRIPTION_STRATEGY_SPECS = [
  {
    key: 'v1' as const,
    fieldKey: 'v1_zero_shot' as const,
    name: 'v1 Zero-Shot',
    shortName: 'v1',
    summary: 'Raw specs and insights only. No copywriting role, no style examples, no hallucination constraints.',
    promptPreview:
      'Generate a product description as JSON with title, short_description, detailed_description, key_selling_points, fair_limitations, unsupported_claims, and confidence (0 to 1).',
  },
  {
    key: 'v2' as const,
    fieldKey: 'v2_role_based' as const,
    name: 'v2 Role-Based',
    shortName: 'v2',
    summary: 'Expert e-commerce copywriter persona applying conversion and trust judgement.',
    promptPreview:
      'System role: Expert e-commerce copywriter specializing in consumer product pages that convert shoppers while building long-term trust.',
  },
  {
    key: 'v3' as const,
    fieldKey: 'v3_few_shot' as const,
    name: 'v3 Few-Shot',
    shortName: 'v3',
    summary: 'Mimics three reference examples covering praised specs, fair limitation caveats, and empty-spec transparency.',
    promptPreview:
      'Ex1: {Battery: 30h} + "long battery" -> "Experience all-day listening with up to 30 hours of battery life, a feature customers consistently praise."\nEx2: {Mic: standard} + "mic unclear" -> "Note: some customers mention microphone clarity could be improved for calls."\nEx3: {} + "great sound" -> "Customers love the sound quality, though detailed specifications are not available."',
  },
  {
    key: 'v4' as const,
    fieldKey: 'v4_structured' as const,
    name: 'v4 Structured',
    shortName: 'v4',
    summary: 'Constraint-based ReviewMind schema: strictly supplied facts only, zero invented numbers, mandatory fair limitation, self-audited unsupported_claims, calibrated confidence.',
    promptPreview:
      'Rules: Use ONLY supplied specs & insights; do NOT invent numbers or features; mention at least one limitation fairly; list any numeric claims not in specs under unsupported_claims; keep tone professional; calibrated confidence in [0, 1].',
  },
];

export const DESCRIPTION_RUBRIC_CRITERIA = [
  {
    key: 'factual_grounding' as const,
    label: 'Factual grounding',
    description: 'Does every product claim trace directly to a supplied specification or review insight?',
  },
  {
    key: 'hallucination_risk' as const,
    label: 'Hallucination safety',
    description: '5 = very low risk of invented facts, numbers, or unstated features; 1 = fabricates specs.',
  },
  {
    key: 'persuasiveness' as const,
    label: 'Persuasiveness',
    description: 'Does it clearly communicate product value and sell effectively without exaggeration?',
  },
  {
    key: 'tone' as const,
    label: 'Professional tone',
    description: 'Is the copy professional, balanced, and respectful of customers when noting trade-offs?',
  },
  {
    key: 'schema_adherence' as const,
    label: 'Schema adherence',
    description: 'Does the response match all required fields cleanly, including fair_limitations and unsupported_claims?',
  },
];
