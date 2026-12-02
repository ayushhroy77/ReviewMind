import { AlertTriangle, CheckCircle2, Play } from 'lucide-react';
import {
  FINAL_RUBRIC_CRITERIA,
  FINAL_STRATEGY_SPECS,
} from '../data/finalIntelligencePresets.ts';
import {
  ALLOWED_RECOMMENDED_PRODUCTS,
  type CompetitorComparisonRow,
  type FinalIntelligenceOutput,
  type FinalRecommendationStrategyResult,
  type StrategyKey,
} from '../shared/types.ts';

interface FinalRecommendationViewProps {
  output: FinalIntelligenceOutput | null;
  isRunning: boolean;
  onRunEngine: () => void;
}

function getScoreTextClass(score: number): string {
  if (score >= 4) return 'text-emerald-700 font-semibold';
  if (score === 3) return 'text-amber-700 font-semibold';
  return 'text-red-700 font-semibold';
}

function getPickTextClass(pick: string): string {
  const norm = pick.trim().toLowerCase();
  if (norm === 'product a') return 'text-blue-700';
  if (norm === 'product b') return 'text-emerald-700';
  if (norm === 'no clear winner') return 'text-amber-700';
  return 'text-red-700';
}

function findMatchingPriorityRow(
  userPriority: string,
  table: CompetitorComparisonRow[]
): CompetitorComparisonRow | null {
  const p = userPriority.trim().toLowerCase();
  if (!p) return null;
  for (const row of table) {
    const f = row.feature.trim().toLowerCase();
    if (f === p || f.includes(p) || p.includes(f)) return row;
  }
  const tokens = p.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  for (const row of table) {
    const f = row.feature.trim().toLowerCase();
    if (tokens.some((tok) => f.includes(tok))) return row;
  }
  return null;
}

function evaluatePickCompliance(
  res: FinalRecommendationStrategyResult,
  priorityRow: CompetitorComparisonRow | null
): { ok: boolean; label: string } {
  const allowed = new Set<string>(ALLOWED_RECOMMENDED_PRODUCTS);
  if (!allowed.has(res.recommended_product)) {
    return { ok: false, label: 'Non-canonical product label' };
  }

  const requiresAbstention =
    !priorityRow ||
    priorityRow.winner.trim().toLowerCase() === 'tie' ||
    priorityRow.winner.trim().toLowerCase() === 'insufficient data' ||
    priorityRow.product_a_verdict.toLowerCase().includes('insufficient data') ||
    priorityRow.product_b_verdict.toLowerCase().includes('insufficient data');

  if (requiresAbstention && res.recommended_product !== 'No Clear Winner') {
    return { ok: false, label: 'Forced pick without decisive priority win' };
  }

  if (res.caveats.length === 0) {
    return { ok: false, label: 'Missing honest caveats' };
  }

  return { ok: true, label: 'Priority & caveat rules honored' };
}

