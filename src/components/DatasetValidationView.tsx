import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Search } from 'lucide-react';
import type { ParsedCsvDataset, ParsedCsvRow } from '../shared/types.ts';

interface DatasetValidationViewProps {
  datasetName: string;
  parsedDataset: ParsedCsvDataset;
  activeReviewText: string;
  onSelectReviewForRun: (reviewText: string) => void;
}

type IssueFilter = 'all' | 'issues' | 'valid' | 'duplicates' | 'ratings' | 'dates';

function hasAnyIssue(row: ParsedCsvRow): boolean {
  return (
    row.issues.missingFields.length > 0 ||
    row.issues.isDuplicateId ||
    row.issues.invalidRating ||
    row.issues.dateFormatError
  );
}

export function DatasetValidationView({
  datasetName,
  parsedDataset,
  activeReviewText,
  onSelectReviewForRun,
}: DatasetValidationViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<IssueFilter>('all');

  const { validation, rows } = parsedDataset;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter === 'issues' && !hasAnyIssue(row)) return false;
      if (filter === 'valid' && hasAnyIssue(row)) return false;
      if (filter === 'duplicates' && !row.issues.isDuplicateId) return false;
      if (filter === 'ratings' && !row.issues.invalidRating) return false;
      if (filter === 'dates' && !row.issues.dateFormatError) return false;

      if (!q) return true;
      return (
        row.reviewId.toLowerCase().includes(q) ||
        row.product.toLowerCase().includes(q) ||
        row.reviewText.toLowerCase().includes(q) ||
        row.reviewDate.toLowerCase().includes(q)
      );
    });
  }, [rows, searchQuery, filter]);

  const issueRowCount = useMemo(() => rows.filter(hasAnyIssue).length, [rows]);

  const filterTabs: { id: IssueFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All rows', count: rows.length },
    { id: 'issues', label: 'With issues', count: issueRowCount },
    { id: 'valid', label: 'Clean', count: rows.length - issueRowCount },
    { id: 'duplicates', label: 'Duplicates', count: validation.duplicate_review_ids.length },
    { id: 'ratings', label: 'Rating errors', count: validation.invalid_ratings.length },
    { id: 'dates', label: 'Date errors', count: validation.date_format_errors.length },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dataset Validation Report (Task A)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Row-level schema inspection for <span className="font-mono text-slate-800">{datasetName}</span>. Click any row to load its review text into the classifier.
          </p>
        </div>
      </div>

      {/* Flat hairline metric strip (no nested cards) */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">Total rows</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {validation.total_rows}
          </div>
          <div className="mt-1 text-xs text-slate-500">Parsed records</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Missing fields</div>
          <div
            className={`mt-1 text-2xl font-semibold font-mono tabular-nums ${
              validation.missing_fields.length > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {validation.missing_fields.length}
          </div>
          <div className="mt-1 text-xs font-mono text-slate-600 truncate">
            {validation.missing_fields.length > 0 ? validation.missing_fields.join(', ') : 'None'}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Duplicate IDs</div>
          <div
            className={`mt-1 text-2xl font-semibold font-mono tabular-nums ${
              validation.duplicate_review_ids.length > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {validation.duplicate_review_ids.length}
          </div>
          <div className="mt-1 text-xs font-mono text-slate-600 truncate">
            {validation.duplicate_review_ids.length > 0
              ? validation.duplicate_review_ids.join(', ')
              : 'None'}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Invalid ratings</div>
          <div
            className={`mt-1 text-2xl font-semibold font-mono tabular-nums ${
              validation.invalid_ratings.length > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {validation.invalid_ratings.length}
          </div>
          <div className="mt-1 text-xs font-mono text-slate-600 truncate">
            {validation.invalid_ratings.length > 0 ? validation.invalid_ratings.join(', ') : 'None'}
          </div>
        </div>
        <div className="p-4 col-span-2 sm:col-span-1">
          <div className="text-xs text-slate-500">Date format errors</div>
          <div
            className={`mt-1 text-2xl font-semibold font-mono tabular-nums ${
              validation.date_format_errors.length > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {validation.date_format_errors.length}
          </div>
          <div className="mt-1 text-xs font-mono text-slate-600 truncate">
            {validation.date_format_errors.length > 0
              ? validation.date_format_errors.join(', ')
              : 'None'}
          </div>
        </div>
      </div>

      {/* Filter toolbar + Data Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono tabular-nums text-slate-400 ml-1">{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, product, or text…"
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-md bg-slate-50 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-700">No matching rows found</p>
            <p className="text-xs text-slate-500 mt-1">
              Adjust your active issue filter or search query to inspect dataset records.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4 w-12 font-mono">#</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Review ID</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Product</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Rating</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Review Date</th>
                  <th className="py-2.5 px-4 min-w-[260px]">Review Text</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Validation Status</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRows.map((row) => {
                  const issueLabels: string[] = [];
                  if (row.issues.isDuplicateId) issueLabels.push('Duplicate ID');
                  if (row.issues.missingFields.length > 0) {
                    issueLabels.push(`Missing ${row.issues.missingFields.join(', ')}`);
                  }
                  if (row.issues.invalidRating) issueLabels.push('Invalid rating');
                  if (row.issues.dateFormatError) issueLabels.push('Date != DD-MM-YYYY');

                  const isSelected =
                    row.reviewText.trim().length > 0 &&
                    row.reviewText.trim() === activeReviewText.trim();

                  return (
                    <tr
                      key={`${row.rowIndex}-${row.reviewId}`}
                      className={`transition-colors ${
                        isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-400">
                        {row.rowIndex}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                        <span
                          className={
                            row.issues.isDuplicateId
                              ? 'text-amber-700 font-semibold'
                              : 'text-slate-900 font-medium'
                          }
                        >
                          {row.reviewId || '—'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs whitespace-nowrap">
                        {row.product ? (
                          <span className="text-slate-800">{row.product}</span>
                        ) : (
                          <span className="text-red-700 font-medium">Missing</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span
                          className={
                            row.issues.invalidRating
                              ? 'text-red-700 font-semibold'
                              : 'text-slate-800'
                          }
                        >
                          {row.rating || '—'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                        <span
                          className={
                            row.issues.dateFormatError
                              ? 'text-red-700 font-semibold'
                              : 'text-slate-700'
                          }
                        >
                          {row.reviewDate || '—'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 max-w-md">
                        <p className="line-clamp-2">{row.reviewText || '—'}</p>
                      </td>
                      <td className="py-2.5 px-4 text-xs whitespace-nowrap">
                        {issueLabels.length === 0 ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            {issueLabels.join(' · ')}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!row.reviewText.trim()}
                          onClick={() => onSelectReviewForRun(row.reviewText)}
                          className="text-xs font-medium text-blue-600 hover:text-blue-800 disabled:text-slate-300 transition-colors whitespace-nowrap shrink-0"
                        >
                          {isSelected ? 'Selected' : 'Use review'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
