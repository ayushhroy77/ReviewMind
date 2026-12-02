import { CheckCircle2, Play, Wrench } from 'lucide-react';
import { STRATEGY_SPECS } from '../data/sampleDatasets.ts';
import type { ReviewMindOutput, StrategyKey } from '../shared/types.ts';

interface RecommendationViewProps {
  output: ReviewMindOutput | null;
  isRunning: boolean;
  onRunEngine: () => void;
}

const STRATEGY_LABEL_MAP: Record<StrategyKey, string> = {
  v1: 'v1 Zero-Shot',
  v2: 'v2 Role-Based',
  v3: 'v3 Few-Shot',
  v4: 'v4 Structured',
};

export function RecommendationView({
  output,
  isRunning,
  onRunEngine,
}: RecommendationViewProps) {
  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Production Recommendation (Task D)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Synthesizing final production strategy selection and per-version improvement priorities…
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
          <div className="h-5 bg-slate-200 rounded w-1/4" />
          <div className="h-4 bg-slate-100 rounded w-3/4" />
          <div className="h-4 bg-slate-100 rounded w-2/3" />
        </div>
      </div>
    );
  }

  if (!output) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Production Recommendation (Task D)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Recommended strategy for production deployment and concrete engineering improvements for every prompt version.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">Awaiting evaluation run</h2>
            <p className="text-sm text-slate-600">
              Run the ReviewMind Ingestion Engine first to generate the Task D production recommendation and per-version prompt engineering roadmap.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunEngine}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Run Ingestion Engine
          </button>
        </div>
      </div>
    );
  }

  const { recommendation, comparison } = output;
  const bestKey = recommendation.best_version;

  const winsCount = (key: StrategyKey) => {
    let count = 0;
    if (comparison.accuracy_winner === key) count++;
    if (comparison.consistency_winner === key) count++;
    if (comparison.reasoning_winner === key) count++;
    return count;
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Production Recommendation (Task D)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Deployment decision and required improvements across all four prompt strategies.
        </p>
      </div>

      {/* Primary Production Selection */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">Recommended for production</div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
              <h2 className="text-xl font-semibold text-slate-900">
                {STRATEGY_LABEL_MAP[bestKey]}
              </h2>
            </div>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
            Dimension wins: {winsCount(bestKey)} / 3
          </div>
        </div>

        <p className="text-sm leading-relaxed text-slate-700 max-w-3xl">
          {recommendation.reason}
        </p>

        <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span>
            Accuracy winner:{' '}
            <strong className="font-medium text-slate-800">
              {STRATEGY_LABEL_MAP[comparison.accuracy_winner]}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Consistency winner:{' '}
            <strong className="font-medium text-slate-800">
              {STRATEGY_LABEL_MAP[comparison.consistency_winner]}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Reasoning winner:{' '}
            <strong className="font-medium text-slate-800">
              {STRATEGY_LABEL_MAP[comparison.reasoning_winner]}
            </strong>
          </span>
        </div>
      </section>

      {/* Per-Version Key Improvements */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Required Improvements by Strategy
        </h2>

        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {STRATEGY_SPECS.map((spec) => {
            const isBest = spec.key === bestKey;
            return (
              <div
                key={spec.key}
                className={`p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 ${
                  isBest ? 'bg-blue-50/30' : ''
                }`}
              >
                <div className="lg:col-span-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{spec.name}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {isBest ? 'Selected for production' : 'Needs refinement'} ·{' '}
                    <span className="font-mono tabular-nums">{winsCount(spec.key)}/3</span> wins
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <Wrench className="w-3.5 h-3.5 text-slate-400" />
                    Key improvement needed
                  </div>
                  <p className="text-sm leading-relaxed text-slate-800">
                    {recommendation.improvements[spec.key]}
                  </p>
                </div>

                <div className="lg:col-span-4 space-y-1">
                  <div className="text-xs font-medium text-slate-500">Observed behavior</div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {comparison.per_version_notes[spec.key]}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
