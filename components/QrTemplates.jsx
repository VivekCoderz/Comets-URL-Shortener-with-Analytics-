"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { track } from "@/lib/analytics";
import { jpegToPdf } from "@/lib/printPdf";
import { QR_DEFAULT_STYLE } from "@/lib/qr";
import {
  instagramHandle,
  PRINT_BLEED_MM,
  QR_TEMPLATES,
  renderQrTemplate,
  TEMPLATE_LANGS,
  TEMPLATE_THEMES,
  templateForUrl,
} from "@/lib/qrTemplates";

// "Ready to print" designs under the QR designer: pick a design, type the shop
// name, download a PDF for the print shop or a PNG for WhatsApp.
// Uses the colours and logo chosen in the designer above. Everything is made in
// the browser: the typed text is never sent to our server or saved.

const toDataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the picture"));
    image.src = src;
  });
}

// Real text width in this browser's fonts, so long names fit their box.
let measureContext = null;
function measureText(text, size, weight, fontFamily) {
  measureContext ??= document.createElement("canvas").getContext("2d");
  measureContext.font = `${weight} ${size}px ${fontFamily}`;
  return measureContext.measureText(text).width;
}

// False on the server and while the page starts, then true: text can only be
// measured in the browser.
const noChanges = () => () => {};
function useIsBrowser() {
  return useSyncExternalStore(noChanges, () => true, () => false);
}

// An SVG image can't load other files, so the logo has to be inside it.
async function logoAsDataUrl(src) {
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  // The logo prints at most ~35 mm wide; 600 px is sharp enough for that.
  const scale = Math.min(1, 600 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

// Draws the design at print resolution.
async function drawTemplate(design, dpi, logoDataUrl) {
  const image = await loadImage(toDataUrl(design.svg));
  const pixelsPerMm = dpi / 25.4;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(design.widthMm * pixelsPerMm);
  canvas.height = Math.round(design.heightMm * pixelsPerMm);
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  // Safari can leave out a picture inside an SVG the first time it is drawn,
  // so the logo is drawn once more in the same place.
  if (logoDataUrl) {
    const logo = await loadImage(logoDataUrl);
    const { x, y, size } = design.logoBox;
    const scale = Math.min(size / logo.width, size / logo.height); // px of logo → mm
    const width = logo.width * scale;
    const height = logo.height * scale;
    context.drawImage(
      logo,
      (x + (size - width) / 2) * pixelsPerMm,
      (y + (size - height) / 2) * pixelsPerMm,
      width * pixelsPerMm,
      height * pixelsPerMm,
    );
  }
  return canvas;
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not make the file"))), type, quality);
  });
}

