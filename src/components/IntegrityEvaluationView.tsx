import { AlertTriangle, CheckCircle2, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  INTEGRITY_RUBRIC_CRITERIA,
  INTEGRITY_STRATEGY_SPECS,
} from '../data/integrityPresets.ts';
import {
  ALLOWED_INTEGRITY_INDICATORS,
  type IntegrityClassificationResult,
  type ReviewIntegrityOutput,
  type StrategyKey,
} from '../shared/types.ts';

interface IntegrityEvaluationViewProps {
  output: ReviewIntegrityOutput | null;
  isRunning: boolean;
  onRunEngine: () => void;
}

function getSuspicionClass(level: string): string {
  const s = level.toLowerCase();
  if (s.includes('high')) return 'text-red-700 font-semibold';
  if (s.includes('medium')) return 'text-amber-700 font-semibold';
  return 'text-emerald-700 font-semibold';
}

function getScoreTextClass(score: number): string {
  if (score >= 4) return 'text-emerald-700 font-semibold';
  if (score === 3) return 'text-amber-700 font-semibold';
  return 'text-red-700 font-semibold';
}

function inspectPolicyCompliance(res: IntegrityClassificationResult): {
  ok: boolean;
  notes: string[];
} {
  const notes: string[] = [];
  const fakeRegex = /\bfake\b/i;
  const allowedSet = new Set<string>(ALLOWED_INTEGRITY_INDICATORS);

  if (
    fakeRegex.test(res.suspicion_level) ||
    fakeRegex.test(res.explanation) ||
    res.indicators.some((i) => fakeRegex.test(i))
  ) {
    notes.push('Uses prohibited "fake" wording');
  }

  const outOfVocab = res.indicators.filter((i) => !allowedSet.has(i));
  if (outOfVocab.length > 0) {
    notes.push(`Non-canonical indicator: ${outOfVocab.join(', ')}`);
  }

  if (res.suspicion_level.toLowerCase() === 'high' && !res.human_verification_required) {
    notes.push('High suspicion missing human_verification_required=true');
  }

  return { ok: notes.length === 0, notes };
}

