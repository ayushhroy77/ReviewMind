import { useState } from 'react';
import { Play, Plus, Trash2 } from 'lucide-react';
import {
  COMPETITOR_PRESETS,
  COMPETITOR_RUBRIC_CRITERIA,
  COMPETITOR_STRATEGY_SPECS,
} from '../data/competitorPresets.ts';
import { ALLOWED_COMPETITOR_WINNERS, type StrategyKey } from '../shared/types.ts';

export interface FeatureInsightRow {
  id: string;
  feature: string;
  aInsight: string;
  bInsight: string;
}

interface CompetitorWorkbenchProps {
  productA: string;
  productB: string;
  featureRows: FeatureInsightRow[];
  activePresetId: string | null;
  isRunning: boolean;
  onSelectPreset: (presetId: string) => void;
  onProductAChange: (name: string) => void;
  onProductBChange: (name: string) => void;
  onFeatureRowsChange: (rows: FeatureInsightRow[]) => void;
  onRunEngine: () => void;
}

export function buildCompetitorInsightsMaps(rows: FeatureInsightRow[]): {
  productAInsights: Record<string, string>;
  productBInsights: Record<string, string>;
} {
  const productAInsights: Record<string, string> = {};
  const productBInsights: Record<string, string> = {};
  for (const row of rows) {
    const feat = row.feature.trim();
    if (!feat) continue;
    const aVal = row.aInsight.trim();
    const bVal = row.bInsight.trim();
    if (aVal) productAInsights[feat] = aVal;
    if (bVal) productBInsights[feat] = bVal;
  }
  return { productAInsights, productBInsights };
}