function saveFile(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  // Some phones read the file a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const optionClass =
  "rounded-lg border border-zinc-200 px-3 py-1.5 text-sm hover:bg-zinc-50 aria-pressed:border-orange-500 aria-pressed:bg-orange-50 aria-pressed:text-orange-700";

//   code, text, shortUrl   the link: its code, what the QR holds, what people read
//   fgColor, bgColor, logoSrc   the look chosen in the designer (logoSrc or null)
//   contrastOk   false: phones can't read those colours, so black on white is used
//   longUrl      optional: picks the design that fits the link
export default function QrTemplates({ code, text, shortUrl, fgColor, bgColor, logoSrc, contrastOk, longUrl = null }) {
  const isBrowser = useIsBrowser();
  const [template, setTemplate] = useState(() => templateForUrl(longUrl));
  const [lang, setLang] = useState("en");
  const [themes, setThemes] = useState({}); // { templateId: themeId }, only where changed
  // One set of answers for all designs, so the shop name is typed once.
  const [values, setValues] = useState(() => ({ handle: instagramHandle(longUrl) }));
  const [logo, setLogo] = useState({ src: null, dataUrl: null });
  const [status, setStatus] = useState({ type: "idle", message: "" }); // idle | working | done | error

  useEffect(() => {
    if (!logoSrc) return;
    let cancelled = false;
    logoAsDataUrl(logoSrc)
      .catch(() => null)
      .then((dataUrl) => !cancelled && setLogo({ src: logoSrc, dataUrl }));
    return () => {
      cancelled = true;
    };
  }, [logoSrc]);
  // Never the previous logo while a new one is loading.
  const logoReady = !logoSrc || logo.src === logoSrc;
  const logoDataUrl = logoSrc && logoReady ? logo.dataUrl : null;

  const chosen = QR_TEMPLATES[template];
  const themeOf = (id) => themes[id] ?? QR_TEMPLATES[id].theme;
  const required = chosen.fields[0];
  const canDownload = Boolean(values[required.id]?.trim()) && logoReady && status.type !== "working";

  function design(id, options) {
    return renderQrTemplate({
      template: id,
      lang,
      themeId: themeOf(id),
      values,
      text,
      shortUrl,
      ...(contrastOk ? { fgColor, bgColor } : QR_DEFAULT_STYLE),
      logoDataUrl,
      measure: measureText,
      ...options,
    });
  }

  async function handleDownload(type) {
    track("qr_download"); // optional analytics, only with consent
    setStatus({ type: "working", message: "Making your file…" });
    try {
      const bleedMm = type === "pdf" ? PRINT_BLEED_MM : 0;
      const print = design(template, { bleedMm });
      const canvas = await drawTemplate(print, chosen.dpi, logoDataUrl);
      let blob;
      if (type === "pdf") {
        const jpeg = await canvasToBlob(canvas, "image/jpeg", 0.95);
        const pdf = jpegToPdf({
          jpeg: new Uint8Array(await jpeg.arrayBuffer()),
          pixelWidth: canvas.width,
          pixelHeight: canvas.height,
          widthMm: print.widthMm,
          heightMm: print.heightMm,
          bleedMm,
        });
        blob = new Blob([pdf], { type: "application/pdf" });
      } else {
        blob = await canvasToBlob(canvas, "image/png");
      }
      saveFile(blob, `${template}-${code}.${type}`);
      setStatus({ type: "done", message: "Downloaded. Scan one printed copy before you print many." });
    } catch {
      setStatus({ type: "error", message: "Could not make the file. Please try again." });
    }
  }

  const change = (setter) => {
    setter();
    setStatus({ type: "idle", message: "" });
  };

  return (
    <section
      id="qr-templates"
      aria-labelledby="qr-templates-title"
      className="flex flex-col gap-5 rounded-2xl border border-zinc-200 bg-white p-5 text-zinc-900"
    >
      <div>
        <h2 id="qr-templates-title" className="text-lg font-semibold">
          Ready to print
        </h2>
        <p className="mt-1 text-sm text-zinc-600">Pick a design, add your name and print it. It uses your QR colours and logo from above.</p>
      </div>

      <div role="group" aria-label="Design" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(QR_TEMPLATES).map(([id, { label }]) => (
          <button
            key={id}
            type="button"
            aria-pressed={template === id}
            onClick={() => change(() => setTemplate(id))}
            className="flex flex-col items-center gap-2 rounded-xl border border-zinc-200 p-3 text-sm font-medium hover:bg-zinc-50 aria-pressed:border-orange-500 aria-pressed:bg-orange-50 aria-pressed:text-orange-700"
          >
            <span className="flex h-28 w-full items-center justify-center">
              {isBrowser && (
                // eslint-disable-next-line @next/next/no-img-element -- made in the browser, nothing to optimise
                <img src={toDataUrl(design(id, { samples: true }).svg)} alt="" className="max-h-full max-w-full rounded shadow-sm" />
              )}
            </span>
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-5 sm:flex-row">
        <div className="flex aspect-square w-full shrink-0 items-center justify-center rounded-xl bg-zinc-100 p-4 sm:w-72 sm:self-start">
          {isBrowser && (
            // eslint-disable-next-line @next/next/no-img-element -- made in the browser, nothing to optimise
            <img
              src={toDataUrl(design(template, { samples: true }).svg)}
              alt={`Preview of the ${chosen.label} design`}
              className="max-h-full max-w-full rounded shadow-md"
            />
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <p className="text-sm text-zinc-600">
            <span className="font-medium text-zinc-900">{chosen.size}.</span> {chosen.use}
          </p>

          {chosen.fields.map(({ id, label, sample, placeholder, max }) => (
            <label key={id} className="flex flex-col gap-1 text-sm font-medium">
              {label}
              <input
                type="text"
                value={values[id] ?? ""}
                maxLength={max}
                placeholder={sample ?? placeholder}
                onChange={(event) => change(() => setValues({ ...values, [id]: event.target.value }))}
                className="rounded-lg border border-zinc-300 px-3 py-2 font-normal outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
              />
            </label>
          ))}

          <div role="group" aria-label="Language on the design" className="flex flex-wrap items-center gap-2">
            {Object.entries(TEMPLATE_LANGS).map(([id, name]) => (
              <button key={id} type="button" lang={id} aria-pressed={lang === id} onClick={() => change(() => setLang(id))} className={optionClass}>
                {name}
              </button>
            ))}
          </div>

          <div role="group" aria-label="Design colour" className="flex flex-wrap gap-2">
            {Object.entries(TEMPLATE_THEMES).map(([id, theme]) => (
              <button
                key={id}
                type="button"
                aria-pressed={themeOf(template) === id}
                onClick={() => change(() => setThemes({ ...themes, [template]: id }))}
                className={`flex items-center gap-1.5 ${optionClass}`}
              >
                <span aria-hidden="true" className="h-4 w-4 rounded" style={{ backgroundColor: theme.main }} />
                {theme.name}
              </button>
            ))}
          </div>

          {!contrastOk && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Your QR colours are too similar to scan, so these designs use black on white.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!canDownload}
              onClick={() => handleDownload("pdf")}
              className="rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              ⬇ PDF for the print shop
            </button>
            <button
              type="button"
              disabled={!canDownload}
              onClick={() => handleDownload("png")}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              ⬇ PNG
            </button>
          </div>
          <p role={status.type === "error" ? "alert" : "status"} className={`text-xs ${status.type === "error" ? "text-red-600" : "text-zinc-500"}`}>
            {status.message ||
              (values[required.id]?.trim()
                ? `The PDF has ${PRINT_BLEED_MM} mm extra on each side for cutting. The PNG is the finished size, good for WhatsApp or printing at home.`
                : `Fill in "${required.label}" to download.`)}
          </p>
        </div>
      </div>
    </section>
  );
}
