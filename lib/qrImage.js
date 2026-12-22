import QRCode from "qrcode";
import sharp from "sharp";
import { LOGO_MAX_SIDE, qrLayout, QR_ERROR_LEVEL, QR_MARGIN } from "@/lib/qr";

// Server-only: builds the QR PNG (PRD FR-10, board task CMT-38).
// The shared rules (level H, sizes, logo area) live in lib/qr.js, which the
// browser also uses; this file adds the parts that need Node (sharp).
//
// Steps:
//   1. `qrcode` draws the code in the chosen colours, each module a whole
//      number of pixels wide (see qrLayout in lib/qr.js).
//   2. `sharp` adds background around it so the PNG is exactly `size` px.
//   3. If there is a logo, `sharp` paints a plain square of the background
//      colour in the middle (the "patch") and puts the logo on top of it.
// Level H error correction lets phones read the code even with the middle covered.

// Returns a PNG Buffer.
export async function renderQrPng({ text, size, fgColor, bgColor, logo = null }) {
  const moduleCount = QRCode.create(text, { errorCorrectionLevel: QR_ERROR_LEVEL }).modules.size;
  const layout = qrLayout(size, moduleCount);

  const codePng = await QRCode.toBuffer(text, {
    type: "png",
    errorCorrectionLevel: QR_ERROR_LEVEL,
    margin: QR_MARGIN,
    scale: layout.scale,
    color: { dark: fgColor, light: bgColor },
  });

  // Fill the leftover pixels with background so the image is exactly size × size.
  const extra = size - layout.drawnSize;
  const fullPng = await sharp(codePng)
    .extend({
      top: layout.offset,
      left: layout.offset,
      bottom: extra - layout.offset,
      right: extra - layout.offset,
      background: bgColor,
    })
    .png()
    .toBuffer();
  if (!logo) return fullPng;

  // Shrink the logo to fit inside the patch, keeping its shape. "contain"
  // adds transparent space instead of cropping.
  // limitInputPixels: a second guard, in case a logo saved before the size
  // check (CMT-39) is too big; sharp refuses it instead of using all memory.
  const logoPng = await sharp(logo, { limitInputPixels: LOGO_MAX_SIDE * LOGO_MAX_SIDE })
    .resize(layout.logoSize, layout.logoSize, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  // A plain square in the background colour that clears the dots behind the logo.
  const patch = await sharp({
    create: { width: layout.patchSize, height: layout.patchSize, channels: 4, background: bgColor },
  })
    .png()
    .toBuffer();

  return sharp(fullPng)
    .composite([
      { input: patch, left: layout.patchStart, top: layout.patchStart },
      { input: logoPng, left: layout.logoStart, top: layout.logoStart },
    ])
    .png()
    .toBuffer();
}

// The same picture as a JPG. High quality and full colour detail (4:4:4), so
// the edges of the small squares stay clean enough to scan.
export async function pngToJpg(png) {
  return sharp(png).jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toBuffer();
}

// Checks an uploaded logo by reading the file itself (board task CMT-39),
// because everything the browser sends about a file can be faked:
//   1. it really is a PNG or JPG (not just named or labelled like one)
//   2. its width and height are at most LOGO_MAX_SIDE (no decompression bomb)
// metadata() only reads the file's header, so this is fast and safe even for
// a huge image: the pixels are never decoded here.
// Returns { ok: true, contentType } with the REAL type, or { ok: false, message }.
export async function checkLogoImage(buffer) {
  let meta;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    return { ok: false, message: "Logo must be a PNG or JPG image" }; // not an image at all
  }

  if (meta.format !== "png" && meta.format !== "jpeg") {
    return { ok: false, message: "Logo must be a PNG or JPG image" };
  }
  if (!meta.width || !meta.height || meta.width > LOGO_MAX_SIDE || meta.height > LOGO_MAX_SIDE) {
    return { ok: false, message: `Logo must be at most ${LOGO_MAX_SIDE} × ${LOGO_MAX_SIDE} pixels` };
  }
  return { ok: true, contentType: meta.format === "png" ? "image/png" : "image/jpeg" };
}
