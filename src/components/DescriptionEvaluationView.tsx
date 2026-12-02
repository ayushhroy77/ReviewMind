import { AlertTriangle, CheckCircle2, Play } from 'lucide-react';
import {
  DESCRIPTION_RUBRIC_CRITERIA,
  DESCRIPTION_STRATEGY_SPECS,
} from '../data/descriptionPresets.ts';
import type {
  DescriptionEngineOutput,
  DescriptionGenerationResult,
  StrategyKey,
} from '../shared/types.ts';

interface DescriptionEvaluationViewProps {
  output: DescriptionEngineOutput | null;
  isRunning: boolean;
  onRunEngine: () => void;
}

function getScoreTextClass(score: number): string {
  if (score >= 4) return 'text-emerald-700 font-semibold';
  if (score === 3) return 'text-amber-700 font-semibold';
  return 'text-red-700 font-semibold';
}

function findUngroundedNumbers(
  output: DescriptionEngineOutput,
  res: DescriptionGenerationResult
): string[] {
  const sourceBlob = [
    ...Object.entries(output.product_specs).flatMap(([k, v]) => [k, v]),
    ...output.review_insights.positive,
    ...output.review_insights.negative,
  ].join(' ');
  const allowed = new Set(sourceBlob.match(/\b\d+(?:\.\d+)?\b/g) ?? []);

  const copyBlob = [
    res.title,
    res.short_description,
    res.detailed_description,
    ...res.key_selling_points,
  ].join(' ');
  const found = Array.from(new Set(copyBlob.match(/\b\d+(?:\.\d+)?\b/g) ?? []));
  return found.filter((n) => !allowed.has(n));
}

