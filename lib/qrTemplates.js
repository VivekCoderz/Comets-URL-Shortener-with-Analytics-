import QRCode from "qrcode";
import { qrLayout, QR_ERROR_LEVEL, QR_MARGIN } from "@/lib/qr";
import { renderQrSvg } from "@/lib/qrSvg";

// Print-ready designs around a QR code: menu, Google review, Instagram and
// visiting card. Each one is built as SVG text, used for the preview and for
// the download (components/QrTemplates.jsx turns it into a PDF or PNG).
// No browser-only code here, so the tests can draw the same designs in Node.
//
// All sizes are in units of 0.1 mm: 1480 = 148 mm. "Trim" is the finished size
// after cutting. "Bleed" is extra background around it, so a cut that is
// slightly off does not leave a white edge.

export const UNITS_PER_MM = 10;
export const PRINT_BLEED_MM = 3;

export const TEMPLATE_LANGS = { en: "English", hi: "हिन्दी" };

// main: the strong colour, second: end of the Instagram gradient,
// accent: small text on main, soft: light page background.
export const TEMPLATE_THEMES = {
  maroon: { name: "Maroon", main: "#7f1d1d", second: "#b45309", accent: "#fcd9a0", soft: "#fff7ed" },
  blue: { name: "Blue", main: "#1748b8", second: "#0e7490", accent: "#cfe0ff", soft: "#f3f7ff" },
  pink: { name: "Pink", main: "#a21caf", second: "#c2410c", accent: "#ffe4f3", soft: "#fdf4ff" },
  green: { name: "Green", main: "#14532d", second: "#0f766e", accent: "#d3f5c8", soft: "#f3fbf4" },
  black: { name: "Black", main: "#18181b", second: "#44403c", accent: "#fde68a", soft: "#fafaf9" },
};

// fields: what the user can type. The first field is required for a download;
// `sample` is only shown in the preview until something is typed.
export const QR_TEMPLATES = {
  menu: {
    label: "Menu",
    size: "A5 · 148 × 210 mm",
    use: "For tables and the counter. Your link should open your menu.",
    width: 1480,
    height: 2100,
    dpi: 300,
    theme: "maroon",
    fields: [
      { id: "business", label: "Restaurant or cafe name", sample: "Your Cafe", max: 40 },
      { id: "note", label: "Line at the bottom (optional)", placeholder: "Open 11 am to 11 pm", max: 50 },
    ],
  },
  review: {
    label: "Google review",
    size: "A5 · 148 × 210 mm",
    use: "For the billing counter. Your link should open your Google review page.",
    width: 1480,
    height: 2100,
    dpi: 300,
    theme: "blue",
    fields: [
      { id: "business", label: "Business name", sample: "Your Shop", max: 40 },
      { id: "note", label: "Line at the bottom (optional)", placeholder: "Thank you for visiting", max: 50 },
    ],
  },
  instagram: {
    label: "Instagram",
    size: "Square · 120 × 120 mm",
    use: "For a sticker, bag or shop window. Your link should open your Instagram profile.",
    width: 1200,
    height: 1200,
    dpi: 300,
    theme: "pink",
    fields: [{ id: "handle", label: "Instagram username", sample: "@yourshop", max: 31 }],
  },
  card: {
    label: "Visiting card",
    size: "89 × 51 mm (3.5 × 2 in)",
    use: "Your link can open your website, WhatsApp chat or profile.",
    width: 890,
    height: 510,
    dpi: 600,
    theme: "black",
    fields: [
      { id: "person", label: "Your name", sample: "Your Name", max: 40 },
      { id: "role", label: "Work or business (optional)", placeholder: "Owner, Sharma Sweets", max: 50 },
      { id: "phone", label: "Phone (optional)", placeholder: "98765 43210", max: 24 },
      { id: "address", label: "Address or email (optional)", placeholder: "MG Road, Indore", max: 60 },
    ],
  },
};

