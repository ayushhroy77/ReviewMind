import { AlertTriangle, CheckCircle2, Play } from 'lucide-react';
import { ASPECT_STRATEGY_SPECS, RUBRIC_CRITERIA } from '../data/aspectPresets.ts';
import type {
  AspectExtractionResult,
  AspectSentimentOutput,
  StrategyKey,
} from '../shared/types.ts';

interface AspectExtractionViewProps {
  output: AspectSentimentOutput | null;
  isRunning: boolean;
  onRunEngine: () => void;
}

function getSentimentTextClass(sentiment: string): string {
  const s = sentiment.toLowerCase();
  if (s.includes('negative')) return 'text-red-700 font-medium';
  if (s.includes('positive')) return 'text-emerald-700 font-medium';
  if (s.includes('mixed')) return 'text-amber-700 font-medium';
  return 'text-slate-600 font-medium';
}

function getScoreTextClass(score: number): string {
  if (score >= 4) return 'text-emerald-700 font-semibold';
  if (score === 3) return 'text-amber-700 font-semibold';
  return 'text-red-700 font-semibold';
}

function verifyEvidenceGrounding(
  reviewText: string,
  aspect: string,
  evidence: string
): { label: string; ok: boolean } {
  if (aspect === 'Unknown' && evidence === '') {
    return { label: 'Unknown fallback', ok: true };
  }
  if (!evidence) {
    return { label: 'Missing evidence', ok: false };
  }
  if (reviewText.includes(evidence)) {
    return { label: 'Exact substring', ok: true };
  }
  if (reviewText.toLowerCase().includes(evidence.toLowerCase())) {
    return { label: 'Case mismatch', ok: false };
  }
  return { label: 'Not verbatim', ok: false };
}

export function AspectExtractionView({
  output,
  isRunning,
  onRunEngine,
}: AspectExtractionViewProps) {
  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Extraction & Quality Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Extracting aspects across v1–v4 in parallel and scoring factual grounding against the 1–5 rubric…
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 animate-pulse">
          <div className="h-4 bg-slate-200 rounded w-1/3" />
          <div className="h-3 bg-slate-100 rounded w-4/5" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-3 py-2">
                <div className="h-4 bg-slate-200 rounded w-1/3" />
                <div className="h-3 bg-slate-100 rounded w-full" />
                <div className="h-3 bg-slate-100 rounded w-5/6" />
                <div className="h-3 bg-slate-100 rounded w-2/3" />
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
            Extraction & Quality Rubric (Tasks A & B)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect extracted aspects, verbatim evidence verification, and 1–5 integer rubric scores across v1–v4.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">
              No aspect extraction run yet
            </h2>
            <p className="text-sm text-slate-600">
              Run the Aspect Sentiment Engine to extract product aspects across all four prompt strategies and score each version on coverage, evidence fidelity, sentiment accuracy, and schema adherence.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunEngine}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            Run Aspect Engine
          </button>
        </div>
      </div>
    );
  }

  const extractions: Record<StrategyKey, AspectExtractionResult> = {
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
              Extraction & Quality Rubric (Tasks A & B)
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Factual grounding evaluation and side-by-side extracted aspects with deterministic substring checks.
            </p>
          </div>
          <div className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Production pick:{' '}
            <span className="font-semibold text-blue-700">
              {ASPECT_STRATEGY_SPECS.find((s) => s.key === recommendation.best_version)?.name}
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg px-5 py-4">
          <div className="text-xs font-medium text-slate-500 mb-1">Evaluated review text</div>
          <p className="text-sm text-slate-900 leading-relaxed">“{output.review_text}”</p>
        </div>
      </div>

      {/* Task B: Rubric Score Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Rubric Evaluation Matrix (Task B)
          </h2>
          <span className="text-xs text-slate-500">
            Integer scores 1–5 · Grounding over fluency
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4 w-52">Rubric Dimension</th>
                  {ASPECT_STRATEGY_SPECS.map((spec) => {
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
                {RUBRIC_CRITERIA.map((criterion) => (
                  <tr key={criterion.key}>
                    <td className="py-2.5 px-4">
                      <div className="font-mono text-xs font-medium text-slate-800">
                        {criterion.key}
                      </div>
                    </td>
                    {ASPECT_STRATEGY_SPECS.map((spec) => {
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

                {/* Overall score */}
                <tr className="bg-slate-50/60">
                  <td className="py-3 px-4">
                    <div className="font-mono text-xs font-semibold text-slate-900">overall</div>
                  </td>
                  {ASPECT_STRATEGY_SPECS.map((spec) => {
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
                  {ASPECT_STRATEGY_SPECS.map((spec) => {
                    const verdict = evaluation[spec.key].verdict;
                    const isPass = verdict === 'pass';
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
                  {ASPECT_STRATEGY_SPECS.map((spec) => {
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

      {/* Task A: Extracted Aspects per Strategy */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">
            Four-Way Extracted Aspects & Substring Verification (Task A)
          </h2>
          <span className="text-xs text-slate-500">
            Live substring match verified against exact review text
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {ASPECT_STRATEGY_SPECS.map((spec) => {
            const result = extractions[spec.key];
            const rubric = evaluation[spec.key];
            const isBest = recommendation.best_version === spec.key;
            const pct = Math.round(result.confidence * 100);

            return (
              <div
                key={spec.key}
                className={`bg-white border rounded-lg p-5 flex flex-col justify-between gap-4 ${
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
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span>
                          Overall:{' '}
                          <span className={getSentimentTextClass(result.overall_sentiment)}>
                            {result.overall_sentiment}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {result.aspects.length}{' '}
                          {result.aspects.length === 1 ? 'aspect' : 'aspects'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Rubric {rubric.overall}/5
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-slate-400">Confidence</div>
                      <div className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {result.confidence.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Extracted aspect rows */}
                  {result.aspects.length === 0 ? (
                    <p className="text-xs text-slate-500 italic py-2">
                      No aspects returned by this strategy.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {result.aspects.map((item, idx) => {
                        const grounding = verifyEvidenceGrounding(
                          output.review_text,
                          item.aspect,
                          item.evidence
                        );

                        return (
                          <div key={`${spec.key}-${idx}`} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                            <div className="flex items-center justify-between gap-3 text-xs">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-slate-900 truncate">
                                  {item.aspect}
                                </span>
                                <span className="text-slate-300" aria-hidden="true">
                                  ·
                                </span>
                                <span className={getSentimentTextClass(item.sentiment)}>
                                  {item.sentiment}
                                </span>
                              </div>
                              <span
                                className={`font-mono text-[11px] whitespace-nowrap shrink-0 ${
                                  grounding.ok ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {grounding.label}
                              </span>
                            </div>
                            <p className="font-mono text-xs text-slate-600 leading-relaxed">
                              {item.evidence ? `“${item.evidence}”` : '"" (empty evidence)'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Confidence bar footer */}
                <div className="pt-3 border-t border-slate-100 space-y-1.5">
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isBest ? 'bg-blue-600' : 'bg-slate-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
