import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Play,
  Wrench,
} from 'lucide-react';
import {
  ACADEMIC_CONCEPT_META,
  FINAL_STRATEGY_SPECS,
} from '../data/finalIntelligencePresets.ts';
import type { FinalIntelligenceOutput, StrategyKey } from '../shared/types.ts';

interface FinalDashboardViewProps {
  output: FinalIntelligenceOutput | null;
  isRunning: boolean;
  onRunEngine: () => void;
}

const STRATEGY_LABEL_MAP: Record<StrategyKey, string> = {
  v1: 'v1 Zero-Shot',
  v2: 'v2 Role-Based',
  v3: 'v3 Few-Shot',
  v4: 'v4 Structured',
};

export function FinalDashboardView({
  output,
  isRunning,
  onRunEngine,
}: FinalDashboardViewProps) {
  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Executive KPIs, Syllabus Mapping & Final Verdict (Tasks C–E)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Computing ReviewMind dashboard KPIs, mapping all eight Prompt Engineering concepts, and
            evaluating demo readiness…
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="space-y-2">
                <div className="h-3 bg-slate-100 rounded w-1/2" />
                <div className="h-6 bg-slate-200 rounded w-2/3" />
              </div>
            ))}
          </div>
          <div className="h-32 bg-slate-100 rounded w-full" />
        </div>
      </div>
    );
  }

  if (!output) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Executive KPIs, Syllabus Mapping & Final Verdict (Tasks C–E)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            ReviewMind executive sentiment & integrity KPIs, Prompt Engineering syllabus map,
            four-way strategy winners, and final demo-readiness verdict.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              Awaiting Final Intelligence execution
            </h2>
            <p className="text-sm text-slate-600">
              Run the Final Intelligence Engine to compute executive dashboard KPIs, inspect the
              8-concept Prompt Engineering syllabus map, and review final demo readiness.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunEngine}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Run Final Intelligence
          </button>
        </div>
      </div>
    );
  }

  const { kpis, academic_mapping, comparison, recommendation, evaluation } = output;
  const bestKey = recommendation.best_version;
  const isDemoPass = recommendation.demo_readiness === 'pass';

  const maxAspectCount = Math.max(
    1,
    ...kpis.aspect_frequency_top5.map((item) => item.count)
  );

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
      subtitle: 'Defensible recommendation match',
      winner: comparison.accuracy_winner,
      reason: comparison.accuracy_reason,
    },
    {
      id: 'consistency',
      label: 'Consistency',
      subtitle: 'Calibrated confidence plausibility',
      winner: comparison.consistency_winner,
      reason: comparison.consistency_reason,
    },
    {
      id: 'reasoning',
      label: 'Reasoning & Caveats',
      subtitle: 'Justification clarity & trade-offs',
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
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Executive KPIs, Syllabus Mapping & Final Verdict (Tasks C–E)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Aggregated ReviewMind portfolio metrics, Prompt Engineering curriculum traceability, and
            cross-phase production readiness.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0">
          {isDemoPass ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span className="text-emerald-700">Demo Readiness: Pass</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span className="text-amber-700">Demo Readiness: Revise</span>
            </>
          )}
        </div>
      </div>

      {/* Task D: Executive KPIs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            ReviewMind Executive KPIs (Task D)
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            Deterministic server calculation
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-6 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-4 space-y-1">
            <div className="text-xs text-slate-500">Total Reviews</div>
            <div className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900">
              {kpis.total_reviews.toLocaleString()}
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-xs text-slate-500">Positive Sentiment</div>
            <div className="text-2xl font-display font-bold font-mono tabular-nums text-emerald-700">
              {kpis.positive_sentiment_pct.toFixed(1)}%
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-xs text-slate-500">Negative Sentiment</div>
            <div className="text-2xl font-display font-bold font-mono tabular-nums text-red-700">
              {kpis.negative_sentiment_pct.toFixed(1)}%
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-xs text-slate-500">Most Loved Aspect</div>
            <div className="text-sm font-semibold text-slate-900 truncate">
              {kpis.most_loved_aspect.name}
            </div>
            <div className="text-xs font-mono tabular-nums text-emerald-700">
              {kpis.most_loved_aspect.pct.toFixed(1)}% positive
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-xs text-slate-500">Most Criticized Aspect</div>
            <div className="text-sm font-semibold text-slate-900 truncate">
              {kpis.most_criticized_aspect.name}
            </div>
            <div className="text-xs font-mono tabular-nums text-red-700">
              {kpis.most_criticized_aspect.pct.toFixed(1)}% negative
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-xs text-slate-500">High-Suspicion Flagged</div>
            <div className="text-2xl font-display font-bold font-mono tabular-nums text-amber-700">
              {kpis.high_suspicion_review_count}
            </div>
          </div>
        </div>

        {/* Top 5 Aspect Frequency Breakdown */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Top 5 Most Discussed Aspects
            </h3>
            <span className="text-xs font-mono text-slate-400">aspect_frequency_top5</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-5 w-48">Aspect</th>
                  <th className="py-2.5 px-4 w-28 text-right">Mentions</th>
                  <th className="py-2.5 px-4">Volume Share</th>
                  <th className="py-2.5 px-5 w-32 text-right">Positive %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {kpis.aspect_frequency_top5.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 px-5 text-center text-slate-400">
                      No aspect stats provided.
                    </td>
                  </tr>
                ) : (
                  kpis.aspect_frequency_top5.map((row) => {
                    const widthPct = Math.round((row.count / maxAspectCount) * 100);
                    return (
                      <tr key={row.aspect}>
                        <td className="py-3 px-5 font-medium text-slate-900">{row.aspect}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {row.count}
                        </td>
                        <td className="py-3 px-4">
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-slate-800">
                          {row.positive_pct.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Task D: Academic Syllabus Mapping */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              Prompt Engineering Syllabus Mapping (Task D)
            </h2>
          </div>
          <span className="text-xs text-slate-500">8 core concepts mapped across Phases 1–6</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {ACADEMIC_CONCEPT_META.map((concept) => (
            <div
              key={concept.key}
              className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-baseline"
            >
              <div className="md:col-span-4 space-y-0.5">
                <div className="text-sm font-semibold text-slate-900">{concept.title}</div>
                <div className="font-mono text-[11px] text-slate-400">{concept.key}</div>
              </div>
              <p className="md:col-span-8 text-sm leading-relaxed text-slate-700">
                {academic_mapping[concept.key] || '—'}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Task C: Four-Way Comparison Winners */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Four-Way Strategy Winners (Task C)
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

      {/* Task E: Final Production Selection & Demo Readiness */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              Recommended for production (Task E)
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
              <h2 className="text-xl font-semibold text-slate-900">
                {STRATEGY_LABEL_MAP[bestKey]}
              </h2>
            </div>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
            Rubric {evaluation[bestKey].overall}/5 · Wins {winsCount(bestKey)}/3 · Demo:{' '}
            <span className={isDemoPass ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
              {isDemoPass ? 'pass' : 'revise'}
            </span>
          </div>
        </div>
        <p className="text-sm leading-relaxed text-slate-700 max-w-3xl">{recommendation.reason}</p>
      </section>

      {/* Per-Version Audit Notes & Required Improvements */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Per-Version Audit Notes & Required Improvements
        </h2>
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {FINAL_STRATEGY_SPECS.map((spec) => {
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