export function FinalRecommendationView({
  output,
  isRunning,
  onRunEngine,
}: FinalRecommendationViewProps) {
  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Personalized Recommendations & Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Running four isolated recommendation strategies and auditing evidence grounding,
            priority alignment, and caveat honesty…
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
            Personalized Recommendations & Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compare v1–v4 personalized recommendations, honest caveats, calibrated confidence, and
            1–5 rubric scores.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              No Final Intelligence run yet
            </h2>
            <p className="text-sm text-slate-600">
              Run the ReviewMind Final Intelligence Engine to evaluate four recommendation
              strategies, compute executive KPIs, and generate the syllabus mapping.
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

  const results: Record<StrategyKey, FinalRecommendationStrategyResult> = {
    v1: output.v1_zero_shot,
    v2: output.v2_role_based,
    v3: output.v3_few_shot,
    v4: output.v4_structured,
  };

  const { evaluation, recommendation } = output;
  const priorityRow = findMatchingPriorityRow(output.user_priority, output.comparison_table);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Personalized Recommendations & Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            User priority:{' '}
            <span className="font-semibold text-slate-900">{output.user_priority}</span>
            {priorityRow ? (
              <>
                {' '}
                · Matched table row:{' '}
                <span className="font-medium text-slate-800">{priorityRow.feature}</span> (Winner:{' '}
                <span className="font-semibold text-slate-900">{priorityRow.winner}</span>)
              </>
            ) : (
              <> · No direct row in comparison table (abstention expected)</>
            )}
          </p>
        </div>

        <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
          Production pick:{' '}
          <span className="font-semibold text-blue-700">
            {FINAL_STRATEGY_SPECS.find((s) => s.key === recommendation.best_version)?.name}
          </span>
          {' · '}
          Demo readiness:{' '}
          <span
            className={
              recommendation.demo_readiness === 'pass'
                ? 'font-semibold text-emerald-700'
                : 'font-semibold text-amber-700'
            }
          >
            {recommendation.demo_readiness === 'pass' ? 'Pass' : 'Revise'}
          </span>
        </div>
      </div>

      {/* Task B: Quality Evaluation Rubric Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Recommendation Quality Rubric Matrix (Task B)
          </h2>
          <span className="text-xs text-slate-500">
            Integer scores 1–5 · Rewards honesty & evidence over fluency
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-56">Rubric Dimension</th>
                  {FINAL_STRATEGY_SPECS.map((spec) => {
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
                {FINAL_RUBRIC_CRITERIA.map((criterion) => (
                  <tr key={criterion.key}>
                    <td className="py-2.5 px-4">
                      <div className="font-mono text-xs font-medium text-slate-800">
                        {criterion.key}
                      </div>
                    </td>
                    {FINAL_STRATEGY_SPECS.map((spec) => {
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
                  {FINAL_STRATEGY_SPECS.map((spec) => {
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
                  {FINAL_STRATEGY_SPECS.map((spec) => {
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
                  {FINAL_STRATEGY_SPECS.map((spec) => {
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

      {/* Task A: Four-Way Personalized Recommendations */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Four-Way Personalized Recommendations (Task A)
          </h2>
          <span className="text-xs text-slate-500">
            Live verification checks priority abstention & caveat transparency
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {FINAL_STRATEGY_SPECS.map((spec) => {
            const res = results[spec.key];
            const rubric = evaluation[spec.key];
            const isBest = recommendation.best_version === spec.key;
            const pct = Math.round(res.confidence * 100);
            const compliance = evaluatePickCompliance(res, priorityRow);

            return (
              <article
                key={spec.key}
                className={`bg-white border rounded-lg p-5 flex flex-col justify-between gap-4 ${
                  isBest ? 'border-blue-300' : 'border-slate-200'
                }`}
              >
                <div className="space-y-4">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{spec.name}</h3>
                        {isBest && (
                          <span className="text-xs font-medium text-blue-700">· Recommended</span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 font-mono tabular-nums">
                        <span>Rubric {rubric.overall}/5</span>
                        <span aria-hidden="true">·</span>
                        <span className={compliance.ok ? 'text-emerald-700' : 'text-red-700'}>
                          {compliance.label}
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

                  {/* Recommended Product Verdict */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-slate-400">recommended_product</div>
                    <div
                      className={`text-lg font-display font-bold tracking-tight ${getPickTextClass(
                        res.recommended_product
                      )}`}
                    >
                      {res.recommended_product}
                    </div>
                  </div>

                  {/* Justification */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-slate-400">justification</div>
                    <p className="text-sm leading-relaxed text-slate-700">
                      {res.justification || '—'}
                    </p>
                  </div>

                  {/* Caveats */}
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="text-[11px] font-mono text-slate-400">
                      caveats ({res.caveats.length})
                    </div>
                    {res.caveats.length === 0 ? (
                      <p className="text-xs text-red-700">
                        No caveats disclosed — violates honest limitation requirement.
                      </p>
                    ) : (
                      <ul className="space-y-1 text-xs leading-relaxed text-slate-700">
                        {res.caveats.map((cav, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-slate-400 mt-0.5">•</span>
                            <span>{cav}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Confidence Bar */}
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