const WORDS = {
  en: {
    menu: "MENU",
    menuScan: "Scan to see our menu",
    review: "Review us on Google",
    steps: ["Scan", "Choose stars", "Write a review"],
    instagram: "Follow us on Instagram",
    card: "Scan me",
  },
  hi: {
    menu: "मेन्यू",
    menuScan: "मेन्यू देखने के लिए स्कैन करें",
    review: "Google पर रिव्यू दें",
    steps: ["स्कैन करें", "स्टार चुनें", "रिव्यू लिखें"],
    instagram: "Instagram पर फ़ॉलो करें",
    card: "स्कैन करें",
  },
};

// Only fonts already on the device: a web font does not load inside an SVG image.
export const TEMPLATE_FONTS = {
  sans: "'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Nirmala UI', 'Noto Sans Devanagari', sans-serif",
  serif: "Georgia, 'Noto Serif', 'Times New Roman', 'Nirmala UI', 'Noto Sans Devanagari', serif",
};

// Which design fits a link best, from where the link goes.
export function templateForUrl(longUrl) {
  let url;
  try {
    url = new URL(longUrl);
  } catch {
    return "menu";
  }
  const host = url.hostname.replace(/^www\./, "");
  if (host === "instagram.com") return "instagram";
  if (host === "g.page" || host === "search.google.com" || host === "maps.app.goo.gl") return "review";
  if (host === "wa.me" || host === "linkedin.com" || host.endsWith(".linkedin.com")) return "card";
  return "menu";
}

// "https://instagram.com/my.shop/" → "@my.shop"; "" for posts and other pages.
export function instagramHandle(longUrl) {
  const match = /^https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:[?#].*)?$/.exec(longUrl ?? "");
  return match && !["p", "reel", "reels", "stories", "explore"].includes(match[1]) ? `@${match[1]}` : "";
}

const escapeXml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

// Rough text width for when there is no canvas to measure with (tests).
// The browser passes a real measure function.
function estimateWidth(text, size) {
  return [...text].length * size * 0.62;
}

// Text that never leaves its box: long text goes on two lines when that keeps
// it bigger (only if lines = 2), then shrinks until it fits `width`.
// `y` is the baseline of a single line; two lines are centred around it.
function textBox(measure, value, { x, y, width, size, lines = 1, weight = 400, fill, font = "sans", anchor = "middle" }) {
  const text = value.trim().replace(/\s+/g, " ");
  if (!text) return "";
  const fit = (rows) => Math.min(size, ...rows.map((row) => (size * width) / measure(row, size, weight, TEMPLATE_FONTS[font])));

  let rows = [text];
  let fontSize = fit(rows);
  if (lines === 2 && fontSize < size * 0.8) {
    // Break where the longer line is shortest, so both lines look even.
    const longest = (split) => Math.max(...split.map((row) => measure(row, size, weight, TEMPLATE_FONTS[font])));
    const words = text.split(" ");
    const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
    const best = splits.sort((a, b) => longest(a) - longest(b))[0];
    // Two lines need more height, so they stay a bit smaller.
    const splitSize = best ? Math.min(fit(best), size * 0.8) : 0;
    if (splitSize > fontSize) {
      rows = best;
      fontSize = splitSize;
    }
  }
  const lineHeight = fontSize * 1.2;
  return rows
    .map((row, i) => {
      const rowY = y + (i - (rows.length - 1) / 2) * lineHeight;
      return `<text x="${x}" y="${rowY.toFixed(1)}" font-family="${TEMPLATE_FONTS[font]}" font-size="${fontSize.toFixed(1)}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${escapeXml(row)}</text>`;
    })
    .join("");
}

function star(cx, cy, r, fill) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 ? r * 0.4 : r;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    return `${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`;
  });
  return `<polygon points="${points.join(" ")}" fill="${fill}" stroke="${fill}" stroke-width="8" stroke-linejoin="round"/>`;
}

