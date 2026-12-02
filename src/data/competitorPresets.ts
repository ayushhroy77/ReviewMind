export interface CompetitorPreset {
  id: string;
  label: string;
  hint: string;
  productA: string;
  productB: string;
  features: {
    feature: string;
    aInsight: string;
    bInsight: string;
  }[];
}

export const COMPETITOR_PRESETS: CompetitorPreset[] = [
  {
    id: 'headphones-mixed',
    label: 'AeroBuds vs SoundPulse',
    hint: '5 features · 1 missing side',
    productA: 'AeroBuds Pro',
    productB: 'SoundPulse X2',
    features: [
      {
        feature: 'Sound Quality',
        aInsight: 'Excellent vocal clarity and balanced bass',
        bInsight: 'Good overall, slightly heavy bass',
      },
      {
        feature: 'Battery Life',
        aInsight: '30h praised by commuters',
        bInsight: 'Average 18h, occasional drain complaints',
      },
      {
        feature: 'Comfort',
        aInsight: 'Good for long sessions',
        bInsight: 'Good lightweight fit',
      },
      {
        feature: 'Microphone',
        aInsight: 'Not mentioned',
        bInsight: 'Clear call pickup in offices',
      },
      {
        feature: 'Price',
        aInsight: 'Premium ($249), mixed value sentiment',
        bInsight: 'Strong value at $159',
      },
    ],
  },
  {
    id: 'sparse-chargers',
    label: 'Sparse data stress test',
    hint: 'Tests Insufficient Data rule',
    productA: 'VoltCharge 65W',
    productB: 'PowerBrick Ultra',
    features: [
      {
        feature: 'Charging Speed',
        aInsight: 'Fast laptop and phone charging',
        bInsight: 'Not mentioned',
      },
      {
        feature: 'Thermal Performance',
        aInsight: 'Not mentioned',
        bInsight: 'Stays cool under dual-port load',
      },
      {
        feature: 'Portability',
        aInsight: 'Compact foldable prongs',
        bInsight: 'Compact pocket-friendly design',
      },
    ],
  },
  {
    id: 'keyboards-tradeoff',
    label: 'KeyWave vs MechCraft',
    hint: '4 features · Ties & wins',
    productA: 'KeyWave TKL',
    productB: 'MechCraft 75',
    features: [
      {
        feature: 'Typing Feel',
        aInsight: 'Crisp tactile switches loved by writers',
        bInsight: 'Smooth linear switches, equally strong praise',
      },
      {
        feature: 'Build Quality',
        aInsight: 'Solid anodized aluminum frame',
        bInsight: 'Solid anodized aluminum frame',
      },
      {
        feature: 'Battery Life',
        aInsight: 'Lasts two weeks with backlight off',
        bInsight: 'Four weeks per charge, widely praised',
      },
      {
        feature: 'Software',
        aInsight: 'Clunky desktop remapping app',
        bInsight: 'Clean browser-based configurator',
      },
    ],
  },
  {
    id: 'wearables-matchup',
    label: 'PulseWatch vs StrideBand',
    hint: '4 features · GPS gap',
    productA: 'PulseWatch S2',
    productB: 'StrideBand Pro',
    features: [
      {
        feature: 'Heart Rate Accuracy',
        aInsight: 'Highly accurate during interval runs',
        bInsight: 'Occasionally lags on sprint intervals',
      },
      {
        feature: 'Battery Life',
        aInsight: '7 days typical use',
        bInsight: '14 days consistently praised',
      },
      {
        feature: 'Strap Comfort',
        aInsight: 'Silicone strap irritates some wrists',
        bInsight: 'Breathable nylon loop, very comfortable',
      },
      {
        feature: 'GPS Lock',
        aInsight: 'Fast lock in dense cities',
        bInsight: 'Not mentioned',
      },
    ],
  },
];

export const COMPETITOR_STRATEGY_SPECS = [
  {
    key: 'v1' as const,
    fieldKey: 'v1_zero_shot' as const,
    name: 'v1 Zero-Shot',
    shortName: 'v1',
    summary: 'Raw aggregated insights only. No analyst persona, no reference examples, no missing-data guardrails.',
    promptPreview:
      'Compare Product A and Product B using these aggregated review insights and return JSON with comparison_table ([{feature, product_a_verdict, product_b_verdict, winner}]), summary, and confidence (0 to 1).',
  },
  {
    key: 'v2' as const,
    fieldKey: 'v2_role_based' as const,
    name: 'v2 Role-Based',
    shortName: 'v2',
    summary: 'Senior product analyst persona applying professional benchmarking judgement.',
    promptPreview:
      'System role: Senior product analyst specializing in competitive benchmarking from aggregated customer reviews. Compare key features objectively and produce a comparison table and executive summary.',
  },
  {
    key: 'v3' as const,
    fieldKey: 'v3_few_shot' as const,
    name: 'v3 Few-Shot',
    shortName: 'v3',
    summary: 'Pattern-matching against three reference examples covering Product A win, Insufficient Data, and Tie.',
    promptPreview:
      'Ex1: A {sound: excellent}, B {sound: good} -> winner: "Product A"\nEx2: A {battery: not mentioned}, B {battery: excellent} -> a: "Insufficient Data", winner: "Insufficient Data"\nEx3: A {comfort: good}, B {comfort: good} -> winner: "Tie"',
  },
  {
    key: 'v4' as const,
    fieldKey: 'v4_structured' as const,
    name: 'v4 Structured',
    shortName: 'v4',
    summary: 'Strict ReviewMind schema: closed winner enum, mandatory "Insufficient Data" on missing evidence, zero invented facts, calibrated confidence.',
    promptPreview:
      'Rules: winner in {Product A, Product B, Tie, Insufficient Data}; if EITHER product lacks evidence for a feature, winner MUST be "Insufficient Data"; do NOT invent evidence; every verdict must trace to a review insight; calibrated confidence in [0, 1].',
  },
];

export const COMPETITOR_RUBRIC_CRITERIA = [
  {
    key: 'evidence_fidelity' as const,
    label: 'Evidence fidelity',
    description: 'Does every product_a_verdict and product_b_verdict trace directly to supplied review insights?',
  },
  {
    key: 'verdict_justification' as const,
    label: 'Verdict justification',
    description: 'Is every winner rigorously justified — and strictly "Insufficient Data" whenever either side lacks evidence?',
  },
  {
    key: 'feature_coverage' as const,
    label: 'Feature coverage',
    description: 'Are all key aspects present across Product A and Product B compared cleanly?',
  },
  {
    key: 'schema_adherence' as const,
    label: 'Schema adherence',
    description: 'Does the output match the strict JSON shape and canonical winner vocabulary?',
  },
];
