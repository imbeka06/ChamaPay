/**
 * CSV serialisation with proper escaping (GUIDELINES §4.6: never concatenate
 * unescaped user input into CSV). Fields containing commas, quotes, or newlines
 * are wrapped in double quotes and internal quotes are doubled.
 */
function escapeCsvField(field: string): string {
  if (/[",\n\r]/.test(field)) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

/** Serialise a table of rows (each row an array of string cells) to CSV text. */
export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(escapeCsvField).join(',')).join('\r\n');
}