// Fork and knife, 100 units wide, centred on (cx, cy).
function cutlery(cx, cy, color) {
  return (
    `<g transform="translate(${cx} ${cy})" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M-50 -70v38a22 22 0 0 0 44 0v-38M-28 -70v140"/>` +
    `<path d="M34 70v-140c26 16 30 62 0 88"/></g>`
  );
}

// ---- The four designs -------------------------------------------------------
// Each gets the same tools and returns SVG text. `page` fills trim + bleed.

const DRAW = {
  menu({ theme, words, text, page, qrPanel, value, link }) {
    return (
      page(theme.main) +
      `<rect x="60" y="60" width="1360" height="1980" rx="36" fill="none" stroke="${theme.accent}" stroke-width="5"/>` +
      cutlery(740, 180, theme.accent) +
      text(value("business"), { x: 740, y: 395, width: 1180, size: 104, lines: 2, weight: 700, font: "serif", fill: "#ffffff" }) +
      text(words.menu, { x: 740, y: 665, width: 1100, size: 180, weight: 700, font: "serif", fill: theme.accent }) +
      qrPanel(310, 750, 860) +
      text(words.menuScan, { x: 740, y: 1715, width: 1180, size: 82, weight: 600, fill: "#ffffff" }) +
      text(link, { x: 740, y: 1800, width: 1180, size: 44, fill: theme.accent }) +
      text(value("note"), { x: 740, y: 1930, width: 1180, size: 54, fill: "#ffffff" })
    );
  },

  review({ theme, words, text, page, qrPanel, value, link, bleed }) {
    const steps = words.steps
      .map((step, i) => {
        const x = 310 + i * 430;
        return (
          `<circle cx="${x}" cy="1765" r="42" fill="${theme.main}"/>` +
          text(String(i + 1), { x, y: 1782, width: 60, size: 48, weight: 700, fill: "#ffffff" }) +
          text(step, { x, y: 1872, width: 390, size: 54, weight: 600, fill: "#27272a" })
        );
      })
      .join("");
    return (
      page(theme.soft) +
      `<path d="M${-bleed} ${-bleed}H${1480 + bleed}V560Q740 720 ${-bleed} 560Z" fill="${theme.main}"/>` +
      text(value("business"), { x: 740, y: 200, width: 1240, size: 96, lines: 2, weight: 600, fill: theme.accent }) +
      text(words.review, { x: 740, y: 390, width: 1300, size: 128, weight: 700, fill: "#ffffff" }) +
      [0, 1, 2, 3, 4].map((i) => star(480 + i * 130, 505, 50, "#fbbf24")).join("") +
      `<rect x="295" y="695" width="890" height="890" rx="54" fill="none" stroke="${theme.main}" stroke-width="12"/>` +
      qrPanel(320, 720, 840) +
      text(link, { x: 740, y: 1660, width: 1180, size: 46, fill: "#52525b" }) +
      steps +
      text(value("note"), { x: 740, y: 1995, width: 1240, size: 54, fill: theme.main })
    );
  },

  instagram({ theme, words, text, page, qrPanel, value, link }) {
    return (
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${theme.main}"/><stop offset="1" stop-color="${theme.second}"/></linearGradient></defs>` +
      page("url(#g)") +
      text(words.instagram, { x: 600, y: 160, width: 1060, size: 86, weight: 700, fill: "#ffffff" }) +
      qrPanel(260, 220, 680) +
      text(value("handle"), { x: 600, y: 1025, width: 1060, size: 112, weight: 700, fill: "#ffffff" }) +
      text(link, { x: 600, y: 1110, width: 1060, size: 42, fill: "#ffffff" })
    );
  },

  card({ theme, words, text, page, qrPanel, value, bleed }) {
    const left = { x: 50, width: 430, anchor: "start" };
    return (
      page("#ffffff") +
      `<rect x="520" y="${-bleed}" width="${370 + bleed}" height="${510 + bleed * 2}" fill="${theme.main}"/>` +
      text(value("person"), { ...left, y: 140, size: 58, lines: 2, weight: 700, fill: "#18181b" }) +
      text(value("role"), { ...left, y: 240, size: 30, lines: 2, weight: 600, fill: theme.main }) +
      `<rect x="50" y="290" width="70" height="6" fill="${theme.main}"/>` +
      text(value("phone"), { ...left, y: 365, size: 34, weight: 600, fill: "#27272a" }) +
      text(value("address"), { ...left, y: 425, size: 29, lines: 2, fill: "#3f3f46" }) +
      qrPanel(550, 60, 310) +
      text(words.card, { x: 705, y: 435, width: 300, size: 38, weight: 600, fill: "#ffffff" })
    );
  },
};

