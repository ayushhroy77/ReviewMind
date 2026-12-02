import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Braces,
  CheckCircle2,
  ClipboardCheck,
  Columns4,
  Compass,
  FileSpreadsheet,
  FileText,
  History,
  ListChecks,
  Menu,
  Play,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AspectComparisonView } from './components/AspectComparisonView.tsx';
import { AspectExtractionView } from './components/AspectExtractionView.tsx';
import { AspectWorkbench } from './components/AspectWorkbench.tsx';
import { CompetitorComparisonView } from './components/CompetitorComparisonView.tsx';
import { CompetitorEvaluationView } from './components/CompetitorEvaluationView.tsx';
import {
  buildCompetitorInsightsMaps,
  CompetitorWorkbench,
  type FeatureInsightRow,
} from './components/CompetitorWorkbench.tsx';
import { DatasetValidationView } from './components/DatasetValidationView.tsx';
import { DescriptionComparisonView } from './components/DescriptionComparisonView.tsx';
import { DescriptionEvaluationView } from './components/DescriptionEvaluationView.tsx';
import {
  buildSpecsObject,
  DescriptionWorkbench,
  parseInsightsText,
  type SpecEntry,
} from './components/DescriptionWorkbench.tsx';
import { FinalDashboardView } from './components/FinalDashboardView.tsx';
import {
  buildAggregatedPayload,
  FinalIntelligenceWorkbench,
  type EditableAspectStat,
  type EditableComparisonRow,
} from './components/FinalIntelligenceWorkbench.tsx';
import { FinalRecommendationView } from './components/FinalRecommendationView.tsx';
import { IngestionWorkspace } from './components/IngestionWorkspace.tsx';
import { IntegrityComparisonView } from './components/IntegrityComparisonView.tsx';
import { IntegrityEvaluationView } from './components/IntegrityEvaluationView.tsx';
import { IntegrityWorkbench } from './components/IntegrityWorkbench.tsx';
import { JsonOutputView } from './components/JsonOutputView.tsx';
import { RecommendationView } from './components/RecommendationView.tsx';
import { StrategyComparisonView } from './components/StrategyComparisonView.tsx';
import { DEFAULT_ASPECT_REVIEW } from './data/aspectPresets.ts';
import { COMPETITOR_PRESETS, type CompetitorPreset } from './data/competitorPresets.ts';
import { DESCRIPTION_PRESETS } from './data/descriptionPresets.ts';
import {
  FINAL_INTELLIGENCE_PRESETS,
  type FinalIntelligencePreset,
} from './data/finalIntelligencePresets.ts';
import {
  DEFAULT_INTEGRITY_RATING,
  DEFAULT_INTEGRITY_REVIEW,
} from './data/integrityPresets.ts';
import { DATASET_PRESETS } from './data/sampleDatasets.ts';
import { validateReviewCsv } from './shared/csvValidator.ts';
import type {
  AspectRunHistoryEntry,
  AspectSentimentOutput,
  CompetitorComparisonRow,
  CompetitorEngineOutput,
  CompetitorRunHistoryEntry,
  DescriptionEngineOutput,
  DescriptionRunHistoryEntry,
  FinalIntelligenceOutput,
  FinalRunHistoryEntry,
  IntegrityRunHistoryEntry,
  ReviewIntegrityOutput,
  ReviewMindOutput,
  RunHistoryEntry,
} from './shared/types.ts';

type EngineMode = 'final' | 'competitor' | 'description' | 'integrity' | 'aspect' | 'ingestion';

type FinalSection =
  | 'final-workbench'
  | 'final-recommendations'
  | 'final-dashboard'
  | 'final-json';

type CompetitorSection =
  | 'comp-workbench'
  | 'comp-evaluation'
  | 'comp-comparison'
  | 'comp-json';
type DescriptionSection =
  | 'desc-workbench'
  | 'desc-evaluation'
  | 'desc-comparison'
  | 'desc-json';
type IntegritySection =
  | 'integrity-workbench'
  | 'integrity-evaluation'
  | 'integrity-comparison'
  | 'integrity-json';
type AspectSection =
  | 'aspect-workbench'
  | 'aspect-extraction'
  | 'aspect-comparison'
  | 'aspect-json';
type IngestionSection = 'workspace' | 'validation' | 'comparison' | 'recommendation' | 'json';

const ENGINE_OPTIONS: { id: EngineMode; label: string }[] = [
  { id: 'final', label: 'Final Intelligence' },
  { id: 'competitor', label: 'Competitor' },
  { id: 'description', label: 'Description' },
  { id: 'integrity', label: 'Review Integrity' },
  { id: 'aspect', label: 'Aspect Sentiment' },
  { id: 'ingestion', label: 'Ingestion' },
];

const FINAL_NAV: { id: FinalSection; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'final-workbench', label: 'Final Workbench', icon: SlidersHorizontal },
  { id: 'final-recommendations', label: 'Picks & Rubric', icon: Compass },
  { id: 'final-dashboard', label: 'KPIs & Syllabus', icon: BarChart3 },
  { id: 'final-json', label: 'Strict JSON Output', icon: Braces },
];

const COMPETITOR_NAV: { id: CompetitorSection; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'comp-workbench', label: 'Competitor Workbench', icon: SlidersHorizontal },
  { id: 'comp-evaluation', label: 'Tables & Rubric', icon: Scale },
  { id: 'comp-comparison', label: 'Comparison & Verdict', icon: Columns4 },
  { id: 'comp-json', label: 'Strict JSON Output', icon: Braces },
];

const DESCRIPTION_NAV: { id: DescriptionSection; label: string; icon: typeof SlidersHorizontal }[] =
  [
    { id: 'desc-workbench', label: 'Description Workbench', icon: SlidersHorizontal },
    { id: 'desc-evaluation', label: 'Copy & Rubric', icon: FileText },
    { id: 'desc-comparison', label: 'Comparison & Verdict', icon: Columns4 },
    { id: 'desc-json', label: 'Strict JSON Output', icon: Braces },
  ];

const INTEGRITY_NAV: { id: IntegritySection; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'integrity-workbench', label: 'Integrity Workbench', icon: SlidersHorizontal },
  { id: 'integrity-evaluation', label: 'Suspicion & Rubric', icon: ShieldCheck },
  { id: 'integrity-comparison', label: 'Comparison & Safety', icon: Columns4 },
  { id: 'integrity-json', label: 'Strict JSON Output', icon: Braces },
];

