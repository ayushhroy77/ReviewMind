import { Award, CheckCircle2, Play } from 'lucide-react';
import { STRATEGY_SPECS } from '../data/sampleDatasets.ts';
import type {
  ClassificationResult,
  ReviewMindOutput,
  StrategyKey,
} from '../shared/types.ts';

interface StrategyComparisonViewProps {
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

function getSentimentClass(sentiment: string): string {
  const s = sentiment.toLowerCase();
  if (s.includes('negative')) return 'text-red-700 font-medium';
  if (s.includes('positive')) return 'text-emerald-700 font-medium';
  if (s.includes('mixed')) return 'text-amber-700 font-medium';
  return 'text-slate-700 font-medium';
}

function getSeverityClass(severity: string): string {
  const s = severity.toLowerCase();
  if (s.includes('critical') || s.includes('high')) return 'text-red-700 font-medium';
  if (s.includes('medium')) return 'text-amber-700 font-medium';
  return 'text-slate-700 font-medium';
}

export function StrategyComparisonView({
  output,
  isRunning,
  onRunEngine,
}: StrategyComparisonViewProps) {
  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Four-Way Strategy Comparison (Tasks B & C)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Executing v1 Zero-Shot, v2 Role-Based, v3 Few-Shot, and v4 Structured in parallel, then auditing results…
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
          <div className="h-4 bg-slate-200 rounded w-1/3" />
          <div className="h-3 bg-slate-100 rounded w-3/4" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-3 py-2">
                <div className="h-4 bg-slate-200 rounded w-1/2" />
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-3 bg-slate-100 rounded w-5/6" />
                <div className="h-3 bg-slate-100 rounded w-2/3" />
                <div className="h-12 bg-slate-100 rounded w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!output) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Four-Way Strategy Comparison (Tasks B & C)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Side-by-side outputs and evaluation winners across v1 Zero-Shot, v2 Role-Based, v3 Few-Shot, and v4 Structured.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">No classification run yet</h2>
            <p className="text-sm text-slate-600">
              Run the ReviewMind Ingestion Engine to classify your selected review across all four prompt strategies and compare accuracy, confidence consistency, and reasoning quality.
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

  const resultsByKey: Record<StrategyKey, ClassificationResult> = {
    v1: output.v1_zero_shot,
    v2: output.v2_role_based,
    v3: output.v3_few_shot,
    v4: output.v4_structured,
  };

  const { comparison, recommendation } = output;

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
      subtitle: 'Field-level defensibility',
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
      label: 'Reasoning Quality',
      subtitle: 'Evidence support for labels',
      winner: comparison.reasoning_winner,
      reason: comparison.reasoning_reason,
    },
  ];

  // Helper to check if all 4 strategies agreed on a field
  const allEqual = (values: (string | boolean)[]) =>
    values.every((v) => String(v).toLowerCase() === String(values[0]).toLowerCase());

  const categoriesAgree = allEqual(Object.values(resultsByKey).map((r) => r.category));
  const intentsAgree = allEqual(Object.values(resultsByKey).map((r) => r.intent));
  const sentimentsAgree = allEqual(Object.values(resultsByKey).map((r) => r.sentiment));
  const severitiesAgree = allEqual(Object.values(resultsByKey).map((r) => r.severity));
  const actionsAgree = allEqual(Object.values(resultsByKey).map((r) => r.action_needed));

  return (
    <div className="space-y-8">
      {/* Header + Evaluated Review */}
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Four-Way Strategy Comparison (Tasks B & C)
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Simultaneous outputs from four isolated prompts and dimension-level evaluation winners.
            </p>
          </div>
          <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Recommended for production:{' '}
            <span className="font-semibold text-blue-700">
              {STRATEGY_LABEL_MAP[recommendation.best_version]}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500 mb-1">Evaluated review text</div>
          <p className="text-sm text-slate-900 leading-relaxed">“{output.review_text}”</p>
        </div>
      </div>

      {/* Task C: Dimension Winners Strip */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Evaluation Winners (Task C)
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

      {/* Task B: Field-by-Field Comparison Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Field-Level Classification Matrix (Task B)
          </h2>
          <span className="text-xs text-slate-500">
            Divergent rows are flagged for rapid audit
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-44">Schema Field</th>
                  {STRATEGY_SPECS.map((spec) => {
                    const isBest = recommendation.best_version === spec.key;
                    return (
                      <th
                        key={spec.key}
                        className={`py-3 px-4 min-w-[200px] ${
                          isBest ? 'bg-blue-50/50 text-blue-900' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{spec.name}</span>
                          {isBest && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Recommended
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {/* Category */}
                <tr>
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono text-xs font-medium text-slate-800">category</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {categoriesAgree ? 'Consensus' : 'Divergent'}
                    </div>
                  </td>
                  {STRATEGY_SPECS.map((spec) => (
                    <td
                      key={spec.key}
                      className={`py-3 px-4 align-top text-xs text-slate-900 font-medium ${
                        recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''
                      }`}
                    >
                      {resultsByKey[spec.key].category}
                    </td>
                  ))}
                </tr>

                {/* Intent */}
                <tr>
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono text-xs font-medium text-slate-800">intent</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {intentsAgree ? 'Consensus' : 'Divergent'}
                    </div>
                  </td>
                  {STRATEGY_SPECS.map((spec) => (
                    <td
                      key={spec.key}
                      className={`py-3 px-4 align-top text-xs text-slate-800 ${
                        recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''
                      }`}
                    >
                      {resultsByKey[spec.key].intent}
                    </td>
                  ))}
                </tr>

                {/* Sentiment */}
                <tr>
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono text-xs font-medium text-slate-800">sentiment</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {sentimentsAgree ? 'Consensus' : 'Divergent'}
                    </div>
                  </td>
                  {STRATEGY_SPECS.map((spec) => (
                    <td
                      key={spec.key}
                      className={`py-3 px-4 align-top text-xs ${getSentimentClass(
                        resultsByKey[spec.key].sentiment
                      )} ${recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''}`}
                    >
                      {resultsByKey[spec.key].sentiment}
                    </td>
                  ))}
                </tr>

                {/* Severity */}
                <tr>
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono text-xs font-medium text-slate-800">severity</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {severitiesAgree ? 'Consensus' : 'Divergent'}
                    </div>
                  </td>
                  {STRATEGY_SPECS.map((spec) => (
                    <td
                      key={spec.key}
                      className={`py-3 px-4 align-top text-xs ${getSeverityClass(
                        resultsByKey[spec.key].severity
                      )} ${recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''}`}
                    >
                      {resultsByKey[spec.key].severity}
                    </td>
                  ))}
                </tr>

                {/* Action Needed */}
                <tr>
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono text-xs font-medium text-slate-800">
                      action_needed
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {actionsAgree ? 'Consensus' : 'Divergent'}
                    </div>
                  </td>
                  {STRATEGY_SPECS.map((spec) => {
                    const needed = resultsByKey[spec.key].action_needed;
                    return (
                      <td
                        key={spec.key}
                        className={`py-3 px-4 align-top font-mono text-xs ${
                          needed ? 'text-red-700 font-semibold' : 'text-slate-600'
                        } ${recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''}`}
                      >
                        {needed ? 'true (Action required)' : 'false (No escalation)'}
                      </td>
                    );
                  })}
                </tr>

                {/* Confidence */}
                <tr>
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono text-xs font-medium text-slate-800">confidence</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Calibrated [0, 1]</div>
                  </td>
                  {STRATEGY_SPECS.map((spec) => {
                    const conf = resultsByKey[spec.key].confidence;
                    const pct = Math.round(conf * 100);
                    return (
                      <td
                        key={spec.key}
                        className={`py-3 px-4 align-top ${
                          recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-900 mb-1.5">
                          <span className="font-semibold">{conf.toFixed(2)}</span>
                          <span className="text-slate-400">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              recommendation.best_version === spec.key
                                ? 'bg-blue-600'
                                : 'bg-slate-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                    );
                  })}
                </tr>

                {/* Reasoning */}
                <tr>
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-mono text-xs font-medium text-slate-800">reasoning</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Model rationale</div>
                  </td>
                  {STRATEGY_SPECS.map((spec) => (
                    <td
                      key={spec.key}
                      className={`py-3.5 px-4 align-top text-xs leading-relaxed text-slate-700 ${
                        recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''
                      }`}
                    >
                      {resultsByKey[spec.key].reasoning}
                    </td>
                  ))}
                </tr>

                {/* Auditor Per-Version Notes */}
                <tr className="bg-slate-50/50">
                  <td className="py-3.5 px-4 align-top">
                    <div className="text-xs font-semibold text-slate-800">Audit note</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Task C critique</div>
                  </td>
                  {STRATEGY_SPECS.map((spec) => (
                    <td
                      key={spec.key}
                      className={`py-3.5 px-4 align-top text-xs leading-relaxed text-slate-600 ${
                        recommendation.best_version === spec.key ? 'bg-blue-50/35' : ''
                      }`}
                    >
                      {comparison.per_version_notes[spec.key]}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
