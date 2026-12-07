import { z } from "zod";
import { aliasSchema, firstIssue, longUrlSchema } from "@/lib/validators";

// Bulk shortening: shared by the bulk page (browser) and POST /api/links/bulk.
// No server-only code here, so the page can import it too.

// At most 100 links per request, so one request stays quick.
export const BULK_MAX_ITEMS = 100;

// Body of POST /api/links/bulk: { items: [{ longUrl, alias? }] }.
// Only the SHAPE is checked here. Each URL and alias is checked one by one by
// createLink() (lib/linkService.js), so one bad row gets its own error instead
// of failing the whole list.
export const bulkBodySchema = z.object({
  items: z
    .array(
      z.object({
        longUrl: z.string({ error: "Each item needs a longUrl" }).max(4096, "URL is too long"),
        // "" (an empty alias column) means "no alias".
        alias: z
          .string({ error: "Alias must be text" })
          .max(100, "Alias is too long")
          .optional()
          .transform((value) => value?.trim() || undefined),
      }),
      { error: "items must be a list" },
    )
    .min(1, "Add at least one link")
    .max(BULK_MAX_ITEMS, `You can shorten at most ${BULK_MAX_ITEMS} links at a time`),
});

// ---- Reading pasted text or a .csv file (browser) ---------------------------

// Splits one CSV line into cells. Handles "quoted, cells" and "" inside quotes.
export function splitCsvLine(line) {
  const cells = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        cell += '"'; // "" inside quotes = one "
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      cells.push(cell);
      cell = "";
    } else {
      cell += char;
    }
  }
  cells.push(cell);
  return cells.map((value) => value.trim());
}

// One line → { longUrl, alias }.
// A URL can itself contain commas (…?tags=a,b), so for unquoted lines only
// the text after the LAST comma is the alias, and only if it looks like one
// (letters, digits, hyphens). Otherwise the whole line is the URL.
function readLine(line) {
  if (line.startsWith('"')) {
    const [longUrl = "", alias = ""] = splitCsvLine(line);
    return { longUrl, alias };
  }
  const comma = line.lastIndexOf(",");
  if (comma === -1) return { longUrl: line, alias: "" };
  const tail = line.slice(comma + 1).trim();
  if (tail === "" || /^[a-z0-9-]+$/i.test(tail)) {
    return { longUrl: line.slice(0, comma).trim(), alias: tail };
  }
  return { longUrl: line, alias: "" };
}

// A first line like "url,alias" or "long_url" is a header, not a link.
function isHeader({ longUrl }) {
  return /^(url|long ?_?url|longurl|link|destination)$/i.test(longUrl);
}

// Turns pasted text or a .csv file into rows for the preview:
//   [{ line, longUrl, alias, problem }]
// `problem` is the obvious mistake (bad URL, bad alias, repeated alias),
// or null. Rows with a problem are not sent; the server checks the rest
// again (Safe Browsing, alias taken, daily limit…).
export function parseBulkInput(text) {
  const rows = [];
  const aliases = new Set();
  const lines = String(text).replace(/^﻿/, "").split(/\r?\n/);

  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return; // skip empty lines
    const { longUrl, alias } = readLine(line);
    if (rows.length === 0 && isHeader({ longUrl })) return;

    let problem = null;
    const url = longUrlSchema.safeParse(longUrl);
    if (!longUrl) problem = "URL is missing";
    else if (!url.success) problem = firstIssue(url.error);
    else if (alias) {
      const checked = aliasSchema.safeParse(alias);
      if (!checked.success) problem = firstIssue(checked.error);
      else if (aliases.has(checked.data)) problem = "This alias is used twice in your list";
      else aliases.add(checked.data);
    }
    rows.push({ line: index + 1, longUrl, alias, problem });
  });
  return rows;
}
