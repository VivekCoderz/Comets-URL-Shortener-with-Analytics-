// Tiny CSV writer for analytics exports.
//
// Security: a cell starting with = + - @ (or tab / carriage return) is run as a
// FORMULA by Excel and Google Sheets ("CSV injection"). Referrer names come
// from request headers, so a visitor could plant one. Such cells get a leading
// apostrophe, which spreadsheets show as plain text.
export function csvCell(value) {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows) {
  // \r\n line ends and a BOM so Excel opens UTF-8 (₹, city names) correctly.
  return (
    "﻿" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n"
  );
}
