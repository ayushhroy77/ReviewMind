import { useState } from 'react';
import { Play, Plus, Trash2 } from 'lucide-react';
import {
  DESCRIPTION_PRESETS,
  DESCRIPTION_RUBRIC_CRITERIA,
  DESCRIPTION_STRATEGY_SPECS,
} from '../data/descriptionPresets.ts';
import type { ReviewInsightsInput, StrategyKey } from '../shared/types.ts';

export interface SpecEntry {
  id: string;
  key: string;
  value: string;
}

interface DescriptionWorkbenchProps {
  specEntries: SpecEntry[];
  positiveText: string;
  negativeText: string;
  activePresetId: string | null;
  isRunning: boolean;
  onSelectPreset: (presetId: string) => void;
  onSpecEntriesChange: (entries: SpecEntry[]) => void;
  onPositiveTextChange: (text: string) => void;
  onNegativeTextChange: (text: string) => void;
  onRunEngine: () => void;
}

export function buildSpecsObject(entries: SpecEntry[]): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const entry of entries) {
    const k = entry.key.trim();
    const v = entry.value.trim();
    if (k && v) {
      obj[k] = v;
    }
  }
  return obj;
}

export function parseInsightsText(positiveText: string, negativeText: string): ReviewInsightsInput {
  return {
    positive: positiveText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
    negative: negativeText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

export function DescriptionWorkbench({
  specEntries,
  positiveText,
  negativeText,
  activePresetId,
  isRunning,
  onSelectPreset,
  onSpecEntriesChange,
  onPositiveTextChange,
  onNegativeTextChange,
  onRunEngine,
}: DescriptionWorkbenchProps) {
  const [selectedStrategyTab, setSelectedStrategyTab] = useState<StrategyKey>('v4');

  const activeSpec =
    DESCRIPTION_STRATEGY_SPECS.find((s) => s.key === selectedStrategyTab) ??
    DESCRIPTION_STRATEGY_SPECS[3];

  const validSpecCount = Object.keys(buildSpecsObject(specEntries)).length;
  const parsedInsights = parseInsightsText(positiveText, negativeText);
  const canRun =
    validSpecCount > 0 ||
    parsedInsights.positive.length > 0 ||
    parsedInsights.negative.length > 0;

  const handleAddSpec = () => {
    onSpecEntriesChange([
      ...specEntries,
      { id: `spec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, key: '', value: '' },
    ]);
  };

  const handleUpdateSpec = (id: string, field: 'key' | 'value', nextVal: string) => {
    onSpecEntriesChange(
      specEntries.map((item) => (item.id === id ? { ...item, [field]: nextVal } : item))
    );
  };

  const handleRemoveSpec = (id: string) => {
    onSpecEntriesChange(specEntries.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
            Description Generation Workbench
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Generate product descriptions from the same specifications and customer review insights across four isolated strategies, audit factual grounding against a 5-point rubric, and return one strict JSON object.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap shrink-0">
          <span>4 parallel generators</span>
          <span aria-hidden="true">·</span>
          <span>5-point grounding rubric</span>
          <span aria-hidden="true">·</span>
          <span>Strict JSON</span>
        </div>
      </div>

      {/* Two-column stretched layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Product Specs + Review Insights */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                01. Product Specs & Review Insights (Task A)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Load a sample scenario or edit specifications and customer insights directly. Empty specs test hallucination restraint.
              </p>
            </div>

            {/* Preset buttons */}
            <div className="grid grid-cols-2 gap-2">
              {DESCRIPTION_PRESETS.map((preset) => {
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

            {/* Key-Value Product Specifications Editor */}
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700">
                  Product specifications{' '}
                  <span className="font-mono tabular-nums text-slate-400">
                    ({validSpecCount})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleAddSpec}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add spec
                </button>
              </div>

              {specEntries.length === 0 ? (
                <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 text-xs text-slate-500 flex items-center justify-between gap-3">
                  <span>Empty specs object ({'{}'}) — tests sparse-spec transparency.</span>
                  <button
                    type="button"
                    onClick={handleAddSpec}
                    className="text-blue-600 font-medium hover:text-blue-700 whitespace-nowrap shrink-0"
                  >
                    Add field
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {specEntries.map((entry) => (
                    <div key={entry.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={entry.key}
                        onChange={(e) => handleUpdateSpec(entry.id, 'key', e.target.value)}
                        placeholder="Spec name (e.g. Battery)"
                        aria-label="Specification name"
                        className="w-2/5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      />
                      <input
                        type="text"
                        value={entry.value}
                        onChange={(e) => handleUpdateSpec(entry.id, 'value', e.target.value)}
                        placeholder="Value (e.g. 30h)"
                        aria-label="Specification value"
                        className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveSpec(entry.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors shrink-0"
                        aria-label={`Remove ${entry.key || 'specification'}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Review Insights Textareas (1 per line) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="desc-positive-insights"
                    className="text-xs font-medium text-emerald-800"
                  >
                    Positive insights
                  </label>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400">
                    {parsedInsights.positive.length}
                  </span>
                </div>
                <textarea
                  id="desc-positive-insights"
                  value={positiveText}
                  onChange={(e) => onPositiveTextChange(e.target.value)}
                  rows={4}
                  placeholder="One positive customer insight per line…"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="desc-negative-insights"
                    className="text-xs font-medium text-amber-800"
                  >
                    Negative insights
                  </label>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400">
                    {parsedInsights.negative.length}
                  </span>
                </div>
                <textarea
                  id="desc-negative-insights"
                  value={negativeText}
                  onChange={(e) => onNegativeTextChange(e.target.value)}
                  rows={4}
                  placeholder="One limitation or caveat per line…"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
            All numeric claims in generated descriptions are cross-checked deterministically against your supplied specifications and review insights.
          </div>
        </section>

        {/* Right: Strategy Specs & 5-Point Rubric */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  02. Generation Strategies & Rubric (Tasks A–D)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Four isolated description prompts audited for grounding, anti-hallucination, and fair tone.
                </p>
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md shrink-0">
                {DESCRIPTION_STRATEGY_SPECS.map((spec) => (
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

            {/* Task B 5-Criterion Rubric */}
            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Task B Grounding & Copy Rubric
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  5 criteria · 1–5 integers
                </span>
              </div>
              <dl className="divide-y divide-slate-100 text-xs">
                {DESCRIPTION_RUBRIC_CRITERIA.map((criterion) => (
                  <div
                    key={criterion.key}
                    className="py-2 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4"
                  >
                    <dt className="font-mono font-medium text-slate-800 sm:w-44 shrink-0">
                      {criterion.key}
                    </dt>
                    <dd className="text-slate-600 leading-relaxed">{criterion.description}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              Runs 4 isolated generators + numeric audit + 5-point rubric evaluation.
            </span>
            <button
              type="button"
              onClick={onRunEngine}
              disabled={isRunning || !canRun}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              {isRunning ? 'Running Description Engine…' : 'Run Description Engine'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
