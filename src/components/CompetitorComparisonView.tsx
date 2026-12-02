import { Award, CheckCircle2, Play, Wrench } from 'lucide-react';
import { COMPETITOR_STRATEGY_SPECS } from '../data/competitorPresets.ts';
import type { CompetitorEngineOutput, StrategyKey } from '../shared/types.ts';

interface CompetitorComparisonViewProps {
  output: CompetitorEngineOutput | null;
  isRunning: boolean;
  onRunEngine: () => void;
}

const STRATEGY_LABEL_MAP: Record<StrategyKey, string> = {
  v1: 'v1 Zero-Shot',
  v2: 'v2 Role-Based',
  v3: 'v3 Few-Shot',
  v4: 'v4 Structured',
};

export function CompetitorComparisonView({
  output,
  isRunning,
  onRunEngine,
}: CompetitorComparisonViewProps) {
  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Strategy Comparison & Recommendation (Tasks C & D)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Comparing field-level accuracy, confidence consistency, and summary support across v1–v4…
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
          <div className="h-5 bg-slate-200 rounded w-1/3" />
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
            Strategy Comparison & Recommendation (Tasks C & D)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Four-way strategy winners, per-version audit notes, and the production deployment recommendation.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              Awaiting competitor comparison run
            </h2>
            <p className="text-sm text-slate-600">
              Run the ReviewMind Competitor Engine first to compare all four strategies on accuracy, consistency, and summary reasoning quality.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunEngine}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Run Competitor Engine
          </button>
        </div>
      </div>
    );
  }

  const { comparison, recommendation, evaluation } = output;
  const bestKey = recommendation.best_version;

  const dimensions: {
    id: string;
    label: string;
    subtitle: string;
    winner: StrategyKey;
    reason: string;
  }[] = [
    {
      id: 'accuracy',
      label: 'Accuracy',
      subtitle: 'Match with defensible comparison',
      winner: comparison.accuracy_winner,
      reason: comparison.accuracy_reason,
    },
    {
      id: 'consistency',
      label: 'Consistency',
      subtitle: 'Confidence calibration plausibility',
      winner: comparison.consistency_winner,
      reason: comparison.consistency_reason,
    },
    {
      id: 'reasoning',
      label: 'Summary Support',
      subtitle: 'How well summary backs the table',
      winner: comparison.reasoning_winner,
      reason: comparison.reasoning_reason,
    },
  ];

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
          Strategy Comparison & Recommendation (Tasks C & D)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Four-way benchmark winners for {output.product_a} vs {output.product_b} and required prompt upgrades.
        </p>
      </div>

      {/* Task C: Winners Strip */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Four-Way Comparison Winners (Task C)
        </h2>
        <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {dimensions.map((dim) => (
            <div key={dim.id} className="p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{dim.label}</div>
                  <div className="text-xs text-slate-500">{dim.subtitle}</div>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 whitespace-nowrap shrink-0">
                  <Award className="w-4 h-4" />
                  {STRATEGY_LABEL_MAP[dim.winner]}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">{dim.reason}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Task D: Production Selection */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              Recommended for production (Task D)
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
              <h2 className="text-xl font-semibold text-slate-900">
                {STRATEGY_LABEL_MAP[bestKey]}
              </h2>
            </div>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
            Rubric {evaluation[bestKey].overall}/5 · Fidelity{' '}
            {evaluation[bestKey].evidence_fidelity}/5 · Wins {winsCount(bestKey)}/3
          </div>
        </div>
        <p className="text-sm leading-relaxed text-slate-700 max-w-3xl">
          {recommendation.reason}
        </p>
      </section>

      {/* Per-Version Notes & Required Improvements */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Per-Version Audit Notes & Required Improvements
        </h2>
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {COMPETITOR_STRATEGY_SPECS.map((spec) => {
            const isBest = spec.key === bestKey;
            const rubric = evaluation[spec.key];
            return (
              <div
                key={spec.key}
                className={`p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 ${
                  isBest ? 'bg-blue-50/30' : ''
                }`}
              >
                <div className="lg:col-span-3 space-y-1">
                  <div className="text-sm font-semibold text-slate-900">{spec.name}</div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    Rubric {rubric.overall}/5 · {rubric.verdict === 'pass' ? 'Pass' : 'Revise'} ·{' '}
                    {winsCount(spec.key)}/3 wins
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
                  <div className="text-xs font-medium text-slate-500">Task C audit note</div>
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