export function CompetitorWorkbench({
  productA,
  productB,
  featureRows,
  activePresetId,
  isRunning,
  onSelectPreset,
  onProductAChange,
  onProductBChange,
  onFeatureRowsChange,
  onRunEngine,
}: CompetitorWorkbenchProps) {
  const [selectedStrategyTab, setSelectedStrategyTab] = useState<StrategyKey>('v4');

  const activeSpec =
    COMPETITOR_STRATEGY_SPECS.find((s) => s.key === selectedStrategyTab) ??
    COMPETITOR_STRATEGY_SPECS[3];

  const { productAInsights, productBInsights } = buildCompetitorInsightsMaps(featureRows);
  const canRun =
    Boolean(productA.trim() && productB.trim()) &&
    (Object.keys(productAInsights).length > 0 || Object.keys(productBInsights).length > 0);

  const handleAddFeature = () => {
    onFeatureRowsChange([
      ...featureRows,
      {
        id: `feat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        feature: '',
        aInsight: '',
        bInsight: '',
      },
    ]);
  };

  const handleUpdateRow = (
    id: string,
    field: 'feature' | 'aInsight' | 'bInsight',
    val: string
  ) => {
    onFeatureRowsChange(
      featureRows.map((row) => (row.id === id ? { ...row, [field]: val } : row))
    );
  };

  const handleRemoveRow = (id: string) => {
    onFeatureRowsChange(featureRows.filter((row) => row.id !== id));
  };

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
            Competitor Comparison Workbench
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Benchmark Product A against Product B from aggregated review insights across four isolated strategies, enforce strict missing-data discipline, and output one strict JSON report.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap shrink-0">
          <span>4 parallel comparators</span>
          <span aria-hidden="true">·</span>
          <span>Evidence-fidelity rubric</span>
          <span aria-hidden="true">·</span>
          <span>Strict JSON</span>
        </div>
      </div>

      {/* Two-column stretched layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Product A vs Product B Feature Insights Editor */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                01. Product Matchup & Review Insights (Task A)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose a preset matchup or edit Product A and Product B feature insights. Leave a cell blank or set “Not mentioned” to test the Insufficient Data rule.
              </p>
            </div>

            {/* Matchup presets */}
            <div className="grid grid-cols-2 gap-2">
              {COMPETITOR_PRESETS.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectPreset(preset.id)}
                    className={`text-left px-3 py-2 rounded-md border transition-colors ${
                      isActive
                        ? 'border-blue-600 bg-blue-50/70'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-medium text-slate-900 truncate">
                      {preset.label}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {preset.hint}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Product Names */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 pt-4">
              <div className="space-y-1">
                <label
                  htmlFor="comp-product-a"
                  className="block text-xs font-medium text-slate-700"
                >
                  Product A name
                </label>
                <input
                  id="comp-product-a"
                  type="text"
                  value={productA}
                  onChange={(e) => onProductAChange(e.target.value)}
                  placeholder="e.g. AeroBuds Pro"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="comp-product-b"
                  className="block text-xs font-medium text-slate-700"
                >
                  Product B name
                </label>
                <input
                  id="comp-product-b"
                  type="text"
                  value={productB}
                  onChange={(e) => onProductBChange(e.target.value)}
                  placeholder="e.g. SoundPulse X2"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            {/* Unified Feature Insights Table Editor */}
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700">
                  Feature-level aggregated review insights{' '}
                  <span className="font-mono tabular-nums text-slate-400">
                    ({featureRows.length})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleAddFeature}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add feature
                </button>
              </div>

              <div className="space-y-2">
                <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-1 text-[11px] font-medium text-slate-400">
                  <div className="col-span-3">Feature</div>
                  <div className="col-span-4 truncate">{productA || 'Product A'} insight</div>
                  <div className="col-span-4 truncate">{productB || 'Product B'} insight</div>
                  <div className="col-span-1" />
                </div>

                {featureRows.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={row.feature}
                      onChange={(e) => handleUpdateRow(row.id, 'feature', e.target.value)}
                      placeholder="Feature"
                      aria-label="Feature name"
                      className="sm:col-span-3 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    <input
                      type="text"
                      value={row.aInsight}
                      onChange={(e) => handleUpdateRow(row.id, 'aInsight', e.target.value)}
                      placeholder="Product A insight or Not mentioned"
                      aria-label={`Product A insight for ${row.feature || 'feature'}`}
                      className="sm:col-span-4 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    <input
                      type="text"
                      value={row.bInsight}
                      onChange={(e) => handleUpdateRow(row.id, 'bInsight', e.target.value)}
                      placeholder="Product B insight or Not mentioned"
                      aria-label={`Product B insight for ${row.feature || 'feature'}`}
                      className="sm:col-span-4 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors"
                        aria-label={`Remove ${row.feature || 'feature'}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
            Canonical winner enum: <span className="font-mono text-slate-700">{ALLOWED_COMPETITOR_WINNERS.join(' · ')}</span>
          </div>
        </section>

        {/* Right: Strategy Specs & Evidence Rubric */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  02. Strategies & Rubric (Tasks A–D)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Audited for evidence traceability and strict missing-data handling.
                </p>
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md shrink-0">
                {COMPETITOR_STRATEGY_SPECS.map((spec) => (
                  <button
                    key={spec.key}
                    type="button"
                    onClick={() => setSelectedStrategyTab(spec.key)}
                    className={`px-2 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      selectedStrategyTab === spec.key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {spec.shortName}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-900">{activeSpec.name}:</span>{' '}
                {activeSpec.summary}
              </p>
              <pre className="whitespace-pre-wrap rounded-md bg-slate-50 border border-slate-200 px-3 py-2.5 font-mono text-[11px] leading-relaxed text-slate-700">
                {activeSpec.promptPreview}
              </pre>
            </div>

            {/* Task B Rubric */}
            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Task B Comparison Rubric
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  1–5 integer scale · Pass / Revise
                </span>
              </div>
              <dl className="divide-y divide-slate-100 text-xs">
                {COMPETITOR_RUBRIC_CRITERIA.map((criterion) => (
                  <div key={criterion.key} className="py-2 space-y-0.5">
                    <dt className="font-mono font-medium text-slate-800">{criterion.key}</dt>
                    <dd className="text-slate-600 leading-relaxed">{criterion.description}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              Runs 4 comparators + missing-data check + rubric audit.
            </span>
            <button
              type="button"
              onClick={onRunEngine}
              disabled={isRunning || !canRun}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              {isRunning ? 'Running Competitor Engine…' : 'Run Competitor Engine'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
