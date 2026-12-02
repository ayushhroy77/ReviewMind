import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Play,
  Upload,
} from 'lucide-react';
import {
  DATASET_PRESETS,
  REVIEW_ARCHETYPES,
  STRATEGY_SPECS,
} from '../data/sampleDatasets.ts';
import type { ParsedCsvDataset, StrategyKey } from '../shared/types.ts';

interface IngestionWorkspaceProps {
  datasetName: string;
  csvContent: string;
  parsedDataset: ParsedCsvDataset;
  reviewText: string;
  isRunning: boolean;
  onCsvChange: (csv: string, name: string) => void;
  onReviewTextChange: (text: string) => void;
  onRunEngine: () => void;
  onOpenValidation: () => void;
}

export function IngestionWorkspace({
  datasetName,
  csvContent,
  parsedDataset,
  reviewText,
  isRunning,
  onCsvChange,
  onReviewTextChange,
  onRunEngine,
  onOpenValidation,
}: IngestionWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [csvMode, setCsvMode] = useState<'summary' | 'editor'>('summary');
  const [selectedStrategyTab, setSelectedStrategyTab] = useState<StrategyKey>('v4');

  const { validation, rows } = parsedDataset;
  const totalAnomalies =
    validation.missing_fields.length +
    validation.duplicate_review_ids.length +
    validation.invalid_ratings.length +
    validation.date_format_errors.length;

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      onCsvChange(content, file.name);
    };
    reader.readAsText(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleDownloadCsv = () => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = datasetName.endsWith('.csv') ? datasetName : `${datasetName}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeSpec =
    STRATEGY_SPECS.find((s) => s.key === selectedStrategyTab) ?? STRATEGY_SPECS[3];

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 text-balance">
            Ingestion & Strategy Workbench
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Validate a review CSV dataset and execute four isolated prompt classification strategies
            simultaneously to produce one strict JSON evaluation report.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap shrink-0">
          <span>4 parallel strategies</span>
          <span aria-hidden="true">·</span>
          <span>Strict JSON output</span>
        </div>
      </div>

      {/* Two-column stretched workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Task A CSV Dataset Panel */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  01. Review Dataset (Task A)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {datasetName} · <span className="font-mono tabular-nums">{validation.total_rows}</span> rows parsed
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md shrink-0">
                <button
                  type="button"
                  onClick={() => setCsvMode('summary')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    csvMode === 'summary'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Summary
                </button>
                <button
                  type="button"
                  onClick={() => setCsvMode('editor')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    csvMode === 'editor'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Raw CSV
                </button>
              </div>
            </div>

            {/* Preset loader + Upload dropzone */}
            <div className="flex flex-wrap items-center gap-2">
              {DATASET_PRESETS.map((preset) => {
                const isSelected = datasetName === preset.filename;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onCsvChange(preset.csv, preset.filename);
                      onReviewTextChange(preset.defaultReview);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>

            {csvMode === 'summary' ? (
              <div className="space-y-5">
                {/* Dropzone */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`border border-dashed rounded-md p-5 transition-colors ${
                    isDragging
                      ? 'border-blue-500 bg-blue-50/50'
                      : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <FileSpreadsheet className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          Upload custom review CSV
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Expected columns: ReviewID, Product, Rating (1–5), ReviewDate (DD-MM-YYYY), ReviewText
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Browse CSV
                    </button>
                  </div>
                </div>

                {/* Live deterministic Task A validation table */}
                <div className="border-t border-slate-200 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-slate-700">
                      Live Dataset Hygiene Audit
                    </span>
                    {totalAnomalies === 0 ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Schema clean
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span className="font-mono tabular-nums">{totalAnomalies}</span> anomalies detected
                      </span>
                    )}
                  </div>

                  <dl className="divide-y divide-slate-100 text-sm">
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-600">Total rows</dt>
                      <dd className="font-mono tabular-nums font-medium text-slate-900">
                        {validation.total_rows}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-600">Missing fields</dt>
                      <dd className="font-mono tabular-nums text-xs text-right">
                        {validation.missing_fields.length > 0 ? (
                          <span className="text-red-700 font-medium">
                            {validation.missing_fields.join(', ')}
                          </span>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-600">Duplicate review IDs</dt>
                      <dd className="font-mono tabular-nums text-xs text-right">
                        {validation.duplicate_review_ids.length > 0 ? (
                          <span className="text-amber-700 font-medium">
                            {validation.duplicate_review_ids.join(', ')}
                          </span>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-600">Invalid ratings (not 1–5)</dt>
                      <dd className="font-mono tabular-nums text-xs text-right">
                        {validation.invalid_ratings.length > 0 ? (
                          <span className="text-red-700 font-medium">
                            {validation.invalid_ratings.join(', ')}
                          </span>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-slate-600">Date format errors (DD-MM-YYYY)</dt>
                      <dd className="font-mono tabular-nums text-xs text-right">
                        {validation.date_format_errors.length > 0 ? (
                          <span className="text-red-700 font-medium">
                            {validation.date_format_errors.join(', ')}
                          </span>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <label htmlFor="raw-csv-input" className="sr-only">
                  Raw CSV Dataset Content
                </label>
                <textarea
                  id="raw-csv-input"
                  value={csvContent}
                  onChange={(e) => onCsvChange(e.target.value, datasetName)}
                  rows={12}
                  spellCheck={false}
                  className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-xs leading-relaxed text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  placeholder="ReviewID,Product,Rating,ReviewDate,ReviewText"
                />
                <p className="text-xs text-slate-500">
                  Edits validate immediately against Task A rules and feed directly into the strict JSON output.
                </p>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onOpenValidation}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              Inspect all {validation.total_rows} rows
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Right: Task B Sample Review + 4-Strategy Inspector */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  02. Target Review & Prompt Strategies (Tasks B–D)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a dataset row or enter custom review text to run all four strategies simultaneously.
                </p>
              </div>
            </div>

            {/* Pick a row directly from loaded CSV */}
            {rows.length > 0 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="dataset-row-picker"
                  className="block text-xs font-medium text-slate-700"
                >
                  Pick review from uploaded dataset
                </label>
                <select
                  id="dataset-row-picker"
                  value={
                    rows.find((r) => r.reviewText === reviewText)?.rowIndex.toString() ?? ''
                  }
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    const found = rows.find((r) => r.rowIndex === idx);
                    if (found && found.reviewText) {
                      onReviewTextChange(found.reviewText);
                    }
                  }}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                >
                  <option value="">Custom review text…</option>
                  {rows.map((row) => (
                    <option key={`${row.rowIndex}-${row.reviewId}`} value={row.rowIndex}>
                      {row.reviewId || `Row ${row.rowIndex}`} · {row.product || 'Missing product'} (★{row.rating || '?'}) —{' '}
                      {row.reviewText.slice(0, 62)}
                      {row.reviewText.length > 62 ? '…' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Target review textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="target-review-text"
                  className="block text-xs font-medium text-slate-700"
                >
                  Review text to classify
                </label>
                <span className="font-mono tabular-nums text-xs text-slate-400">
                  {reviewText.trim().length} chars
                </span>
              </div>
              <textarea
                id="target-review-text"
                value={reviewText}
                onChange={(e) => onReviewTextChange(e.target.value)}
                rows={4}
                placeholder="Paste or type a customer review to evaluate across v1–v4…"
                className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            {/* Quick edge-case archetype buttons */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-500">
                Or test an edge-case archetype
              </span>
              <div className="grid grid-cols-2 gap-2">
                {REVIEW_ARCHETYPES.map((arch) => {
                  const isActive = reviewText.trim() === arch.text.trim();
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => onReviewTextChange(arch.text)}
                      className={`text-left px-3 py-2 rounded-md border transition-colors ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-xs font-medium text-slate-900 truncate">
                        {arch.label}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {arch.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Strategy Specification Preview */}
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Prompt Strategy Specification
                </span>
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                  {STRATEGY_SPECS.map((spec) => (
                    <button
                      key={spec.key}
                      type="button"
                      onClick={() => setSelectedStrategyTab(spec.key)}
                      className={`px-2 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                        selectedStrategyTab === spec.key
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {spec.shortName}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">{activeSpec.name}:</span>{' '}
                  {activeSpec.summary}
                </p>
                <pre className="whitespace-pre-wrap rounded-md bg-slate-50 border border-slate-200 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-700">
                  {activeSpec.promptPreview}
                </pre>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              Runs Task A validation + 4 isolated Gemini calls + Task C/D audit.
            </span>
            <button
              type="button"
              onClick={onRunEngine}
              disabled={isRunning || !reviewText.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              {isRunning ? 'Running Engine…' : 'Run Ingestion Engine'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
