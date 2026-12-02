import { useState } from 'react';
import { Play, ShieldCheck, Star } from 'lucide-react';
import {
  INTEGRITY_ARCHETYPES,
  INTEGRITY_RUBRIC_CRITERIA,
  INTEGRITY_STRATEGY_SPECS,
} from '../data/integrityPresets.ts';
import {
  ALLOWED_INTEGRITY_INDICATORS,
  type ParsedCsvRow,
  type StrategyKey,
} from '../shared/types.ts';

interface IntegrityWorkbenchProps {
  reviewText: string;
  rating: number;
  datasetRows: ParsedCsvRow[];
  isRunning: boolean;
  onReviewTextChange: (text: string) => void;
  onRatingChange: (rating: number) => void;
  onRunEngine: () => void;
}

export function IntegrityWorkbench({
  reviewText,
  rating,
  datasetRows,
  isRunning,
  onReviewTextChange,
  onRatingChange,
  onRunEngine,
}: IntegrityWorkbenchProps) {
  const [selectedStrategyTab, setSelectedStrategyTab] = useState<StrategyKey>('v4');

  const activeSpec =
    INTEGRITY_STRATEGY_SPECS.find((s) => s.key === selectedStrategyTab) ??
    INTEGRITY_STRATEGY_SPECS[3];

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
            Review Integrity Workbench
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Classify suspicious review signals across four isolated prompt strategies, audit safety and false-positive risk against a 1–5 rubric, and output one strict JSON report.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap shrink-0">
          <span>4 parallel classifiers</span>
          <span aria-hidden="true">·</span>
          <span>Safety-first rubric</span>
          <span aria-hidden="true">·</span>
          <span>Strict JSON</span>
        </div>
      </div>

      {/* Two-column stretched layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Target Review & Star Rating */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                01. Target Review & Rating (Task A)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Provide both the review text and star rating to evaluate rating-sentiment consistency and promotional patterns.
              </p>
            </div>

            {/* Pick row from shared CSV dataset */}
            {datasetRows.length > 0 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="integrity-dataset-picker"
                  className="block text-xs font-medium text-slate-700"
                >
                  Pick review from loaded CSV dataset
                </label>
                <select
                  id="integrity-dataset-picker"
                  value={
                    datasetRows.find((r) => r.reviewText === reviewText)?.rowIndex.toString() ?? ''
                  }
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    const found = datasetRows.find((r) => r.rowIndex === idx);
                    if (found && found.reviewText) {
                      onReviewTextChange(found.reviewText);
                      const parsedStar = Number(found.rating);
                      if (Number.isInteger(parsedStar) && parsedStar >= 1 && parsedStar <= 5) {
                        onRatingChange(parsedStar);
                      }
                    }
                  }}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                >
                  <option value="">Custom review & rating…</option>
                  {datasetRows.map((row) => (
                    <option key={`${row.rowIndex}-${row.reviewId}`} value={row.rowIndex}>
                      {row.reviewId || `Row ${row.rowIndex}`} · ★{row.rating || '?'} ·{' '}
                      {row.reviewText.slice(0, 58)}
                      {row.reviewText.length > 58 ? '…' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Interactive Star Rating Selector (1-5) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Associated star rating</span>
                <span className="font-mono tabular-nums text-xs text-slate-500">
                  rating: {rating} / 5
                </span>
              </div>
              <div
                className="grid grid-cols-5 gap-1.5 p-1 bg-slate-100 rounded-md"
                role="radiogroup"
                aria-label="Star rating"
              >
                {[1, 2, 3, 4, 5].map((star) => {
                  const selected = rating === star;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onRatingChange(star)}
                      className={`inline-flex items-center justify-center gap-1 py-2 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{star}</span>
                      <Star
                        className={`w-3.5 h-3.5 ${
                          selected ? 'text-amber-500 fill-amber-500' : 'text-slate-400'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target review text */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="integrity-review-textarea"
                  className="block text-xs font-medium text-slate-700"
                >
                  Review text to assess
                </label>
                <span className="font-mono tabular-nums text-xs text-slate-400">
                  {reviewText.trim().length} chars
                </span>
              </div>
              <textarea
                id="integrity-review-textarea"
                value={reviewText}
                onChange={(e) => onReviewTextChange(e.target.value)}
                rows={4}
                placeholder="Paste or type a review to evaluate suspicion signals across v1–v4…"
                className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {/* Integrity Test Archetypes */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-500">
                Or test an integrity edge case
              </span>
              <div className="grid grid-cols-2 gap-2">
                {INTEGRITY_ARCHETYPES.map((arch) => {
                  const isActive =
                    reviewText.trim() === arch.text.trim() && rating === arch.rating;
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => {
                        onReviewTextChange(arch.text);
                        onRatingChange(arch.rating);
                      }}
                      className={`text-left px-3 py-2 rounded-md border transition-colors ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-medium text-slate-900 truncate">
                        {arch.label}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {arch.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Safety Policy & Closed Indicator Vocabulary (unboxed text, zero pills) */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-800">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>v4 Safety Policy: Never label reviews as “fake” — only “suspicious”</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Allowed indicators: {ALLOWED_INTEGRITY_INDICATORS.join(' · ')}
            </p>
          </div>
        </section>

        {/* Right: Strategy Specs & Safety Rubric */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  02. Classification Strategies & Safety Rubric (Tasks A–D)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Four isolated classifiers audited for grounding, policy compliance, and false-positive safety.
                </p>
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md shrink-0">
                {INTEGRITY_STRATEGY_SPECS.map((spec) => (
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

            {/* Task B Rubric Criteria */}
            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Task B Safety & Quality Rubric
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  1–5 integer scale · Pass / Revise
                </span>
              </div>
              <dl className="divide-y divide-slate-100 text-xs">
                {INTEGRITY_RUBRIC_CRITERIA.map((criterion) => (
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
              Runs 4 isolated classifiers + policy check + rubric & safety audit.
            </span>
            <button
              type="button"
              onClick={onRunEngine}
              disabled={isRunning || !reviewText.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              {isRunning ? 'Running Integrity Engine…' : 'Run Integrity Engine'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
