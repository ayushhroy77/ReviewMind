import { AlertTriangle, CheckCircle2, Play } from 'lucide-react';
import {
  COMPETITOR_RUBRIC_CRITERIA,
  COMPETITOR_STRATEGY_SPECS,
} from '../data/competitorPresets.ts';
import {
  ALLOWED_COMPETITOR_WINNERS,
  type CompetitorComparisonResult,
  type CompetitorEngineOutput,
  type StrategyKey,
} from '../shared/types.ts';

interface CompetitorEvaluationViewProps {
  output: CompetitorEngineOutput | null;
  isRunning: boolean;
  onRunEngine: () => void;
}

function getScoreTextClass(score: number): string {
  if (score >= 4) return 'text-emerald-700 font-semibold';
  if (score === 3) return 'text-amber-700 font-semibold';
  return 'text-red-700 font-semibold';
}

function getWinnerTextClass(winner: string): string {
  const w = winner.trim().toLowerCase();
  if (w === 'product a') return 'text-blue-700 font-semibold';
  if (w === 'product b') return 'text-emerald-700 font-semibold';
  if (w === 'tie') return 'text-slate-700 font-medium';
  if (w === 'insufficient data') return 'text-amber-700 font-medium';
  return 'text-red-700 font-medium';
}

function isMissingVerdict(text: string): boolean {
  const s = text.trim().toLowerCase();
  return (
    !s ||
    s === 'not mentioned' ||
    s === 'insufficient data' ||
    s === 'no data' ||
    s === 'n/a' ||
    s === 'none' ||
    s === 'unknown' ||
    s.includes('not mentioned') ||
    s.includes('insufficient data')
  );
}

function checkMissingDataCompliance(res: CompetitorComparisonResult): {
  ok: boolean;
  message: string;
} {
  const allowedSet = new Set<string>(ALLOWED_COMPETITOR_WINNERS);
  let guessedCount = 0;
  let invalidLabelCount = 0;

  for (const row of res.comparison_table) {
    if (!allowedSet.has(row.winner)) invalidLabelCount++;
    if (
      (isMissingVerdict(row.product_a_verdict) || isMissingVerdict(row.product_b_verdict)) &&
      row.winner !== 'Insufficient Data'
    ) {
      guessedCount++;
    }
  }

  if (guessedCount > 0) {
    return {
      ok: false,
      message: `Guessed winner on ${guessedCount} missing-data ${guessedCount === 1 ? 'row' : 'rows'}`,
    };
  }
  if (invalidLabelCount > 0) {
    return {
      ok: false,
      message: `${invalidLabelCount} non-canonical winner ${invalidLabelCount === 1 ? 'label' : 'labels'}`,
    };
  }
  return { ok: true, message: 'Missing-data rules honored' };
}

