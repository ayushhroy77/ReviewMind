import type { DatasetValidation, ParsedCsvDataset, ParsedCsvRow } from './types.ts';

/**
 * RFC 4180 compliant CSV parser supporting quoted fields, embedded commas,
 * escaped quotes (""), and CRLF/LF newlines.
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ''));
}

function normalizeHeader(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findHeaderKey(headers: string[], candidates: string[]): string | null {
  const normalizedMap = new Map<string, string>();
  for (const h of headers) {
    normalizedMap.set(normalizeHeader(h), h);
  }
  for (const candidate of candidates) {
    const match = normalizedMap.get(normalizeHeader(candidate));
    if (match) return match;
  }
  return null;
}

/**
 * Validates strict DD-MM-YYYY date format and calendar validity.
 */
export function isValidDDMMYYYY(value: string): boolean {
  const trimmed = value.trim();
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(trimmed);
  if (!match) return false;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return false;
  }

  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Validates Rating is a numeric value between 1 and 5 inclusive (integer 1-5).
 */
export function isValidRating(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return false;
  const num = Number(trimmed);
  return Number.isInteger(num) && num >= 1 && num <= 5;
}

export function validateReviewCsv(csvText: string): ParsedCsvDataset {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length === 0) {
    return {
      headers: [],
      rows: [],
      validation: {
        total_rows: 0,
        missing_fields: [],
        duplicate_review_ids: [],
        invalid_ratings: [],
        date_format_errors: [],
      },
    };
  }

  const headers = matrix[0].map((h) => h.trim());
  const dataRows = matrix.slice(1);

  const idKey = findHeaderKey(headers, ['ReviewID', 'review_id', 'id']);
  const productKey = findHeaderKey(headers, ['Product', 'ProductName', 'product_name', 'Item']);
  const ratingKey = findHeaderKey(headers, ['Rating', 'Stars', 'Score']);
  const dateKey = findHeaderKey(headers, ['ReviewDate', 'review_date', 'Date']);
  const textKey = findHeaderKey(headers, ['ReviewText', 'review_text', 'Review', 'Comment', 'Text']);

  const idCounts = new Map<string, number>();
  const rawRecords: Record<string, string>[] = [];

  for (const cells of dataRows) {
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = (cells[idx] ?? '').trim();
    });
    rawRecords.push(record);

    const reviewId = idKey ? record[idKey] : '';
    if (reviewId) {
      idCounts.set(reviewId, (idCounts.get(reviewId) ?? 0) + 1);
    }
  }

  const missingFieldSet = new Set<string>();
  const duplicateIdSet = new Set<string>();
  const invalidRatingList: string[] = [];
  const dateFormatErrorList: string[] = [];

  const parsedRows: ParsedCsvRow[] = rawRecords.map((record, index) => {
    const rowNumber = index + 1;
    const reviewId = idKey ? record[idKey] : '';
    const rowIdentifier = reviewId || `Row ${rowNumber}`;

    const missingFieldsInRow: string[] = [];
    for (const header of headers) {
      if (!record[header] || record[header].trim() === '') {
        missingFieldSet.add(header);
        missingFieldsInRow.push(header);
      }
    }

    const isDuplicateId = Boolean(reviewId && (idCounts.get(reviewId) ?? 0) > 1);
    if (isDuplicateId) {
      duplicateIdSet.add(reviewId);
    }

    const ratingVal = ratingKey ? record[ratingKey] : '';
    const invalidRating = ratingKey ? !isValidRating(ratingVal) : false;
    if (invalidRating) {
      invalidRatingList.push(rowIdentifier);
    }

    const dateVal = dateKey ? record[dateKey] : '';
    const dateFormatError = dateKey ? !isValidDDMMYYYY(dateVal) : false;
    if (dateFormatError) {
      dateFormatErrorList.push(rowIdentifier);
    }

    return {
      rowIndex: rowNumber,
      reviewId,
      product: productKey ? record[productKey] : '',
      rating: ratingVal,
      reviewDate: dateVal,
      reviewText: textKey ? record[textKey] : '',
      raw: record,
      issues: {
        missingFields: missingFieldsInRow,
        isDuplicateId,
        invalidRating,
        dateFormatError,
      },
    };
  });

  const validation: DatasetValidation = {
    total_rows: parsedRows.length,
    missing_fields: Array.from(missingFieldSet),
    duplicate_review_ids: Array.from(duplicateIdSet),
    invalid_ratings: invalidRatingList,
    date_format_errors: dateFormatErrorList,
  };

  return {
    headers,
    rows: parsedRows,
    validation,
  };
}