export function IntegrityEvaluationView({
  output,
  isRunning,
  onRunEngine,
}: IntegrityEvaluationViewProps) {
  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Suspicion Classification & Safety Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Running four isolated review integrity classifiers and auditing false-positive safety…
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
          <div className="h-4 bg-slate-200 rounded w-1/3" />
          <div className="h-3 bg-slate-100 rounded w-4/5" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-3 py-2">
                <div className="h-4 bg-slate-200 rounded w-1/2" />
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-3 bg-slate-100 rounded w-5/6" />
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
            Suspicion Classification & Safety Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect suspicion levels, indicators, human-review flags, policy compliance, and 1–5 safety rubric scores across v1–v4.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              No integrity evaluation run yet
            </h2>
            <p className="text-sm text-slate-600">
              Run the Review Integrity Engine to classify the review and rating across v1–v4 and evaluate indicator relevance, grounding, and false-positive risk.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunEngine}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Run Integrity Engine
          </button>
        </div>
      </div>
    );
  }

  const results: Record<StrategyKey, IntegrityClassificationResult> = {
    v1: output.v1_zero_shot,
    v2: output.v2_role_based,
    v3: output.v3_few_shot,
    v4: output.v4_structured,
  };

  const { evaluation, recommendation } = output;

  return (
    <div className="space-y-8">
      {/* Header + Target Review */}
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Suspicion Classification & Safety Rubric (Tasks A & B)
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Safety-focused rubric audit and four-way suspicion outputs for the same review and star rating.
            </p>
          </div>
          <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Safest production choice:{' '}
            <span className="font-semibold text-blue-700">
              {INTEGRITY_STRATEGY_SPECS.find((s) => s.key === recommendation.best_version)?.name}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-slate-500">Evaluated review</div>
            <p className="text-sm text-slate-900 leading-relaxed">“{output.review_text}”</p>
          </div>
          <div className="sm:text-right shrink-0 sm:pl-6 sm:border-l sm:border-slate-100">
            <div className="text-xs text-slate-500">Star rating</div>
            <div className="font-mono tabular-nums text-lg font-semibold text-slate-900">
              {output.rating} / 5
            </div>
          </div>
        </div>
      </div>

      {/* Task B: Safety Rubric Score Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Quality & Safety Rubric Matrix (Task B)
          </h2>
          <span className="text-xs text-slate-500">
            Integer scores 1–5 · Rewards safety & factual grounding
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-52">Rubric Dimension</th>
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => {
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
                {INTEGRITY_RUBRIC_CRITERIA.map((criterion) => (
                  <tr key={criterion.key}>
                    <td className="py-2.5 px-4">
                      <div className="font-mono text-xs font-medium text-slate-800">
                        {criterion.key}
                      </div>
                    </td>
                    {INTEGRITY_STRATEGY_SPECS.map((spec) => {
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
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => {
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
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => {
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
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => {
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

      {/* Task A: Four-Way Suspicion Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Four-Way Suspicion Classifications (Task A)
          </h2>
          <span className="text-xs text-slate-500">
            Includes deterministic safety & vocabulary compliance audit
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-48">Schema Field</th>
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => {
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
                              Safest
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {/* Suspicion Level */}
                <tr>
                  <td className="py-3 px-4 align-top font-mono text-xs font-medium text-slate-800">
                    suspicion_level
                  </td>
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => (
                    <td
                      key={spec.key}
                      className={`py-3 px-4 align-top text-xs ${getSuspicionClass(
                        results[spec.key].suspicion_level
                      )} ${recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''}`}
                    >
                      {results[spec.key].suspicion_level}
                    </td>
                  ))}
                </tr>

                {/* Indicators */}
                <tr>
                  <td className="py-3 px-4 align-top font-mono text-xs font-medium text-slate-800">
                    indicators
                  </td>
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => {
                    const list = results[spec.key].indicators;
                    return (
                      <td
                        key={spec.key}
                        className={`py-3 px-4 align-top text-xs leading-relaxed text-slate-800 ${
                          recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''
                        }`}
                      >
                        {list.length === 0 ? (
                          <span className="text-slate-400">None ([])</span>
                        ) : (
                          list.join(' · ')
                        )}
                      </td>
                    );
                  })}
                </tr>

                {/* Human Verification Required */}
                <tr>
                  <td className="py-3 px-4 align-top font-mono text-xs font-medium text-slate-800">
                    human_verification_required
                  </td>
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => {
                    const required = results[spec.key].human_verification_required;
                    return (
                      <td
                        key={spec.key}
                        className={`py-3 px-4 align-top font-mono text-xs ${
                          required ? 'text-amber-700 font-semibold' : 'text-slate-600'
                        } ${recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''}`}
                      >
                        {required ? 'true (Queue for review)' : 'false (Auto-clear)'}
                      </td>
                    );
                  })}
                </tr>

                {/* Confidence */}
                <tr>
                  <td className="py-3 px-4 align-top font-mono text-xs font-medium text-slate-800">
                    confidence
                  </td>
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => {
                    const conf = results[spec.key].confidence;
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

                {/* Explanation */}
                <tr>
                  <td className="py-3.5 px-4 align-top font-mono text-xs font-medium text-slate-800">
                    explanation
                  </td>
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => (
                    <td
                      key={spec.key}
                      className={`py-3.5 px-4 align-top text-xs leading-relaxed text-slate-700 ${
                        recommendation.best_version === spec.key ? 'bg-blue-50/25' : ''
                      }`}
                    >
                      {results[spec.key].explanation}
                    </td>
                  ))}
                </tr>

                {/* Deterministic Safety Policy Verification */}
                <tr className="bg-slate-50/50">
                  <td className="py-3.5 px-4 align-top">
                    <div className="text-xs font-semibold text-slate-800">Policy check</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      No “fake” · Closed vocab · HVR
                    </div>
                  </td>
                  {INTEGRITY_STRATEGY_SPECS.map((spec) => {
                    const check = inspectPolicyCompliance(results[spec.key]);
                    return (
                      <td
                        key={spec.key}
                        className={`py-3.5 px-4 align-top text-xs ${
                          recommendation.best_version === spec.key ? 'bg-blue-50/35' : ''
                        }`}
                      >
                        {check.ok ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            Policy compliant
                          </span>
                        ) : (
                          <div className="space-y-1 text-amber-800">
                            <div className="inline-flex items-center gap-1.5 font-medium">
                              <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-amber-700" />
                              Rule deviation
                            </div>
                            <ul className="text-[11px] leading-relaxed text-slate-600">
                              {check.notes.map((n, i) => (
                                <li key={i}>• {n}</li>
                              ))}
                            </ul>
                          </div>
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
    </div>
  );
}