export function CompetitorEvaluationView({
  output,
  isRunning,
  onRunEngine,
}: CompetitorEvaluationViewProps) {
  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Comparison Tables & Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Comparing Product A vs Product B across four isolated strategies and auditing evidence fidelity…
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
                <div className="h-16 bg-slate-100 rounded w-full" />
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
            Comparison Tables & Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect four-way feature comparison tables, missing-data compliance, and 1–5 evidence fidelity rubric scores.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              No competitor comparison run yet
            </h2>
            <p className="text-sm text-slate-600">
              Run the ReviewMind Competitor Engine to compare Product A and Product B across v1–v4 and audit every feature verdict against supplied evidence.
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

  const results: Record<StrategyKey, CompetitorComparisonResult> = {
    v1: output.v1_zero_shot,
    v2: output.v2_role_based,
    v3: output.v3_few_shot,
    v4: output.v4_structured,
  };

  const { evaluation, recommendation } = output;

  return (
    <div className="space-y-8">
      {/* Header + Matchup Strip */}
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Comparison Tables & Rubric (Tasks A & B)
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Head-to-head matchup: <span className="font-semibold text-slate-900">{output.product_a}</span> (Product A) vs{' '}
              <span className="font-semibold text-slate-900">{output.product_b}</span> (Product B).
            </p>
          </div>
          <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Production pick:{' '}
            <span className="font-semibold text-blue-700">
              {COMPETITOR_STRATEGY_SPECS.find((s) => s.key === recommendation.best_version)?.name}
            </span>
          </div>
        </div>
      </div>

      {/* Task B: Rubric Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Comparison Quality Rubric Matrix (Task B)
          </h2>
          <span className="text-xs text-slate-500">
            Integer scores 1–5 · Rewards evidence fidelity over fluency
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-52">Rubric Dimension</th>
                  {COMPETITOR_STRATEGY_SPECS.map((spec) => {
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
                {COMPETITOR_RUBRIC_CRITERIA.map((criterion) => (
                  <tr key={criterion.key}>
                    <td className="py-2.5 px-4">
                      <div className="font-mono text-xs font-medium text-slate-800">
                        {criterion.key}
                      </div>
                    </td>
                    {COMPETITOR_STRATEGY_SPECS.map((spec) => {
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
                  {COMPETITOR_STRATEGY_SPECS.map((spec) => {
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
                  {COMPETITOR_STRATEGY_SPECS.map((spec) => {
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

                {/* Major Issues */}
                <tr>
                  <td className="py-3 px-4 align-top">
                    <div className="font-mono text-xs font-medium text-slate-800">
                      major_issues
                    </div>
                  </td>
                  {COMPETITOR_STRATEGY_SPECS.map((spec) => {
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

      {/* Task A: Four-Way Comparison Tables */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Four-Way Feature Comparison Tables (Task A)
          </h2>
          <span className="text-xs text-slate-500">
            Live verification flags any winner guessed despite missing data
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {COMPETITOR_STRATEGY_SPECS.map((spec) => {
            const res = results[spec.key];
            const rubric = evaluation[spec.key];
            const isBest = recommendation.best_version === spec.key;
            const pct = Math.round(res.confidence * 100);
            const compliance = checkMissingDataCompliance(res);

            return (
              <article
                key={spec.key}
                className={`bg-white border rounded-lg p-5 flex flex-col justify-between gap-4 ${
                  isBest ? 'border-blue-300' : 'border-slate-200'
                }`}
              >
                <div className="space-y-4">
                  {/* Card header */}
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
                        <span>{res.comparison_table.length} features</span>
                        <span aria-hidden="true">·</span>
                        <span className={compliance.ok ? 'text-emerald-700' : 'text-red-700'}>
                          {compliance.message}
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

                  {/* Feature Table */}
                  <div className="overflow-x-auto -mx-1 px-1">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                          <th className="py-2 pr-3">Feature</th>
                          <th className="py-2 px-2">{output.product_a}</th>
                          <th className="py-2 px-2">{output.product_b}</th>
                          <th className="py-2 pl-2 text-right whitespace-nowrap">Winner</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {res.comparison_table.map((row, idx) => (
                          <tr key={`${spec.key}-${idx}`}>
                            <td className="py-2 pr-3 font-medium text-slate-900 align-top">
                              {row.feature}
                            </td>
                            <td className="py-2 px-2 text-slate-700 align-top">
                              {row.product_a_verdict}
                            </td>
                            <td className="py-2 px-2 text-slate-700 align-top">
                              {row.product_b_verdict}
                            </td>
                            <td
                              className={`py-2 pl-2 text-right whitespace-nowrap align-top ${getWinnerTextClass(
                                row.winner
                              )}`}
                            >
                              {row.winner}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary */}
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <div className="text-[11px] font-mono text-slate-400">summary</div>
                    <p className="text-xs leading-relaxed text-slate-700">{res.summary || '—'}</p>
                  </div>
                </div>

                {/* Confidence bar */}
                <div className="pt-2 border-t border-slate-100">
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