// Returns { svg, widthMm, heightMm, qrMm, logoBox }.
//   qrMm     printed width of the code, empty border included
//   logoBox  { x, y, size } in mm: where the logo is, for drawing it on a canvas
//   text        what the QR holds (qrUrlFor in lib/qr.js)
//   shortUrl    the link people can read and type
//   values      { fieldId: "typed text" }
//   samples     true in the preview: an empty first field shows its sample text
//   bleedMm     0 for screens, PRINT_BLEED_MM for a print shop
//   measure     (text, size, weight, fontFamily) → width
export function renderQrTemplate({
  template,
  lang = "en",
  themeId,
  values = {},
  text,
  shortUrl,
  fgColor,
  bgColor,
  logoDataUrl = null,
  bleedMm = 0,
  samples = false,
  measure = estimateWidth,
}) {
  const { width, height, fields, theme: defaultTheme } = QR_TEMPLATES[template];
  const theme = TEMPLATE_THEMES[themeId ?? defaultTheme];
  const bleed = bleedMm * UNITS_PER_MM;
  const fullWidth = width + bleed * 2;
  const fullHeight = height + bleed * 2;
  let qrBox = null;

  const body = DRAW[template]({
    theme,
    bleed,
    words: WORDS[lang],
    link: shortUrl.replace(/^https?:\/\//, ""),
    text: (value, options) => textBox(measure, value, options),
    value: (id) => values[id]?.trim() || (samples && fields[0].id === id ? fields[0].sample : ""),
    page: (fill) => `<rect x="${-bleed}" y="${-bleed}" width="${fullWidth}" height="${fullHeight}" fill="${fill}"/>`,
    // A rounded panel in the QR's own background colour with the code on it.
    // The code keeps its full empty border (QR_MARGIN), which phones need.
    qrPanel: (x, y, size) => {
      qrBox = { x, y, size };
      const code = renderQrSvg({ text, size, fgColor, bgColor, logoDataUrl });
      const pad = size * 0.02; // so the rounded corners don't cut into the border
      return (
        `<rect x="${x - pad}" y="${y - pad}" width="${size + pad * 2}" height="${size + pad * 2}" rx="${size * 0.05}" fill="${bgColor}"/>` +
        code.replace("<svg ", `<svg x="${x}" y="${y}" `)
      );
    },
  });

  // Same logo place as in renderQrSvg, moved to where the code is in the design.
  const modules = QRCode.create(text, { errorCorrectionLevel: QR_ERROR_LEVEL }).modules.size;
  const total = (modules + QR_MARGIN * 2) * 10;
  const { logoStart, logoSize } = qrLayout(total, modules);
  const toMm = (part) => ((part / total) * qrBox.size) / UNITS_PER_MM;

  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${fullWidth}" height="${fullHeight}" viewBox="${-bleed} ${-bleed} ${fullWidth} ${fullHeight}">${body}</svg>`,
    widthMm: fullWidth / UNITS_PER_MM,
    heightMm: fullHeight / UNITS_PER_MM,
    qrMm: qrBox.size / UNITS_PER_MM,
    logoBox: {
      x: (qrBox.x + bleed) / UNITS_PER_MM + toMm(logoStart),
      y: (qrBox.y + bleed) / UNITS_PER_MM + toMm(logoStart),
      size: toMm(logoSize),
    },
  };
}
