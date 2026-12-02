import { useState } from 'react';
import { ArrowDownToLine, Play, Plus, Trash2 } from 'lucide-react';
import {
  FINAL_INTELLIGENCE_PRESETS,
  FINAL_RUBRIC_CRITERIA,
  FINAL_STRATEGY_SPECS,
} from '../data/finalIntelligencePresets.ts';
import {
  ALLOWED_COMPETITOR_WINNERS,
  type AggregatedAnalysisInput,
  type AspectAggregatedStat,
  type CompetitorComparisonRow,
  type StrategyKey,
} from '../shared/types.ts';

export interface EditableComparisonRow extends CompetitorComparisonRow {
  id: string;
}

export interface EditableAspectStat extends AspectAggregatedStat {
  id: string;
}

interface FinalIntelligenceWorkbenchProps {
  userPriority: string;
  comparisonRows: EditableComparisonRow[];
  aggregatedTotals: {
    total_reviews: number;
    positive_reviews: number;
    negative_reviews: number;
    high_suspicion_review_count: number;
  };
  aspectStats: EditableAspectStat[];
  activePresetId: string | null;
  canImportCompetitorTable: boolean;
  competitorMatchupLabel: string | null;
  isRunning: boolean;
  onSelectPreset: (presetId: string) => void;
  onUserPriorityChange: (priority: string) => void;
  onComparisonRowsChange: (rows: EditableComparisonRow[]) => void;
  onAggregatedTotalsChange: (totals: {
    total_reviews: number;
    positive_reviews: number;
    negative_reviews: number;
    high_suspicion_review_count: number;
  }) => void;
  onAspectStatsChange: (stats: EditableAspectStat[]) => void;
  onImportFromCompetitor: () => void;
  onRunEngine: () => void;
}

export function buildAggregatedPayload(
  totals: {
    total_reviews: number;
    positive_reviews: number;
    negative_reviews: number;
    high_suspicion_review_count: number;
  },
  aspectStats: EditableAspectStat[]
): AggregatedAnalysisInput {
  return {
    total_reviews: totals.total_reviews,
    positive_reviews: totals.positive_reviews,
    negative_reviews: totals.negative_reviews,
    high_suspicion_review_count: totals.high_suspicion_review_count,
    aspect_stats: aspectStats
      .map((s) => ({
        aspect: s.aspect.trim(),
        count: Math.max(0, Math.round(Number(s.count) || 0)),
        positive_count: Math.max(0, Math.round(Number(s.positive_count) || 0)),
        negative_count: Math.max(0, Math.round(Number(s.negative_count) || 0)),
      }))
      .filter((s) => s.aspect.length > 0),
  };
}