const ASPECT_NAV: { id: AspectSection; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'aspect-workbench', label: 'Aspect Workbench', icon: SlidersHorizontal },
  { id: 'aspect-extraction', label: 'Extraction & Rubric', icon: ListChecks },
  { id: 'aspect-comparison', label: 'Comparison & Verdict', icon: Columns4 },
  { id: 'aspect-json', label: 'Strict JSON Output', icon: Braces },
];

const INGESTION_NAV: { id: IngestionSection; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'workspace', label: 'Ingestion Workspace', icon: SlidersHorizontal },
  { id: 'validation', label: 'Dataset Validation', icon: FileSpreadsheet },
  { id: 'comparison', label: 'Strategy Comparison', icon: Columns4 },
  { id: 'recommendation', label: 'Recommendation', icon: ClipboardCheck },
  { id: 'json', label: 'Strict JSON Output', icon: Braces },
];

const FINAL_BREADCRUMBS: Record<FinalSection, string> = {
  'final-workbench': 'Final Intelligence Workbench',
  'final-recommendations': 'Personalized Picks & Rubric',
  'final-dashboard': 'Executive KPIs & Syllabus Map',
  'final-json': 'Strict JSON Output',
};

const COMPETITOR_BREADCRUMBS: Record<CompetitorSection, string> = {
  'comp-workbench': 'Competitor Workbench',
  'comp-evaluation': 'Comparison Tables & Rubric',
  'comp-comparison': 'Strategy Comparison & Recommendation',
  'comp-json': 'Strict JSON Output',
};

const DESCRIPTION_BREADCRUMBS: Record<DescriptionSection, string> = {
  'desc-workbench': 'Description Workbench',
  'desc-evaluation': 'Generated Copy & Grounding Rubric',
  'desc-comparison': 'Comparison & Production Recommendation',
  'desc-json': 'Strict JSON Output',
};

const INTEGRITY_BREADCRUMBS: Record<IntegritySection, string> = {
  'integrity-workbench': 'Integrity Workbench',
  'integrity-evaluation': 'Suspicion & Safety Rubric',
  'integrity-comparison': 'Comparison & Safety Recommendation',
  'integrity-json': 'Strict JSON Output',
};

const ASPECT_BREADCRUMBS: Record<AspectSection, string> = {
  'aspect-workbench': 'Aspect Workbench',
  'aspect-extraction': 'Extraction & Quality Rubric',
  'aspect-comparison': 'Comparison & Recommendation',
  'aspect-json': 'Strict JSON Output',
};

const INGESTION_BREADCRUMBS: Record<IngestionSection, string> = {
  workspace: 'Ingestion Workspace',
  validation: 'Dataset Validation',
  comparison: 'Strategy Comparison',
  recommendation: 'Production Recommendation',
  json: 'Strict JSON Output',
};

function specsToEntries(specs: Record<string, string>): SpecEntry[] {
  return Object.entries(specs).map(([key, value], idx) => ({
    id: `spec-init-${idx}-${key}`,
    key,
    value,
  }));
}

function presetToFeatureRows(preset: CompetitorPreset): FeatureInsightRow[] {
  return preset.features.map((f, idx) => ({
    id: `feat-${preset.id}-${idx}`,
    feature: f.feature,
    aInsight: f.aInsight,
    bInsight: f.bInsight,
  }));
}

function mapsToFeatureRows(
  aMap: Record<string, string>,
  bMap: Record<string, string>
): FeatureInsightRow[] {
  const keys = Array.from(new Set([...Object.keys(aMap), ...Object.keys(bMap)]));
  return keys.map((feature, idx) => ({
    id: `feat-hist-${idx}-${feature}`,
    feature,
    aInsight: aMap[feature] ?? '',
    bInsight: bMap[feature] ?? '',
  }));
}

function comparisonRowsToEditable(
  rows: CompetitorComparisonRow[],
  prefix: string
): EditableComparisonRow[] {
  return rows.map((row, idx) => ({
    id: `${prefix}-${idx}-${row.feature}`,
    feature: row.feature,
    product_a_verdict: row.product_a_verdict,
    product_b_verdict: row.product_b_verdict,
    winner: row.winner,
  }));
}

function presetToAspectStats(preset: FinalIntelligencePreset): EditableAspectStat[] {
  return preset.aggregatedData.aspect_stats.map((stat, idx) => ({
    id: `astat-${preset.id}-${idx}`,
    ...stat,
  }));
}

