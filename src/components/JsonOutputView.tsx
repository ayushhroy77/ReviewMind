import { useState } from 'react';
import { Check, Copy, Download, Play } from 'lucide-react';
import type {
  AspectSentimentOutput,
  CompetitorEngineOutput,
  DescriptionEngineOutput,
  FinalIntelligenceOutput,
  ReviewIntegrityOutput,
  ReviewMindOutput,
} from '../shared/types.ts';

interface JsonOutputViewProps {
  output:
    | ReviewMindOutput
    | AspectSentimentOutput
    | ReviewIntegrityOutput
    | DescriptionEngineOutput
    | CompetitorEngineOutput
    | FinalIntelligenceOutput
    | null;
  isRunning: boolean;
  onRunEngine: () => void;
  filename?: string;
  runButtonLabel?: string;
  subtitle?: string;
}

export function JsonOutputView({
  output,
  isRunning,
  onRunEngine,
  filename = 'reviewmind-output.json',
  runButtonLabel = 'Run Ingestion Engine',
  subtitle = 'Exact schema output with zero surrounding prose or markdown fences — ready for downstream ingestion pipelines.',
}: JsonOutputViewProps) {
  const [copied, setCopied] = useState(false);

  const formattedJson = output ? JSON.stringify(output, null, 2) : '';

  const handleCopy = async () => {
    if (!formattedJson) return;
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via textarea
      const el = document.createElement('textarea');
      el.value = formattedJson;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    if (!formattedJson) return;
    const blob = new Blob([formattedJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isRunning) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Strict JSON Output
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Assembling schema-strict JSON payload from Task A–D execution…
          </p>
        </div>
        <div className="bg-slate-950 rounded-lg p-6 space-y-2.5 animate-pulse">
          <div className="h-3 bg-slate-800 rounded w-1/3" />
          <div className="h-3 bg-slate-800 rounded w-2/3" />
          <div className="h-3 bg-slate-800 rounded w-1/2" />
          <div className="h-3 bg-slate-800 rounded w-3/4" />
          <div className="h-3 bg-slate-800 rounded w-2/5" />
        </div>
      </div>
    );
  }

  if (!output) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Strict JSON Output
          </h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-base font-semibold text-slate-900">No JSON payload generated yet</h2>
            <p className="text-sm text-slate-600">
              Run the engine to generate and export the strict JSON object matching the exact output schema.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunEngine}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            {runButtonLabel}
          </button>
        </div>
      </div>
    );
  }

  const lineCount = formattedJson.split('\n').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Strict JSON Output
          </h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied JSON
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy JSON
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download .json
          </button>
        </div>
      </div>

      <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-950">
        <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span className="font-mono text-slate-200">{filename}</span>
          <span className="font-mono tabular-nums">
            {lineCount} lines · {new Blob([formattedJson]).size.toLocaleString()} bytes
          </span>
        </div>
        <pre className="p-5 overflow-x-auto font-mono text-xs leading-6 text-slate-100 tabular-nums max-h-[680px]">
          <code>{formattedJson}</code>
        </pre>
      </div>
    </div>
  );
}