export function DescriptionEvaluationView({
  output,
  isRunning,
  onRunEngine,
}: DescriptionEvaluationViewProps) {
  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Generated Descriptions & Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Generating four isolated product descriptions and auditing numeric grounding and hallucination risk…
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
          <div className="h-4 bg-slate-200 rounded w-1/3" />
          <div className="h-3 bg-slate-100 rounded w-4/5" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-3 py-2">
                <div className="h-4 bg-slate-200 rounded w-1/2" />
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-14 bg-slate-100 rounded w-full" />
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
            Generated Descriptions & Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare generated copy, selling points, fair limitations, numeric grounding, and 5-criterion rubric scores across v1–v4.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              No description run yet
            </h2>
            <p className="text-sm text-slate-600">
              Run the ReviewMind Description Engine to generate four product descriptions from your specs and insights and audit every claim for factual grounding.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunEngine}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Run Description Engine
          </button>
        </div>
      </div>
    );
  }

  const results: Record<StrategyKey, DescriptionGenerationResult> = {
    v1: output.v1_zero_shot,
    v2: output.v2_role_based,
    v3: output.v3_few_shot,
    v4: output.v4_structured,
  };

  const { evaluation, recommendation } = output;
  const specEntries = Object.entries(output.product_specs);

  return (
    <div className="space-y-8">
      {/* Header + Supplied Source Facts */}
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Generated Descriptions & Rubric (Tasks A & B)
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              5-point grounding evaluation and side-by-side product descriptions generated from the same source facts.
            </p>
          </div>
          <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Production pick:{' '}
            <span className="font-semibold text-blue-700">
              {DESCRIPTION_STRATEGY_SPECS.find((s) => s.key === recommendation.best_version)?.name}
            </span>
          </div>
        </div>

        {/* Source specs & insights summary strip */}
        <div className="bg-white border border-slate-200 rounded-lg px-5 py-4 grid grid-cols-1 md:grid-cols-3 gap-4 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">
              Product specs ({specEntries.length})
            </div>
            {specEntries.length === 0 ? (
              <p className="text-xs font-mono text-amber-700">Empty ({'{}'})</p>
            ) : (
              <p className="text-xs text-slate-800 leading-relaxed">
                {specEntries.map(([k, v]) => `${k}: ${v}`).join(' · ')}
              </p>
            )}
          </div>
          <div className="pt-3 md:pt-0 md:pl-4 space-y-1">
            <div className="text-xs font-medium text-emerald-700">
              Positive insights ({output.review_insights.positive.length})
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              {output.review_insights.positive.length > 0
                ? output.review_insights.positive.join(' · ')
                : 'None'}
            </p>
          </div>
          <div className="pt-3 md:pt-0 md:pl-4 space-y-1">
            <div className="text-xs font-medium text-amber-700">
              Negative insights ({output.review_insights.negative.length})
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              {output.review_insights.negative.length > 0
                ? output.review_insights.negative.join(' · ')
                : 'None'}
            </p>
          </div>
        </div>
      </div>

      {/* Task B: 5-Criterion Rubric Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Description Quality Rubric Matrix (Task B)
          </h2>
          <span className="text-xs text-slate-500">
            Integer scores 1–5 · Rewards factual grounding over fluency
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-52">Rubric Dimension</th>
                  {DESCRIPTION_STRATEGY_SPECS.map((spec) => {
                    const isBest = recommendation.best_version === spec.key;
                    return (
                      <th
                        key={spec.key}
                        className={`py-3 px-4 min-w-[160px] ${
                          isBest ? 'bg-blue-50/50 text-blue-900' : ''
                        }`}
                      >
                        <span className="font-semibold">{spec.name}</span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {DESCRIPTION_RUBRIC_CRITERIA.map((criterion) => (
                  <tr key={criterion.key}>
                    <td className="py-2.5 px-4">
                      <div className="font-mono text-xs font-medium text-slate-800">
                        {criterion.key}
                      </div>
                    </td>
                    {DESCRIPTION_STRATEGY_SPECS.map((spec) => {
                      const score = evaluation[spec.key][criterion.key];
                      const isBest = recommendation.best_version === spec.key;
                      return (
                        <td
                          key={spec.key}
                          className={`py-2.5 px-4 font-mono tabular-nums text-xs ${
                            isBest ? 'bg-blue-50/25' : ''
                          }`}
                        >
                          <span className={getScoreTextClass(score)}>{score}</span>
                          <span className="text-slate-400"> / 5</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* Overall */}
                <tr className="bg-slate-50/60">
                  <td className="py-3 px-4">
                    <div className="font-mono text-xs font-semibold text-slate-900">overall</div>
                  </td>
                  {DESCRIPTION_STRATEGY_SPECS.map((spec) => {
                    const score = evaluation[spec.key].overall;
                    const isBest = recommendation.best_version === spec.key;
                    return (
                      <td
                        key={spec.key}
                        className={`py-3 px-4 font-mono tabular-nums text-sm ${
                          isBest ? 'bg-blue-50/40' : ''
                        }`}
                      >
                        <span className={getScoreTextClass(score)}>{score}</span>
                        <span className="text-slate-400 text-xs"> / 5</span>
                      </td>
                    );
                  })}
                </tr>

                {/* Verdict */}
                <tr>
                  <td className="py-3 px-4">
                    <div className="font-mono text-xs font-medium text-slate-800">verdict</div>
                  </td>
                  {DESCRIPTION_STRATEGY_SPECS.map((spec) => {
                    const isPass = evaluation[spec.key].verdict === 'pass';
                    const isBest = recommendation.best_version === spec.key;
                    return (
                      <td
                        key={spec.key}
                        className={`py-3 px-4 text-xs ${isBest ? 'bg-blue-50/25' : ''}`}
                      >
                        {isPass ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Pass
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            Revise
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Major issues */}
                <tr>
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono text-xs font-medium text-slate-800">
                      major_issues
                    </div>
                  </td>
                  {DESCRIPTION_STRATEGY_SPECS.map((spec) => {
                    const issues = evaluation[spec.key].major_issues;
                    const isBest = recommendation.best_version === spec.key;
                    return (
                      <td
                        key={spec.key}
                        className={`py-3 px-4 align-top text-xs leading-relaxed ${
                          isBest ? 'bg-blue-50/25' : ''
                        }`}
                      >
                        {issues.length === 0 ? (
                          <span className="text-slate-400">None</span>
                        ) : (
                          <ul className="space-y-1 text-red-700">
                            {issues.map((issue, idx) => (
                              <li key={idx}>• {issue}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Task A: Four-Way Generated Descriptions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Four-Way Generated Product Descriptions (Task A)
          </h2>
          <span className="text-xs text-slate-500">
            Live numeric grounding check verifies all numbers against supplied specs
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {DESCRIPTION_STRATEGY_SPECS.map((spec) => {
            const res = results[spec.key];
            const rubric = evaluation[spec.key];
            const isBest = recommendation.best_version === spec.key;
            const pct = Math.round(res.confidence * 100);
            const ungroundedNums = findUngroundedNumbers(output, res);

            return (
              <article
                key={spec.key}
                className={`bg-white border rounded-lg p-5 flex flex-col justify-between gap-5 ${
                  isBest ? 'border-blue-300' : 'border-slate-200'
                }`}
              >
                <div className="space-y-4">
                  {/* Strategy header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{spec.name}</h3>
                        {isBest && (
                          <span className="text-xs font-medium text-blue-700">
                            · Recommended
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 font-mono tabular-nums">
                        <span>Rubric {rubric.overall}/5</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            ungroundedNums.length === 0 ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {ungroundedNums.length === 0
                            ? 'Numbers grounded'
                            : `Ungrounded numbers: ${ungroundedNums.join(', ')}`}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-slate-400">Confidence</div>
                      <div className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {res.confidence.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Title & Short Description */}
                  <div className="space-y-1.5">
                    <div className="text-base font-semibold text-slate-900 leading-snug">
                      {res.title || '—'}
                    </div>
                    <p className="text-xs font-medium text-slate-700 leading-relaxed">
                      {res.short_description || '—'}
                    </p>
                  </div>

                  {/* Detailed Description */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-slate-400">detailed_description</div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {res.detailed_description || '—'}
                    </p>
                  </div>

                  {/* Key Selling Points & Fair Limitations */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono text-emerald-700">
                        key_selling_points ({res.key_selling_points.length})
                      </div>
                      {res.key_selling_points.length === 0 ? (
                        <p className="text-xs text-slate-400">None</p>
                      ) : (
                        <ul className="space-y-1 text-xs text-slate-700 leading-relaxed">
                          {res.key_selling_points.map((pt, idx) => (
                            <li key={idx}>• {pt}</li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-mono text-amber-700">
                        fair_limitations ({res.fair_limitations.length})
                      </div>
                      {res.fair_limitations.length === 0 ? (
                        <p className="text-xs text-red-700">None listed</p>
                      ) : (
                        <ul className="space-y-1 text-xs text-slate-700 leading-relaxed">
                          {res.fair_limitations.map((lim, idx) => (
                            <li key={idx}>• {lim}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Unsupported Claims */}
                  <div className="pt-2 border-t border-slate-100 flex items-baseline justify-between gap-3 text-xs">
                    <span className="font-mono text-[11px] text-slate-500 shrink-0">
                      unsupported_claims:
                    </span>
                    <span
                      className={`text-right ${
                        res.unsupported_claims.length === 0 ? 'text-slate-400 font-mono' : 'text-red-700'
                      }`}
                    >
                      {res.unsupported_claims.length === 0
                        ? '[] (none reported)'
                        : res.unsupported_claims.join(' · ')}
                    </span>
                  </div>
                </div>

                {/* Confidence bar */}
                <div className="pt-3 border-t border-slate-100">
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isBest ? 'bg-blue-600' : 'bg-slate-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
