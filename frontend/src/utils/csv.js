/**
 * Small RFC 4180 CSV reader and writer.
 *
 * Handles what spreadsheets actually produce: quoted fields with commas or
 * line breaks, doubled quotes ("") inside quotes, CRLF line endings and the
 * byte-order mark Excel puts at the start of a UTF-8 file.
 */

// Excel writes this byte-order mark at the start of UTF-8 files.
const BOM = String.fromCharCode(0xfeff);

/** Splits CSV text into rows of string cells, each with its 1-based line number. */
export function parseCsvRows(text) {
  const src = String(text ?? '').replace(new RegExp(`^${BOM}`), '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  let line = 1;
  let rowLine = 1;

  const endCell = () => {
    row.push(cell);
    cell = '';
  };
  const endRow = () => {
    endCell();
    // Skip lines that are completely empty (common at the end of a file).
    if (row.some((c) => c.trim() !== '')) rows.push({ line: rowLine, cells: row });
    row = [];
  };

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else inQuotes = false;
      } else {
        if (ch === '\n') line += 1;
        cell += ch;
      }
    } else if (ch === '"' && cell.trim() === '') {
      cell = '';
      inQuotes = true;
    } else if (ch === ',') endCell();
    else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      endRow();
      line += 1;
      rowLine = line;
    } else cell += ch;
  }
  if (cell !== '' || row.length) endRow();
  return { rows, unclosedQuote: inQuotes };
}

/**
 * Reads a CSV with a header row into records keyed by header.
 * Header matching ignores case, spaces and underscores, mapped onto `known`
 * names when given (e.g. "Pickup City" -> "pickupCity").
 *
 * Returns { headers, records: [{ line, values }], unknownHeaders, unclosedQuote }.
 */
export function parseCsv(text, known = []) {
  const { rows, unclosedQuote } = parseCsvRows(text);
  if (!rows.length) return { headers: [], records: [], unknownHeaders: [], unclosedQuote };

  const norm = (h) => String(h).toLowerCase().replace(/[\s_-]+/g, '');
  const lookup = new Map(known.map((k) => [norm(k), k]));
  const rawHeaders = rows[0].cells.map((h) => h.trim());
  const headers = rawHeaders.map((h) => lookup.get(norm(h)) || h);
  const unknownHeaders = known.length ? rawHeaders.filter((h) => h && !lookup.has(norm(h))) : [];

  const records = rows.slice(1).map(({ line, cells }) => {
    const values = {};
    headers.forEach((h, i) => {
      if (h) values[h] = (cells[i] ?? '').trim();
    });
    return { line, values };
  });
  return { headers, records, unknownHeaders, unclosedQuote };
}

const quote = (v) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Builds CSV text from a header list and rows (arrays of cells). */
export function toCsv(headers, rows) {
  return [headers, ...rows].map((r) => r.map(quote).join(',')).join('\r\n');
}

/** Saves text as a .csv download. The BOM makes Excel read it as UTF-8. */
export function downloadCsv(csv, filename) {
  const blob = new Blob([`${BOM}${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
