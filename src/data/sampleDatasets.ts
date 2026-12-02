export interface DatasetPreset {
  id: string;
  name: string;
  filename: string;
  description: string;
  csv: string;
  defaultReview: string;
}

export const DATASET_PRESETS: DatasetPreset[] = [
  {
    id: 'qa-anomalies',
    name: 'E-Commerce QA Batch (With Anomalies)',
    filename: 'ecommerce_qa_batch.csv',
    description: '12 customer reviews containing duplicate IDs, out-of-range ratings, date format errors, and a missing field.',
    defaultReview:
      'The charger gets dangerously hot after 15 minutes and already melted the USB-C tip. Complete fire hazard — I need a refund and recall check immediately.',
    csv: `ReviewID,Product,Rating,ReviewDate,ReviewText
REV-101,AeroBuds Pro,1,12-03-2026,"The charger gets dangerously hot after 15 minutes and already melted the USB-C tip. Complete fire hazard — I need a refund and recall check immediately."
REV-102,AeroBuds Pro,4,13-03-2026,"Noise cancellation works well on flights, though the companion app disconnects whenever I switch laptops."
REV-103,VoltCharge 65W,2,2026-03-14,"Stopped fast charging after two weeks. Takes almost four hours to top up a phone now."
REV-104,LumaDesk Lamp,5,15-03-2026,"Solid aluminum build and flicker-free light for late reading."
REV-104,LumaDesk Lamp,5,15-03-2026,"Solid aluminum build and flicker-free light for late reading."
REV-105,PulseWatch S2,3,16-03-2026,"Accurate heart rate sensor, but the silicone strap irritates my wrist after a run."
REV-106,,1,17-03-2026,"Package arrived torn open with the charging cable missing completely."
REV-107,KeyWave Mechanical,6,18-03-2026,"Best keyboard switches I have ever typed on!"
REV-108,ClearCam 4K,2,19-03-2026,"Autofocus hunts constantly during video calls and the lens mount arrived slightly loose."
REV-109,AeroBuds Pro,4,03/20/2026,"Good bass response and comfortable ear tips for long commutes."
REV-110,PulseWatch S2,5,21-03-2026,"Great!!"
REV-111,VoltCharge 65W,0,22-03-2026,"Dead on arrival. Zero power draw on any wall outlet."`,
  },
  {
    id: 'clean-audio',
    name: 'Clean Electronics Batch (Valid)',
    filename: 'clean_audio_reviews.csv',
    description: '8 schema-compliant product reviews with valid 1–5 ratings, unique IDs, and DD-MM-YYYY dates.',
    defaultReview:
      'Audio clarity is genuinely impressive for the price, but the microphone makes my voice sound muffled in open offices and the case hinge feels flimsy.',
    csv: `ReviewID,Product,Rating,ReviewDate,ReviewText
AUD-201,StudioWave H1,3,02-04-2026,"Audio clarity is genuinely impressive for the price, but the microphone makes my voice sound muffled in open offices and the case hinge feels flimsy."
AUD-202,StudioWave H1,1,03-04-2026,"Left earcup stopped producing sound completely on day four. Support has not answered my ticket in a week."
AUD-203,StudioWave H1,5,04-04-2026,"Comfortable over glasses and lasts nearly two full work weeks per charge."
AUD-204,StudioWave H1,2,05-04-2026,"Bluetooth drops every time I walk past my kitchen microwave. Firmware update failed twice."
AUD-205,StudioWave H1,4,06-04-2026,"Balanced neutral sound signature. Wish it included a braided cable."
AUD-206,StudioWave H1,1,07-04-2026,"Arrived used with earwax on the mesh and broken factory seal. Unacceptable."
AUD-207,StudioWave H1,3,08-04-2026,"Fine."
AUD-208,StudioWave H1,5,09-04-2026,"Zero latency over USB-C and super clean sidetone during client meetings."`,
  },
];

export interface ReviewArchetype {
  id: string;
  label: string;
  hint: string;
  text: string;
}

export const REVIEW_ARCHETYPES: ReviewArchetype[] = [
  {
    id: 'safety-critical',
    label: 'Safety complaint',
    hint: 'High / Critical negative',
    text: 'The charger gets dangerously hot after 15 minutes and already melted the USB-C tip. Complete fire hazard — I need a refund and recall check immediately.',
  },
  {
    id: 'mixed-nuanced',
    label: 'Mixed feedback',
    hint: 'Positive + defect',
    text: 'Audio clarity is genuinely impressive for the price, but the microphone makes my voice sound muffled in open offices and the case hinge feels flimsy.',
  },
  {
    id: 'ambiguous-short',
    label: 'Underspecified',
    hint: 'Tests Unknown fallback',
    text: 'Well, it certainly arrived. Not sure what else to say about it.',
  },
  {
    id: 'generic-praise',
    label: 'Generic praise',
    hint: 'Low information content',
    text: 'Awesome! Love it so much!!!',
  },
];

export const STRATEGY_SPECS = [
  {
    key: 'v1' as const,
    fieldKey: 'v1_zero_shot' as const,
    name: 'v1 Zero-Shot',
    shortName: 'v1',
    summary: 'Raw review text only. No analyst persona, no reference examples, no taxonomy guardrails.',
    promptPreview:
      'Classify this review into JSON with category, intent, sentiment, severity, action_needed, confidence (0 to 1), and reasoning.',
  },
  {
    key: 'v2' as const,
    fieldKey: 'v2_role_based' as const,
    name: 'v2 Role-Based',
    shortName: 'v2',
    summary: 'Senior e-commerce review analyst persona applying professional triage judgement.',
    promptPreview:
      'System role: Senior e-commerce review analyst with experience in customer operations, product quality triage, and marketplace risk assessment.',
  },
  {
    key: 'v3' as const,
    fieldKey: 'v3_few_shot' as const,
    name: 'v3 Few-Shot',
    shortName: 'v3',
    summary: 'Pattern-matching against three curated reference examples (Battery Life, Mixed Feedback, Positive Feedback).',
    promptPreview:
      'Ex1: "Battery dies in 3 hours. Useless." -> Negative / High / action_needed: true (0.94)\nEx2: "Sound is great, but mic is average." -> Neutral / Low / action_needed: false (0.86)\nEx3: "Perfect! Best purchase ever!!!" -> Positive / Low / action_needed: false (0.80)',
  },
  {
    key: 'v4' as const,
    fieldKey: 'v4_structured' as const,
    name: 'v4 Structured',
    shortName: 'v4',
    summary: 'Strict ReviewMind schema with "Unknown" fallback, closed enums, calibrated confidence, and explicit escalation rule.',
    promptPreview:
      'Rules: Use "Unknown" if aspect cannot be determined; sentiment in {Positive, Negative, Neutral, Mixed}; severity in {Low, Medium, High, Critical}; action_needed = true iff Negative AND (High | Critical); calibrated confidence in [0, 1].',
  },
];
