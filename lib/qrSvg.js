import QRCode from "qrcode";
import { qrLayout, QR_ERROR_LEVEL, QR_MARGIN } from "@/lib/qr";

// Builds the QR code as an SVG (text, no pixels), so a printed poster is as
// sharp as a sticker. Used by the browser (guest download) and the server
// (GET /api/links/[id]/qr?format=svg). Same rules as the PNG: level H, same
// border, same logo patch (qrLayout in lib/qr.js).

// SVG units per module. Only a ruler for the numbers below, not pixels.
const UNIT = 10;

// Returns the SVG as text. fgColor and bgColor must already be "#rrggbb"
// (hexColorSchema). logoDataUrl is "data:image/png;base64,…" or null: the logo
// is stored inside the file, so the SVG works on its own.
export function renderQrSvg({ text, size, fgColor, bgColor, logoDataUrl = null }) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: QR_ERROR_LEVEL });
  const count = modules.size;
  const total = (count + QR_MARGIN * 2) * UNIT;

  // Dark modules, one shape per run of neighbours in a row (smaller file, and
  // no hairline gaps between them).
  let path = "";
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!modules.get(row, col)) continue;
      const start = col;
      while (col + 1 < count && modules.get(row, col + 1)) col++;
      const width = (col - start + 1) * UNIT;
      path += `M${(start + QR_MARGIN) * UNIT} ${(row + QR_MARGIN) * UNIT}h${width}v${UNIT}h-${width}z`;
    }
  }

  let logo = "";
  if (logoDataUrl) {
    const { patchStart, patchSize, logoStart, logoSize } = qrLayout(total, count);
    logo =
      `<rect x="${patchStart}" y="${patchStart}" width="${patchSize}" height="${patchSize}" fill="${bgColor}"/>` +
      `<image x="${logoStart}" y="${logoStart}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet" href="${logoDataUrl}"/>`;
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}">` +
    `<rect width="${total}" height="${total}" fill="${bgColor}"/>` +
    `<path fill="${fgColor}" shape-rendering="crispEdges" d="${path}"/>${logo}</svg>`
  );
}