export function FinalIntelligenceWorkbench({
  userPriority,
  comparisonRows,
  aggregatedTotals,
  aspectStats,
  activePresetId,
  canImportCompetitorTable,
  competitorMatchupLabel,
  isRunning,
  onSelectPreset,
  onUserPriorityChange,
  onComparisonRowsChange,
  onAggregatedTotalsChange,
  onAspectStatsChange,
  onImportFromCompetitor,
  onRunEngine,
}: FinalIntelligenceWorkbenchProps) {
  const [selectedStrategy, setSelectedStrategy] = useState<StrategyKey>('v4');
  const activeStrategy =
    FINAL_STRATEGY_SPECS.find((s) => s.key === selectedStrategy) ?? FINAL_STRATEGY_SPECS[3];

  const validRowCount = comparisonRows.filter((r) => r.feature.trim().length > 0).length;
  const canRun = userPriority.trim().length > 0 && validRowCount > 0;

  const positivePct =
    aggregatedTotals.total_reviews > 0
      ? ((aggregatedTotals.positive_reviews / aggregatedTotals.total_reviews) * 100).toFixed(1)
      : '0.0';
  const negativePct =
    aggregatedTotals.total_reviews > 0
      ? ((aggregatedTotals.negative_reviews / aggregatedTotals.total_reviews) * 100).toFixed(1)
      : '0.0';

  const handleUpdateComparisonRow = (
    id: string,
    field: keyof CompetitorComparisonRow,
    value: string
  ) => {
    onComparisonRowsChange(
      comparisonRows.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleAddComparisonRow = () => {
    onComparisonRowsChange([
      ...comparisonRows,
      {
        id: `cmp-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        feature: '',
        product_a_verdict: '',
        product_b_verdict: '',
        winner: 'Insufficient Data',
      },
    ]);
  };

  const handleRemoveComparisonRow = (id: string) => {
    onComparisonRowsChange(comparisonRows.filter((row) => row.id !== id));
  };

  const handleUpdateAspectStat = (
    id: string,
    field: keyof AspectAggregatedStat,
    value: string
  ) => {
    onAspectStatsChange(
      aspectStats.map((item) => {
        if (item.id !== id) return item;
        if (field === 'aspect') return { ...item, aspect: value };
        const parsed = Math.max(0, parseInt(value, 10) || 0);
        return { ...item, [field]: parsed };
      })
    );
  };

  const handleAddAspectStat = () => {
    onAspectStatsChange([
      ...aspectStats,
      {
        id: `asp-stat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        aspect: '',
        count: 10,
        positive_count: 6,
        negative_count: 3,
      },
    ]);
  };

  const handleRemoveAspectStat = (id: string) => {
    onAspectStatsChange(aspectStats.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            ReviewMind Final Intelligence Engine
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Run four-way personalized recommendations, audit honesty & priority alignment, compute
            executive dashboard KPIs, and map every strategy to the Prompt Engineering syllabus.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
          {validRowCount} comparison rows · {aggregatedTotals.total_reviews} aggregated reviews
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Decision & Aggregated KPI Inputs */}
        <section className="xl:col-span-7 space-y-6">
          {/* Scenario Presets + Priority + Comparison Table */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Decision Context & Comparison Table (Task A)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set the shopper&apos;s stated priority and feature verdicts. Missing or tied
                  priority evidence tests honest abstention.
                </p>
              </div>
              {canImportCompetitorTable && (
                <button
                  type="button"
                  onClick={onImportFromCompetitor}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
                  title={
                    competitorMatchupLabel
                      ? `Import v4 comparison table from ${competitorMatchupLabel}`
                      : 'Import v4 comparison table from Competitor Engine'
                  }
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                  Import Competitor Table
                </button>
              )}
            </div>

            {/* Presets */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500">Test scenarios</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FINAL_INTELLIGENCE_PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectPreset(preset.id)}
                      className={`text-left px-3 py-2.5 rounded-md border transition-colors ${
                        active
                          ? 'bg-blue-50/70 border-blue-300 text-blue-950'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold">{preset.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                        {preset.scenarioHint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* User Priority Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="final-user-priority"
                className="block text-xs font-medium text-slate-700"
              >
                User Stated Priority
              </label>
              <input
                id="final-user-priority"
                type="text"
                value={userPriority}
                onChange={(e) => onUserPriorityChange(e.target.value)}
                placeholder="e.g., Sound Quality, Battery Life, Comfort, Microphone"
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
            </div>

            {/* Editable Comparison Table */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700">
                  Product A vs Product B Comparison Table
                </span>
                <button
                  type="button"
                  onClick={handleAddComparisonRow}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add feature row
                </button>
              </div>

              <div className="space-y-2">
                {comparisonRows.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start py-2 border-b border-slate-100 last:border-b-0"
                  >
                    <input
                      type="text"
                      value={row.feature}
                      onChange={(e) =>
                        handleUpdateComparisonRow(row.id, 'feature', e.target.value)
                      }
                      placeholder="Feature"
                      aria-label="Feature name"
                      className="sm:col-span-3 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.product_a_verdict}
                      onChange={(e) =>
                        handleUpdateComparisonRow(row.id, 'product_a_verdict', e.target.value)
                      }
                      placeholder="Product A verdict"
                      aria-label="Product A verdict"
                      className="sm:col-span-3 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.product_b_verdict}
                      onChange={(e) =>
                        handleUpdateComparisonRow(row.id, 'product_b_verdict', e.target.value)
                      }
                      placeholder="Product B verdict"
                      aria-label="Product B verdict"
                      className="sm:col-span-3 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                    <div className="sm:col-span-3 flex items-center gap-1.5">
                      <select
                        value={row.winner}
                        onChange={(e) =>
                          handleUpdateComparisonRow(row.id, 'winner', e.target.value)
                        }
                        aria-label="Row winner"
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                      >
                        {ALLOWED_COMPETITOR_WINNERS.map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemoveComparisonRow(row.id)}
                        disabled={comparisonRows.length <= 1}
                        className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 transition-colors shrink-0"
                        aria-label="Remove feature row"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Task D: Aggregated Review Analysis Data for Deterministic KPIs */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Aggregated Analysis Data (Task D KPIs)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Computed deterministically on the server for exact dashboard KPIs.
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                {positivePct}% pos · {negativePct}% neg
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600">
                  Total Reviews
                </label>
                <input
                  type="number"
                  min={0}
                  value={aggregatedTotals.total_reviews}
                  onChange={(e) =>
                    onAggregatedTotalsChange({
                      ...aggregatedTotals,
                      total_reviews: Math.max(0, parseInt(e.target.value, 10) || 0),
                    })
                  }
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono tabular-nums text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600">
                  Positive Count
                </label>
                <input
                  type="number"
                  min={0}
                  value={aggregatedTotals.positive_reviews}
                  onChange={(e) =>
                    onAggregatedTotalsChange({
                      ...aggregatedTotals,
                      positive_reviews: Math.max(0, parseInt(e.target.value, 10) || 0),
                    })
                  }
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono tabular-nums text-xs text-emerald-700 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600">
                  Negative Count
                </label>
                <input
                  type="number"
                  min={0}
                  value={aggregatedTotals.negative_reviews}
                  onChange={(e) =>
                    onAggregatedTotalsChange({
                      ...aggregatedTotals,
                      negative_reviews: Math.max(0, parseInt(e.target.value, 10) || 0),
                    })
                  }
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono tabular-nums text-xs text-red-700 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600">
                  High-Suspicion
                </label>
                <input
                  type="number"
                  min={0}
                  value={aggregatedTotals.high_suspicion_review_count}
                  onChange={(e) =>
                    onAggregatedTotalsChange({
                      ...aggregatedTotals,
                      high_suspicion_review_count: Math.max(0, parseInt(e.target.value, 10) || 0),
                    })
                  }
                  className="w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono tabular-nums text-xs text-amber-700 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Aspect Frequency Table Input */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700">
                  Aspect Mentions & Sentiment Counts
                </span>
                <button
                  type="button"
                  onClick={handleAddAspectStat}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add aspect
                </button>
              </div>

              <div className="grid grid-cols-12 gap-2 text-[11px] font-medium text-slate-400 px-1">
                <div className="col-span-5">Aspect</div>
                <div className="col-span-2 text-right">Mentions</div>
                <div className="col-span-2 text-right">Positive</div>
                <div className="col-span-2 text-right">Negative</div>
                <div className="col-span-1" />
              </div>

              <div className="space-y-1.5">
                {aspectStats.map((stat) => (
                  <div key={stat.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={stat.aspect}
                      onChange={(e) => handleUpdateAspectStat(stat.id, 'aspect', e.target.value)}
                      placeholder="Aspect name"
                      aria-label="Aspect name"
                      className="col-span-5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={stat.count}
                      onChange={(e) => handleUpdateAspectStat(stat.id, 'count', e.target.value)}
                      aria-label="Mention count"
                      className="col-span-2 rounded-md border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={stat.positive_count}
                      onChange={(e) =>
                        handleUpdateAspectStat(stat.id, 'positive_count', e.target.value)
                      }
                      aria-label="Positive count"
                      className="col-span-2 rounded-md border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums text-xs text-emerald-700 focus:border-blue-500 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={stat.negative_count}
                      onChange={(e) =>
                        handleUpdateAspectStat(stat.id, 'negative_count', e.target.value)
                      }
                      aria-label="Negative count"
                      className="col-span-2 rounded-md border border-slate-200 px-2 py-1.5 text-right font-mono tabular-nums text-xs text-red-700 focus:border-blue-500 focus:outline-none"
                    />
                    <div className="col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveAspectStat(stat.id)}
                        disabled={aspectStats.length <= 1}
                        className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 transition-colors"
                        aria-label="Remove aspect stat"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Strategy Inspector + Rubric + Primary CTA */}
        <section className="xl:col-span-5 space-y-6">
          {/* Strategy Inspector */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Four-Way Recommendation Strategies
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                All four prompt strategies execute in parallel isolation on the exact same decision
                context.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-md">
              {FINAL_STRATEGY_SPECS.map((spec) => {
                const active = selectedStrategy === spec.key;
                return (
                  <button
                    key={spec.key}
                    type="button"
                    onClick={() => setSelectedStrategy(spec.key)}
                    className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {spec.key.toUpperCase()}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">{activeStrategy.name}</span>
                <span className="text-xs font-mono text-slate-400">{activeStrategy.schemaKey}</span>
              </div>
              <p className="text-xs text-slate-600">{activeStrategy.tagline}</p>
              <pre className="p-3.5 rounded-md bg-slate-50 border border-slate-200 font-mono text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap">
                {activeStrategy.promptPreview}
              </pre>
            </div>
          </div>

          {/* Rubric & Five-Task Pipeline Overview */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Quality Rubric & Syllabus Audit (Tasks B–E)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Scores reward honesty and direct evidence citations, not persuasive prose.
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {FINAL_RUBRIC_CRITERIA.map((criterion) => (
                <div key={criterion.key} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">{criterion.label}</span>
                    <span className="font-mono text-[11px] text-slate-400">1–5</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    {criterion.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
              <div className="font-medium text-slate-800">Single-run output includes:</div>
              <p className="leading-relaxed text-slate-500">
                4 personalized recommendations, 1–5 rubric matrix, 4-way winner audit, exact
                executive KPIs, 8-concept Prompt Engineering syllabus mapping, and final{' '}
                <span className="font-mono text-slate-700">demo_readiness</span> verdict.
              </p>
            </div>

            <button
              type="button"
              onClick={onRunEngine}
              disabled={isRunning || !canRun}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              {isRunning ? 'Running Final Intelligence…' : 'Run Final Intelligence'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