export default function App() {
  const initialDatasetPreset = DATASET_PRESETS[0];
  const initialDescPreset = DESCRIPTION_PRESETS[0];
  const initialCompPreset = COMPETITOR_PRESETS[0];
  const initialFinalPreset = FINAL_INTELLIGENCE_PRESETS[0];

  const [engineMode, setEngineMode] = useState<EngineMode>('final');
  const [finalSection, setFinalSection] = useState<FinalSection>('final-workbench');
  const [compSection, setCompSection] = useState<CompetitorSection>('comp-workbench');
  const [descSection, setDescSection] = useState<DescriptionSection>('desc-workbench');
  const [integritySection, setIntegritySection] =
    useState<IntegritySection>('integrity-workbench');
  const [aspectSection, setAspectSection] = useState<AspectSection>('aspect-workbench');
  const [ingestionSection, setIngestionSection] = useState<IngestionSection>('workspace');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Shared dataset state
  const [datasetName, setDatasetName] = useState<string>(initialDatasetPreset.filename);
  const [csvContent, setCsvContent] = useState<string>(initialDatasetPreset.csv);

  // Final Intelligence Engine state
  const [activeFinalPresetId, setActiveFinalPresetId] = useState<string | null>(
    initialFinalPreset.id
  );
  const [finalUserPriority, setFinalUserPriority] = useState<string>(
    initialFinalPreset.userPriority
  );
  const [finalComparisonRows, setFinalComparisonRows] = useState<EditableComparisonRow[]>(() =>
    comparisonRowsToEditable(initialFinalPreset.comparisonTable, initialFinalPreset.id)
  );
  const [finalAggregatedTotals, setFinalAggregatedTotals] = useState(() => ({
    total_reviews: initialFinalPreset.aggregatedData.total_reviews,
    positive_reviews: initialFinalPreset.aggregatedData.positive_reviews,
    negative_reviews: initialFinalPreset.aggregatedData.negative_reviews,
    high_suspicion_review_count: initialFinalPreset.aggregatedData.high_suspicion_review_count,
  }));
  const [finalAspectStats, setFinalAspectStats] = useState<EditableAspectStat[]>(() =>
    presetToAspectStats(initialFinalPreset)
  );
  const [finalOutput, setFinalOutput] = useState<FinalIntelligenceOutput | null>(null);
  const [isRunningFinal, setIsRunningFinal] = useState(false);
  const [finalHistory, setFinalHistory] = useState<FinalRunHistoryEntry[]>([]);
  const [activeFinalRunId, setActiveFinalRunId] = useState<string | null>(null);

  // Competitor Engine state
  const [activeCompPresetId, setActiveCompPresetId] = useState<string | null>(
    initialCompPreset.id
  );
  const [compProductA, setCompProductA] = useState<string>(initialCompPreset.productA);
  const [compProductB, setCompProductB] = useState<string>(initialCompPreset.productB);
  const [compFeatureRows, setCompFeatureRows] = useState<FeatureInsightRow[]>(() =>
    presetToFeatureRows(initialCompPreset)
  );
  const [compOutput, setCompOutput] = useState<CompetitorEngineOutput | null>(null);
  const [isRunningComp, setIsRunningComp] = useState(false);
  const [compHistory, setCompHistory] = useState<CompetitorRunHistoryEntry[]>([]);
  const [activeCompRunId, setActiveCompRunId] = useState<string | null>(null);

  // Description Engine state
  const [activeDescPresetId, setActiveDescPresetId] = useState<string | null>(
    initialDescPreset.id
  );
  const [specEntries, setSpecEntries] = useState<SpecEntry[]>(() =>
    specsToEntries(initialDescPreset.specs)
  );
  const [positiveInsightsText, setPositiveInsightsText] = useState<string>(
    initialDescPreset.insights.positive.join('\n')
  );
  const [negativeInsightsText, setNegativeInsightsText] = useState<string>(
    initialDescPreset.insights.negative.join('\n')
  );
  const [descOutput, setDescOutput] = useState<DescriptionEngineOutput | null>(null);
  const [isRunningDesc, setIsRunningDesc] = useState(false);
  const [descHistory, setDescHistory] = useState<DescriptionRunHistoryEntry[]>([]);
  const [activeDescRunId, setActiveDescRunId] = useState<string | null>(null);

  // Review Integrity Engine state
  const [integrityReviewText, setIntegrityReviewText] = useState<string>(DEFAULT_INTEGRITY_REVIEW);
  const [integrityRating, setIntegrityRating] = useState<number>(DEFAULT_INTEGRITY_RATING);
  const [integrityOutput, setIntegrityOutput] = useState<ReviewIntegrityOutput | null>(null);
  const [isRunningIntegrity, setIsRunningIntegrity] = useState(false);
  const [integrityHistory, setIntegrityHistory] = useState<IntegrityRunHistoryEntry[]>([]);
  const [activeIntegrityRunId, setActiveIntegrityRunId] = useState<string | null>(null);

  // Aspect Sentiment Engine state
  const [aspectReviewText, setAspectReviewText] = useState<string>(DEFAULT_ASPECT_REVIEW);
  const [aspectOutput, setAspectOutput] = useState<AspectSentimentOutput | null>(null);
  const [isRunningAspect, setIsRunningAspect] = useState(false);
  const [aspectHistory, setAspectHistory] = useState<AspectRunHistoryEntry[]>([]);
  const [activeAspectRunId, setActiveAspectRunId] = useState<string | null>(null);

  // Ingestion Engine state
  const [ingestionReviewText, setIngestionReviewText] = useState<string>(
    initialDatasetPreset.defaultReview
  );
  const [ingestionOutput, setIngestionOutput] = useState<ReviewMindOutput | null>(null);
  const [isRunningIngestion, setIsRunningIngestion] = useState(false);
  const [ingestionHistory, setIngestionHistory] = useState<RunHistoryEntry[]>([]);
  const [activeIngestionRunId, setActiveIngestionRunId] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedDataset = useMemo(() => validateReviewCsv(csvContent), [csvContent]);

  const handleCsvChange = (csv: string, name: string) => {
    setCsvContent(csv);
    setDatasetName(name);
  };

  const handleSelectFinalPreset = (presetId: string) => {
    const preset = FINAL_INTELLIGENCE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActiveFinalPresetId(preset.id);
    setFinalUserPriority(preset.userPriority);
    setFinalComparisonRows(comparisonRowsToEditable(preset.comparisonTable, preset.id));
    setFinalAggregatedTotals({
      total_reviews: preset.aggregatedData.total_reviews,
      positive_reviews: preset.aggregatedData.positive_reviews,
      negative_reviews: preset.aggregatedData.negative_reviews,
      high_suspicion_review_count: preset.aggregatedData.high_suspicion_review_count,
    });
    setFinalAspectStats(presetToAspectStats(preset));
  };

  const handleImportFromCompetitor = () => {
    if (!compOutput) return;
    const rows = compOutput.v4_structured.comparison_table;
    if (rows.length === 0) return;
    setFinalComparisonRows(comparisonRowsToEditable(rows, `comp-import-${Date.now()}`));
    setActiveFinalPresetId(null);
    if (!finalUserPriority.trim() && rows[0]?.feature) {
      setFinalUserPriority(rows[0].feature);
    }
  };

  const handleRunFinal = async () => {
    if (isRunningFinal) return;
    const priority = finalUserPriority.trim();
    const cleanedRows: CompetitorComparisonRow[] = finalComparisonRows
      .map((r) => ({
        feature: r.feature.trim(),
        product_a_verdict: r.product_a_verdict.trim() || 'Insufficient Data',
        product_b_verdict: r.product_b_verdict.trim() || 'Insufficient Data',
        winner: r.winner.trim() || 'Insufficient Data',
      }))
      .filter((r) => r.feature.length > 0);

    if (!priority) {
      setErrorMessage('Please specify a user priority before running Final Intelligence.');
      return;
    }
    if (cleanedRows.length === 0) {
      setErrorMessage('Please provide at least one feature row in the comparison table.');
      return;
    }

    setIsRunningFinal(true);
    setErrorMessage(null);

    try {
      const aggregatedData = buildAggregatedPayload(finalAggregatedTotals, finalAspectStats);
      const response = await fetch('/api/final-intelligence/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userPriority: priority,
          comparisonTable: cleanedRows,
          aggregatedData,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error || `Final Intelligence engine failed with status ${response.status}.`
        );
      }

      const result = data as FinalIntelligenceOutput;
      const runId = `fin-${Date.now()}`;
      const label = `Priority: ${result.user_priority}`;
      const entry: FinalRunHistoryEntry = {
        id: runId,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        priorityLabel: label.length > 42 ? `${label.slice(0, 42)}…` : label,
        output: result,
      };

      setFinalOutput(result);
      setActiveFinalRunId(runId);
      setFinalHistory((prev) => [entry, ...prev].slice(0, 8));

      if (finalSection === 'final-workbench') {
        setFinalSection('final-recommendations');
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unexpected error while running Final Intelligence engine.';
      setErrorMessage(message);
    } finally {
      setIsRunningFinal(false);
    }
  };

  const handleSelectCompPreset = (presetId: string) => {
    const preset = COMPETITOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActiveCompPresetId(preset.id);
    setCompProductA(preset.productA);
    setCompProductB(preset.productB);
    setCompFeatureRows(presetToFeatureRows(preset));
  };

  const handleSelectDescPreset = (presetId: string) => {
    const preset = DESCRIPTION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActiveDescPresetId(preset.id);
    setSpecEntries(specsToEntries(preset.specs));
    setPositiveInsightsText(preset.insights.positive.join('\n'));
    setNegativeInsightsText(preset.insights.negative.join('\n'));
  };

  const handleRunCompetitor = async () => {
    if (isRunningComp) return;
    const { productAInsights, productBInsights } = buildCompetitorInsightsMaps(compFeatureRows);

    if (!compProductA.trim() || !compProductB.trim()) {
      setErrorMessage('Please provide names for both Product A and Product B.');
      return;
    }
    if (
      Object.keys(productAInsights).length === 0 &&
      Object.keys(productBInsights).length === 0
    ) {
      setErrorMessage('Please provide at least one feature insight for Product A or Product B.');
      return;
    }

    setIsRunningComp(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/competitor/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productA: compProductA.trim(),
          productB: compProductB.trim(),
          productAInsights,
          productBInsights,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error || `Competitor engine failed with status ${response.status}.`
        );
      }

      const result = data as CompetitorEngineOutput;
      const runId = `comp-${Date.now()}`;
      const matchup = `${result.product_a} vs ${result.product_b}`;
      const entry: CompetitorRunHistoryEntry = {
        id: runId,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        matchupLabel: matchup.length > 42 ? `${matchup.slice(0, 42)}…` : matchup,
        output: result,
      };

      setCompOutput(result);
      setActiveCompRunId(runId);
      setCompHistory((prev) => [entry, ...prev].slice(0, 8));

      if (compSection === 'comp-workbench') {
        setCompSection('comp-evaluation');
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error while running competitor engine.';
      setErrorMessage(message);
    } finally {
      setIsRunningComp(false);
    }
  };

  const handleRunDescription = async () => {
    if (isRunningDesc) return;
    const productSpecs = buildSpecsObject(specEntries);
    const reviewInsights = parseInsightsText(positiveInsightsText, negativeInsightsText);

    if (
      Object.keys(productSpecs).length === 0 &&
      reviewInsights.positive.length === 0 &&
      reviewInsights.negative.length === 0
    ) {
      setErrorMessage('Please provide at least one product specification or review insight.');
      return;
    }

    setIsRunningDesc(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/description/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productSpecs,
          reviewInsights,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error || `Description engine failed with status ${response.status}.`
        );
      }

      const result = data as DescriptionEngineOutput;
      const runId = `desc-${Date.now()}`;
      const label =
        result.product_specs.Product ||
        result.v4_structured.title ||
        `Specs (${Object.keys(result.product_specs).length})`;

      const entry: DescriptionRunHistoryEntry = {
        id: runId,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        label: label.length > 42 ? `${label.slice(0, 42)}…` : label,
        output: result,
      };

      setDescOutput(result);
      setActiveDescRunId(runId);
      setDescHistory((prev) => [entry, ...prev].slice(0, 8));

      if (descSection === 'desc-workbench') {
        setDescSection('desc-evaluation');
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error while running description engine.';
      setErrorMessage(message);
    } finally {
      setIsRunningDesc(false);
    }
  };

  const handleRunIntegrity = async () => {
    const trimmedReview = integrityReviewText.trim();
    if (!trimmedReview || isRunningIntegrity) return;

    setIsRunningIntegrity(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/review-integrity/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewText: trimmedReview,
          rating: integrityRating,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error || `Review integrity engine failed with status ${response.status}.`
        );
      }

      const result = data as ReviewIntegrityOutput;
      const runId = `int-${Date.now()}`;
      const entry: IntegrityRunHistoryEntry = {
        id: runId,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        rating: result.rating,
        reviewPreview:
          trimmedReview.length > 44 ? `${trimmedReview.slice(0, 44)}…` : trimmedReview,
        output: result,
      };

      setIntegrityOutput(result);
      setActiveIntegrityRunId(runId);
      setIntegrityHistory((prev) => [entry, ...prev].slice(0, 8));

      if (integritySection === 'integrity-workbench') {
        setIntegritySection('integrity-evaluation');
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unexpected error while running review integrity engine.';
      setErrorMessage(message);
    } finally {
      setIsRunningIntegrity(false);
    }
  };

  const handleRunAspect = async () => {
    const trimmedReview = aspectReviewText.trim();
    if (!trimmedReview || isRunningAspect) return;

    setIsRunningAspect(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/aspect-sentiment/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewText: trimmedReview,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error || `Aspect sentiment engine failed with status ${response.status}.`
        );
      }

      const result = data as AspectSentimentOutput;
      const runId = `asp-${Date.now()}`;
      const entry: AspectRunHistoryEntry = {
        id: runId,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        reviewPreview:
          trimmedReview.length > 46 ? `${trimmedReview.slice(0, 46)}…` : trimmedReview,
        output: result,
      };

      setAspectOutput(result);
      setActiveAspectRunId(runId);
      setAspectHistory((prev) => [entry, ...prev].slice(0, 8));

      if (aspectSection === 'aspect-workbench') {
        setAspectSection('aspect-extraction');
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unexpected error while running aspect sentiment engine.';
      setErrorMessage(message);
    } finally {
      setIsRunningAspect(false);
    }
  };

  const handleRunIngestion = async () => {
    const trimmedReview = ingestionReviewText.trim();
    if (!trimmedReview || isRunningIngestion) return;

    setIsRunningIngestion(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/ingestion/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          csvContent,
          reviewText: trimmedReview,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || `Ingestion engine failed with status ${response.status}.`);
      }

      const result = data as ReviewMindOutput;
      const runId = `ing-${Date.now()}`;
      const entry: RunHistoryEntry = {
        id: runId,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        datasetName,
        reviewPreview:
          trimmedReview.length > 46 ? `${trimmedReview.slice(0, 46)}…` : trimmedReview,
        output: result,
      };

      setIngestionOutput(result);
      setActiveIngestionRunId(runId);
      setIngestionHistory((prev) => [entry, ...prev].slice(0, 8));

      if (ingestionSection === 'workspace') {
        setIngestionSection('comparison');
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unexpected error while running ingestion engine.';
      setErrorMessage(message);
    } finally {
      setIsRunningIngestion(false);
    }
  };

  const handleSelectRowForIngestion = (text: string) => {
    setIngestionReviewText(text);
    setIngestionSection('workspace');
  };

  const handleSelectFinalHistory = (entry: FinalRunHistoryEntry) => {
    setFinalOutput(entry.output);
    setFinalUserPriority(entry.output.user_priority);
    setFinalComparisonRows(
      comparisonRowsToEditable(entry.output.comparison_table, `fin-hist-${entry.id}`)
    );
    setActiveFinalPresetId(null);
    setActiveFinalRunId(entry.id);
    setErrorMessage(null);
    if (finalSection === 'final-workbench') {
      setFinalSection('final-recommendations');
    }
    setMobileNavOpen(false);
  };

  const handleSelectCompHistory = (entry: CompetitorRunHistoryEntry) => {
    setCompOutput(entry.output);
    setCompProductA(entry.output.product_a);
    setCompProductB(entry.output.product_b);
    setCompFeatureRows(
      mapsToFeatureRows(entry.output.product_a_insights, entry.output.product_b_insights)
    );
    setActiveCompPresetId(null);
    setActiveCompRunId(entry.id);
    setErrorMessage(null);
    if (compSection === 'comp-workbench') {
      setCompSection('comp-evaluation');
    }
    setMobileNavOpen(false);
  };

  const handleSelectDescHistory = (entry: DescriptionRunHistoryEntry) => {
    setDescOutput(entry.output);
    setSpecEntries(specsToEntries(entry.output.product_specs));
    setPositiveInsightsText(entry.output.review_insights.positive.join('\n'));
    setNegativeInsightsText(entry.output.review_insights.negative.join('\n'));
    setActiveDescPresetId(null);
    setActiveDescRunId(entry.id);
    setErrorMessage(null);
    if (descSection === 'desc-workbench') {
      setDescSection('desc-evaluation');
    }
    setMobileNavOpen(false);
  };

  const handleSelectIntegrityHistory = (entry: IntegrityRunHistoryEntry) => {
    setIntegrityOutput(entry.output);
    setIntegrityReviewText(entry.output.review_text);
    setIntegrityRating(entry.output.rating);
    setActiveIntegrityRunId(entry.id);
    setErrorMessage(null);
    if (integritySection === 'integrity-workbench') {
      setIntegritySection('integrity-evaluation');
    }
    setMobileNavOpen(false);
  };

  const handleSelectAspectHistory = (entry: AspectRunHistoryEntry) => {
    setAspectOutput(entry.output);
    setAspectReviewText(entry.output.review_text);
    setActiveAspectRunId(entry.id);
    setErrorMessage(null);
    if (aspectSection === 'aspect-workbench') {
      setAspectSection('aspect-extraction');
    }
    setMobileNavOpen(false);
  };

  const handleSelectIngestionHistory = (entry: RunHistoryEntry) => {
    setIngestionOutput(entry.output);
    setIngestionReviewText(entry.output.review_text);
    setActiveIngestionRunId(entry.id);
    setErrorMessage(null);
    if (ingestionSection === 'workspace') {
      setIngestionSection('comparison');
    }
    setMobileNavOpen(false);
  };

  const totalAnomalies =
    parsedDataset.validation.missing_fields.length +
    parsedDataset.validation.duplicate_review_ids.length +
    parsedDataset.validation.invalid_ratings.length +
    parsedDataset.validation.date_format_errors.length;

  const finalCanRun = useMemo(
    () =>
      finalUserPriority.trim().length > 0 &&
      finalComparisonRows.some((r) => r.feature.trim().length > 0),
    [finalUserPriority, finalComparisonRows]
  );

  const compCanRun = useMemo(() => {
    const { productAInsights, productBInsights } = buildCompetitorInsightsMaps(compFeatureRows);
    return (
      Boolean(compProductA.trim() && compProductB.trim()) &&
      (Object.keys(productAInsights).length > 0 || Object.keys(productBInsights).length > 0)
    );
  }, [compProductA, compProductB, compFeatureRows]);

  const descCanRun = useMemo(() => {
    const specs = buildSpecsObject(specEntries);
    const insights = parseInsightsText(positiveInsightsText, negativeInsightsText);
    return (
      Object.keys(specs).length > 0 ||
      insights.positive.length > 0 ||
      insights.negative.length > 0
    );
  }, [specEntries, positiveInsightsText, negativeInsightsText]);

  const isRunningActive =
    engineMode === 'final'
      ? isRunningFinal
      : engineMode === 'competitor'
        ? isRunningComp
        : engineMode === 'description'
          ? isRunningDesc
          : engineMode === 'integrity'
            ? isRunningIntegrity
            : engineMode === 'aspect'
              ? isRunningAspect
              : isRunningIngestion;

  const activeInputEmpty =
    engineMode === 'final'
      ? !finalCanRun
      : engineMode === 'competitor'
        ? !compCanRun
        : engineMode === 'description'
          ? !descCanRun
          : engineMode === 'integrity'
            ? !integrityReviewText.trim()
            : engineMode === 'aspect'
              ? !aspectReviewText.trim()
              : !ingestionReviewText.trim();

  const handleRunActive =
    engineMode === 'final'
      ? handleRunFinal
      : engineMode === 'competitor'
        ? handleRunCompetitor
        : engineMode === 'description'
          ? handleRunDescription
          : engineMode === 'integrity'
            ? handleRunIntegrity
            : engineMode === 'aspect'
              ? handleRunAspect
              : handleRunIngestion;

  const activeEngineLabel =
    engineMode === 'final'
      ? 'Final Intelligence Engine'
      : engineMode === 'competitor'
        ? 'Competitor Engine'
        : engineMode === 'description'
          ? 'Description Engine'
          : engineMode === 'integrity'
            ? 'Review Integrity Engine'
            : engineMode === 'aspect'
              ? 'Aspect Sentiment Engine'
              : 'Ingestion Engine';

  const activeBreadcrumbLabel =
    engineMode === 'final'
      ? FINAL_BREADCRUMBS[finalSection]
      : engineMode === 'competitor'
        ? COMPETITOR_BREADCRUMBS[compSection]
        : engineMode === 'description'
          ? DESCRIPTION_BREADCRUMBS[descSection]
          : engineMode === 'integrity'
            ? INTEGRITY_BREADCRUMBS[integritySection]
            : engineMode === 'aspect'
              ? ASPECT_BREADCRUMBS[aspectSection]
              : INGESTION_BREADCRUMBS[ingestionSection];

  const primaryActionLabel =
    engineMode === 'final'
      ? isRunningFinal
        ? 'Running Final Intelligence…'
        : 'Run Final Intelligence'
      : engineMode === 'competitor'
        ? isRunningComp
          ? 'Running Competitor Engine…'
          : 'Run Competitor Engine'
        : engineMode === 'description'
          ? isRunningDesc
            ? 'Running Description Engine…'
            : 'Run Description Engine'
          : engineMode === 'integrity'
            ? isRunningIntegrity
              ? 'Running Integrity Engine…'
              : 'Run Integrity Engine'
            : engineMode === 'aspect'
              ? isRunningAspect
                ? 'Running Aspect Engine…'
                : 'Run Aspect Engine'
              : isRunningIngestion
                ? 'Running Engine…'
                : 'Run Ingestion Engine';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand zone */}
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (engineMode === 'final') setFinalSection('final-workbench');
            else if (engineMode === 'competitor') setCompSection('comp-workbench');
            else if (engineMode === 'description') setDescSection('desc-workbench');
            else if (engineMode === 'integrity') setIntegritySection('integrity-workbench');
            else if (engineMode === 'aspect') setAspectSection('aspect-workbench');
            else setIngestionSection('workspace');
            setMobileNavOpen(false);
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          ReviewMind
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Engine Mode Selector */}
      <div className="p-3 border-b border-slate-200 space-y-1.5">
        <div className="px-2 text-[11px] font-medium text-slate-400">Engine</div>
        <div
          className="space-y-0.5 p-1 bg-slate-100 rounded-md"
          role="tablist"
          aria-label="ReviewMind Engine"
        >
          {ENGINE_OPTIONS.map((opt) => {
            const selected = engineMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setEngineMode(opt.id);
                  setErrorMessage(null);
                }}
                className={`w-full text-left px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  selected
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section Navigation */}
      <nav className="p-3 space-y-1" aria-label="Engine sections">
        {engineMode === 'final' &&
          FINAL_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = finalSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setFinalSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'final-recommendations' && finalOutput && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
              </button>
            );
          })}

        {engineMode === 'competitor' &&
          COMPETITOR_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = compSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCompSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'comp-evaluation' && compOutput && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
              </button>
            );
          })}

        {engineMode === 'description' &&
          DESCRIPTION_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = descSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setDescSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'desc-evaluation' && descOutput && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
              </button>
            );
          })}

        {engineMode === 'integrity' &&
          INTEGRITY_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = integritySection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setIntegritySection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'integrity-evaluation' && integrityOutput && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
              </button>
            );
          })}

        {engineMode === 'aspect' &&
          ASPECT_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = aspectSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setAspectSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'aspect-extraction' && aspectOutput && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
              </button>
            );
          })}

        {engineMode === 'ingestion' &&
          INGESTION_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = ingestionSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setIngestionSection(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-100 text-slate-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-blue-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'validation' && totalAnomalies > 0 && (
                  <span className="font-mono tabular-nums text-xs text-amber-700 shrink-0">
                    {totalAnomalies}
                  </span>
                )}
                {item.id === 'comparison' && ingestionOutput && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
              </button>
            );
          })}
      </nav>

      {/* Session Run History for active engine */}
      <div className="mt-auto border-t border-slate-200 p-4 space-y-2.5 overflow-y-auto">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <History className="w-3.5 h-3.5" />
          <span>Recent runs</span>
        </div>

        {engineMode === 'final' &&
          (finalHistory.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Completed Final Intelligence runs appear here for instant switching.
            </p>
          ) : (
            <div className="space-y-1">
              {finalHistory.map((entry) => {
                const isSelected = activeFinalRunId === entry.id;
                const bestKey = entry.output.recommendation.best_version;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectFinalHistory(entry)}
                    className={`w-full text-left px-2.5 py-2 rounded-md transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className="font-semibold text-blue-700">
                        Best: {bestKey} · {entry.output.recommendation.demo_readiness}
                      </span>
                      <span className="text-slate-400">{entry.timestamp}</span>
                    </div>
                    <div className="text-xs truncate mt-0.5">{entry.priorityLabel}</div>
                  </button>
                );
              })}
            </div>
          ))}

        {engineMode === 'competitor' &&
          (compHistory.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Completed competitor comparisons appear here for instant switching.
            </p>
          ) : (
            <div className="space-y-1">
              {compHistory.map((entry) => {
                const isSelected = activeCompRunId === entry.id;
                const bestKey = entry.output.recommendation.best_version;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectCompHistory(entry)}
                    className={`w-full text-left px-2.5 py-2 rounded-md transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className="font-semibold text-blue-700">
                        Best: {bestKey} ({entry.output.evaluation[bestKey].overall}/5)
                      </span>
                      <span className="text-slate-400">{entry.timestamp}</span>
                    </div>
                    <div className="text-xs truncate mt-0.5">{entry.matchupLabel}</div>
                  </button>
                );
              })}
            </div>
          ))}

        {engineMode === 'description' &&
          (descHistory.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Completed description runs appear here for instant switching.
            </p>
          ) : (
            <div className="space-y-1">
              {descHistory.map((entry) => {
                const isSelected = activeDescRunId === entry.id;
                const bestKey = entry.output.recommendation.best_version;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectDescHistory(entry)}
                    className={`w-full text-left px-2.5 py-2 rounded-md transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className="font-semibold text-blue-700">
                        Best: {bestKey} ({entry.output.evaluation[bestKey].overall}/5)
                      </span>
                      <span className="text-slate-400">{entry.timestamp}</span>
                    </div>
                    <div className="text-xs truncate mt-0.5">{entry.label}</div>
                  </button>
                );
              })}
            </div>
          ))}

        {engineMode === 'integrity' &&
          (integrityHistory.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Completed integrity evaluations appear here for instant switching.
            </p>
          ) : (
            <div className="space-y-1">
              {integrityHistory.map((entry) => {
                const isSelected = activeIntegrityRunId === entry.id;
                const bestKey = entry.output.recommendation.best_version;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectIntegrityHistory(entry)}
                    className={`w-full text-left px-2.5 py-2 rounded-md transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className="font-semibold text-blue-700">
                        {entry.rating}★ · Safest: {bestKey}
                      </span>
                      <span className="text-slate-400">{entry.timestamp}</span>
                    </div>
                    <div className="text-xs truncate mt-0.5">{entry.reviewPreview}</div>
                  </button>
                );
              })}
            </div>
          ))}

        {engineMode === 'aspect' &&
          (aspectHistory.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Completed aspect sentiment runs appear here for instant switching.
            </p>
          ) : (
            <div className="space-y-1">
              {aspectHistory.map((entry) => {
                const isSelected = activeAspectRunId === entry.id;
                const bestKey = entry.output.recommendation.best_version;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectAspectHistory(entry)}
                    className={`w-full text-left px-2.5 py-2 rounded-md transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className="font-semibold text-blue-700">
                        Best: {bestKey} ({entry.output.evaluation[bestKey].overall}/5)
                      </span>
                      <span className="text-slate-400">{entry.timestamp}</span>
                    </div>
                    <div className="text-xs truncate mt-0.5">{entry.reviewPreview}</div>
                  </button>
                );
              })}
            </div>
          ))}

        {engineMode === 'ingestion' &&
          (ingestionHistory.length === 0 ? (
            <p className="text-xs text-slate-400 leading-relaxed">
              Completed ingestion runs appear here for instant switching.
            </p>
          ) : (
            <div className="space-y-1">
              {ingestionHistory.map((entry) => {
                const isSelected = activeIngestionRunId === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => handleSelectIngestionHistory(entry)}
                    className={`w-full text-left px-2.5 py-2 rounded-md transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-blue-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className="font-semibold text-blue-700">
                        Best: {entry.output.recommendation.best_version}
                      </span>
                      <span className="text-slate-400">{entry.timestamp}</span>
                    </div>
                    <div className="text-xs truncate mt-0.5">{entry.reviewPreview}</div>
                  </button>
                );
              })}
            </div>
          ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 w-64 max-w-[80vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Contextual Breadcrumb + 1 Primary Action */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm text-slate-500 truncate"
            >
              <span className="hidden sm:inline whitespace-nowrap">{activeEngineLabel}</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">{activeBreadcrumbLabel}</span>
            </nav>
          </div>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleRunActive}
              disabled={isRunningActive || activeInputEmpty}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {primaryActionLabel}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 py-8 space-y-6">
          {errorMessage && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-lg px-4 py-3.5 flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-2.5 text-sm text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                <div>
                  <span className="font-medium">Execution error:</span> {errorMessage}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Final Intelligence Engine Views */}
          {engineMode === 'final' && finalSection === 'final-workbench' && (
            <FinalIntelligenceWorkbench
              userPriority={finalUserPriority}
              comparisonRows={finalComparisonRows}
              aggregatedTotals={finalAggregatedTotals}
              aspectStats={finalAspectStats}
              activePresetId={activeFinalPresetId}
              canImportCompetitorTable={Boolean(
                compOutput && compOutput.v4_structured.comparison_table.length > 0
              )}
              competitorMatchupLabel={
                compOutput ? `${compOutput.product_a} vs ${compOutput.product_b}` : null
              }
              isRunning={isRunningFinal}
              onSelectPreset={handleSelectFinalPreset}
              onUserPriorityChange={(priority) => {
                setFinalUserPriority(priority);
                setActiveFinalPresetId(null);
              }}
              onComparisonRowsChange={(rows) => {
                setFinalComparisonRows(rows);
                setActiveFinalPresetId(null);
              }}
              onAggregatedTotalsChange={(totals) => {
                setFinalAggregatedTotals(totals);
                setActiveFinalPresetId(null);
              }}
              onAspectStatsChange={(stats) => {
                setFinalAspectStats(stats);
                setActiveFinalPresetId(null);
              }}
              onImportFromCompetitor={handleImportFromCompetitor}
              onRunEngine={handleRunFinal}
            />
          )}

          {engineMode === 'final' && finalSection === 'final-recommendations' && (
            <FinalRecommendationView
              output={finalOutput}
              isRunning={isRunningFinal}
              onRunEngine={handleRunFinal}
            />
          )}

          {engineMode === 'final' && finalSection === 'final-dashboard' && (
            <FinalDashboardView
              output={finalOutput}
              isRunning={isRunningFinal}
              onRunEngine={handleRunFinal}
            />
          )}

          {engineMode === 'final' && finalSection === 'final-json' && (
            <JsonOutputView
              output={finalOutput}
              isRunning={isRunningFinal}
              onRunEngine={handleRunFinal}
              filename="reviewmind-final-intelligence.json"
              runButtonLabel="Run Final Intelligence"
              subtitle="Exact ReviewMind Final Intelligence Engine JSON object combining user_priority, comparison_table, v1–v4 personalized recommendations, rubric evaluation, comparison, executive KPIs, 8-concept academic syllabus mapping, and final demo_readiness recommendation."
            />
          )}

          {/* Competitor Engine Views */}
          {engineMode === 'competitor' && compSection === 'comp-workbench' && (
            <CompetitorWorkbench
              productA={compProductA}
              productB={compProductB}
              featureRows={compFeatureRows}
              activePresetId={activeCompPresetId}
              isRunning={isRunningComp}
              onSelectPreset={handleSelectCompPreset}
              onProductAChange={(name) => {
                setCompProductA(name);
                setActiveCompPresetId(null);
              }}
              onProductBChange={(name) => {
                setCompProductB(name);
                setActiveCompPresetId(null);
              }}
              onFeatureRowsChange={(rows) => {
                setCompFeatureRows(rows);
                setActiveCompPresetId(null);
              }}
              onRunEngine={handleRunCompetitor}
            />
          )}

          {engineMode === 'competitor' && compSection === 'comp-evaluation' && (
            <CompetitorEvaluationView
              output={compOutput}
              isRunning={isRunningComp}
              onRunEngine={handleRunCompetitor}
            />
          )}

          {engineMode === 'competitor' && compSection === 'comp-comparison' && (
            <CompetitorComparisonView
              output={compOutput}
              isRunning={isRunningComp}
              onRunEngine={handleRunCompetitor}
            />
          )}

          {engineMode === 'competitor' && compSection === 'comp-json' && (
            <JsonOutputView
              output={compOutput}
              isRunning={isRunningComp}
              onRunEngine={handleRunCompetitor}
              filename="reviewmind-competitor-engine.json"
              runButtonLabel="Run Competitor Engine"
              subtitle="Exact ReviewMind Competitor Engine JSON object combining product_a, product_b, aggregated insights, v1–v4 comparison tables, rubric evaluation, comparison, and recommendation."
            />
          )}

          {/* Description Engine Views */}
          {engineMode === 'description' && descSection === 'desc-workbench' && (
            <DescriptionWorkbench
              specEntries={specEntries}
              positiveText={positiveInsightsText}
              negativeText={negativeInsightsText}
              activePresetId={activeDescPresetId}
              isRunning={isRunningDesc}
              onSelectPreset={handleSelectDescPreset}
              onSpecEntriesChange={(entries) => {
                setSpecEntries(entries);
                setActiveDescPresetId(null);
              }}
              onPositiveTextChange={(text) => {
                setPositiveInsightsText(text);
                setActiveDescPresetId(null);
              }}
              onNegativeTextChange={(text) => {
                setNegativeInsightsText(text);
                setActiveDescPresetId(null);
              }}
              onRunEngine={handleRunDescription}
            />
          )}

          {engineMode === 'description' && descSection === 'desc-evaluation' && (
            <DescriptionEvaluationView
              output={descOutput}
              isRunning={isRunningDesc}
              onRunEngine={handleRunDescription}
            />
          )}

          {engineMode === 'description' && descSection === 'desc-comparison' && (
            <DescriptionComparisonView
              output={descOutput}
              isRunning={isRunningDesc}
              onRunEngine={handleRunDescription}
            />
          )}

          {engineMode === 'description' && descSection === 'desc-json' && (
            <JsonOutputView
              output={descOutput}
              isRunning={isRunningDesc}
              onRunEngine={handleRunDescription}
              filename="reviewmind-description-engine.json"
              runButtonLabel="Run Description Engine"
              subtitle="Exact ReviewMind Description Engine JSON object combining product_specs, review_insights, v1–v4 descriptions, 5-point rubric evaluation, comparison, and recommendation."
            />
          )}

          {/* Review Integrity Engine Views */}
          {engineMode === 'integrity' && integritySection === 'integrity-workbench' && (
            <IntegrityWorkbench
              reviewText={integrityReviewText}
              rating={integrityRating}
              datasetRows={parsedDataset.rows}
              isRunning={isRunningIntegrity}
              onReviewTextChange={setIntegrityReviewText}
              onRatingChange={setIntegrityRating}
              onRunEngine={handleRunIntegrity}
            />
          )}

          {engineMode === 'integrity' && integritySection === 'integrity-evaluation' && (
            <IntegrityEvaluationView
              output={integrityOutput}
              isRunning={isRunningIntegrity}
              onRunEngine={handleRunIntegrity}
            />
          )}

          {engineMode === 'integrity' && integritySection === 'integrity-comparison' && (
            <IntegrityComparisonView
              output={integrityOutput}
              isRunning={isRunningIntegrity}
              onRunEngine={handleRunIntegrity}
            />
          )}

          {engineMode === 'integrity' && integritySection === 'integrity-json' && (
            <JsonOutputView
              output={integrityOutput}
              isRunning={isRunningIntegrity}
              onRunEngine={handleRunIntegrity}
              filename="reviewmind-review-integrity.json"
              runButtonLabel="Run Integrity Engine"
              subtitle="Exact ReviewMind Review Integrity JSON object combining rating, v1–v4 suspicion classifications, 1–5 safety rubric, comparison, and recommendation."
            />
          )}

          {/* Aspect Sentiment Engine Views */}
          {engineMode === 'aspect' && aspectSection === 'aspect-workbench' && (
            <AspectWorkbench
              reviewText={aspectReviewText}
              datasetRows={parsedDataset.rows}
              isRunning={isRunningAspect}
              onReviewTextChange={setAspectReviewText}
              onRunEngine={handleRunAspect}
            />
          )}

          {engineMode === 'aspect' && aspectSection === 'aspect-extraction' && (
            <AspectExtractionView
              output={aspectOutput}
              isRunning={isRunningAspect}
              onRunEngine={handleRunAspect}
            />
          )}

          {engineMode === 'aspect' && aspectSection === 'aspect-comparison' && (
            <AspectComparisonView
              output={aspectOutput}
              isRunning={isRunningAspect}
              onRunEngine={handleRunAspect}
            />
          )}

          {engineMode === 'aspect' && aspectSection === 'aspect-json' && (
            <JsonOutputView
              output={aspectOutput}
              isRunning={isRunningAspect}
              onRunEngine={handleRunAspect}
              filename="reviewmind-aspect-sentiment.json"
              runButtonLabel="Run Aspect Engine"
              subtitle="Exact ReviewMind Aspect Sentiment JSON object combining v1–v4 extractions, 1–5 rubric evaluation, comparison, and recommendation."
            />
          )}

          {/* Ingestion Engine Views */}
          {engineMode === 'ingestion' && ingestionSection === 'workspace' && (
            <IngestionWorkspace
              datasetName={datasetName}
              csvContent={csvContent}
              parsedDataset={parsedDataset}
              reviewText={ingestionReviewText}
              isRunning={isRunningIngestion}
              onCsvChange={handleCsvChange}
              onReviewTextChange={setIngestionReviewText}
              onRunEngine={handleRunIngestion}
              onOpenValidation={() => setIngestionSection('validation')}
            />
          )}

          {engineMode === 'ingestion' && ingestionSection === 'validation' && (
            <DatasetValidationView
              datasetName={datasetName}
              parsedDataset={parsedDataset}
              activeReviewText={ingestionReviewText}
              onSelectReviewForRun={handleSelectRowForIngestion}
            />
          )}

          {engineMode === 'ingestion' && ingestionSection === 'comparison' && (
            <StrategyComparisonView
              output={ingestionOutput}
              isRunning={isRunningIngestion}
              onRunEngine={handleRunIngestion}
            />
          )}

          {engineMode === 'ingestion' && ingestionSection === 'recommendation' && (
            <RecommendationView
              output={ingestionOutput}
              isRunning={isRunningIngestion}
              onRunEngine={handleRunIngestion}
            />
          )}

          {engineMode === 'ingestion' && ingestionSection === 'json' && (
            <JsonOutputView
              output={ingestionOutput}
              isRunning={isRunningIngestion}
              onRunEngine={handleRunIngestion}
              filename="reviewmind-ingestion-output.json"
              runButtonLabel="Run Ingestion Engine"
              subtitle="Exact ReviewMind Ingestion Engine JSON object combining dataset validation, v1–v4 classifications, comparison, and recommendation."
            />
          )}
        </main>
      </div>
    </div>
  );
}
