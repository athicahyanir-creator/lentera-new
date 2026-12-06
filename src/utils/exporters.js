/**
 * Mencegah formula injection di Excel/CSV (sama seperti sanitasi di project referensi)
 */
function sanitizeCsvCell(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  const trimmed = str.trimStart();
  const safe =
    trimmed.startsWith('=') ||
    trimmed.startsWith('+') ||
    trimmed.startsWith('-') ||
    trimmed.startsWith('@')
      ? `'${str}`
      : str;

  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Mengekspor array baris data menjadi file CSV ber-BOM UTF-8 yang ramah Excel.
 */
export function exportToCsv(filename, headers, rows) {
  const headerLine = headers.map(sanitizeCsvCell).join(';');
  const dataLines = rows.map((row) => row.map(sanitizeCsvCell).join(';'));
  const csvContent = `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Memicu dialog cetak browser untuk mencetak atau menyimpan sebagai PDF.
 */
export function printCurrentReport() {
  window.print();
}
