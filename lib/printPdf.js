// Puts one JPG on a one-page PDF of an exact size in millimetres, so a print
// shop gets the right size without asking. Written by hand because the format
// for a single picture is short, and a PDF library would be a new package.
// PDF reference: ISO 32000-1, sections 7.5 (file structure) and 14.11.2 (page boxes).

const POINTS_PER_MM = 72 / 25.4; // PDF measures in points, 72 to an inch

//   jpeg       Uint8Array, an RGB JPG
//   pixelWidth, pixelHeight   size of the JPG
//   widthMm, heightMm         page size, bleed included
//   bleedMm    the part around the edge that is cut off (TrimBox)
export function jpegToPdf({ jpeg, pixelWidth, pixelHeight, widthMm, heightMm, bleedMm = 0 }) {
  const pt = (mm) => (mm * POINTS_PER_MM).toFixed(3);
  const encoder = new TextEncoder();
  const chunks = [];
  let length = 0;
  const add = (data) => {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };

  // The list at the end of the file (xref) needs the position of each object.
  const positions = [];
  const addObject = (...parts) => {
    positions.push(length);
    add(`${positions.length} 0 obj\n`);
    parts.forEach(add);
    add("\nendobj\n");
  };

  const fullPage = `[0 0 ${pt(widthMm)} ${pt(heightMm)}]`;
  const trim = `[${pt(bleedMm)} ${pt(bleedMm)} ${pt(widthMm - bleedMm)} ${pt(heightMm - bleedMm)}]`;
  const draw = `q ${pt(widthMm)} 0 0 ${pt(heightMm)} 0 0 cm /Im0 Do Q`;

  add("%PDF-1.4\n");
  addObject("<< /Type /Catalog /Pages 2 0 R >>");
  addObject("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  addObject(
    `<< /Type /Page /Parent 2 0 R /MediaBox ${fullPage} /BleedBox ${fullPage} /TrimBox ${trim} ` +
      "/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>",
  );
  addObject(
    `<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB ` +
      `/BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    jpeg,
    "\nendstream",
  );
  addObject(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);

  const xrefStart = length;
  const rows = positions.map((position) => `${String(position).padStart(10, "0")} 00000 n \n`).join("");
  add(`xref\n0 ${positions.length + 1}\n0000000000 65535 f \n${rows}`);
  add(`trailer\n<< /Size ${positions.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const file = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    file.set(chunk, offset);
    offset += chunk.length;
  }
  return file;
}
