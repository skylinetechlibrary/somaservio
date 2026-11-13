/**
 * Safe CSV cell encoding for files opened in spreadsheet apps.
 * Cells that start with a formula trigger (= + - @ tab, carriage return)
 * are prefixed with an apostrophe so Excel/Sheets show them as text, and
 * every cell is quoted so commas, quotes and line breaks cannot split rows.
 */
const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

export function csvCell(value: unknown): string {
  let text = value == null ? '' : String(value);
  if (FORMULA_TRIGGER.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}
