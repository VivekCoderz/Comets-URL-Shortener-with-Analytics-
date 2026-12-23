import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { jpegToPdf } from "@/lib/printPdf";
import { qrUrlFor } from "@/lib/qr";
import { renderQrSvg } from "@/lib/qrSvg";
import {
  instagramHandle,
  PRINT_BLEED_MM,
  QR_TEMPLATES,
  renderQrTemplate,
  TEMPLATE_LANGS,
  templateForUrl,
} from "@/lib/qrTemplates";

// Print-ready designs with a QR code (lib/qrTemplates.js) and their PDF (lib/printPdf.js).

const shortUrl = "https://comets.app/geeta-cafe";
const base = { text: qrUrlFor(shortUrl), shortUrl, fgColor: "#000000", bgColor: "#ffffff" };
const ids = Object.keys(QR_TEMPLATES);
const valuesFor = (id, value) => Object.fromEntries(QR_TEMPLATES[id].fields.map((field) => [field.id, value]));

describe("renderQrTemplate", () => {
  it.each(ids)("%s holds this link's QR code, unchanged, in both languages", (template) => {
    const path = renderQrSvg({ ...base, size: 100 }).match(/ d="([^"]+)"/)[1];
    for (const lang of Object.keys(TEMPLATE_LANGS)) {
      expect(renderQrTemplate({ ...base, template, lang }).svg).toContain(path);
    }
  });

  it.each(ids)("%s prints the code at least 30 mm wide", (template) => {
    expect(renderQrTemplate({ ...base, template }).qrMm).toBeGreaterThanOrEqual(30);
  });

  it.each(ids)("%s adds the bleed on every side", (template) => {
    const trim = renderQrTemplate({ ...base, template });
    const print = renderQrTemplate({ ...base, template, bleedMm: PRINT_BLEED_MM });
    expect(print.widthMm).toBeCloseTo(trim.widthMm + PRINT_BLEED_MM * 2);
    expect(print.heightMm).toBeCloseTo(trim.heightMm + PRINT_BLEED_MM * 2);
  });

  it.each(ids)("%s is a valid picture, also with special characters in the text", async (template) => {
    const { svg } = renderQrTemplate({ ...base, template, values: valuesFor(template, `<A> & "B's"`) });
    expect(svg).toContain("&lt;A&gt; &amp;");
    expect(svg).not.toContain("<A>");
    expect((await sharp(Buffer.from(svg)).metadata()).format).toBe("svg");
  });

  it("shows sample text only in the preview, never in a download", () => {
    for (const template of ids) {
      const { sample } = QR_TEMPLATES[template].fields[0];
      expect(renderQrTemplate({ ...base, template, samples: true }).svg).toContain(sample);
      expect(renderQrTemplate({ ...base, template }).svg).not.toContain(sample);
    }
  });

  it("never asks people to pay: CometURL does not handle payments", () => {
    for (const template of ids) {
      for (const lang of Object.keys(TEMPLATE_LANGS)) {
        expect(renderQrTemplate({ ...base, template, lang }).svg).not.toMatch(/\bpay\b|UPI|भुगतान|पेमेंट/i);
      }
    }
  });

  it("makes long names smaller so they fit", () => {
    const sizeOf = (business) => Number(renderQrTemplate({ ...base, template: "menu", values: { business } }).svg.match(/font-size="([\d.]+)"/)[1]);
    expect(sizeOf("W".repeat(40))).toBeLessThan(sizeOf("Cafe"));
  });
});

describe("picking a design from the link", () => {
  it("knows Google review, Instagram and card links", () => {
    expect(templateForUrl("https://g.page/r/abc/review")).toBe("review");
    expect(templateForUrl("https://www.instagram.com/my.shop/")).toBe("instagram");
    expect(templateForUrl("https://wa.me/919876543210")).toBe("card");
    expect(templateForUrl("https://example.com/menu.pdf")).toBe("menu");
    expect(templateForUrl(null)).toBe("menu");
  });

  it("reads the username from a profile link, not from a post", () => {
    expect(instagramHandle("https://www.instagram.com/my.shop/?hl=en")).toBe("@my.shop");
    expect(instagramHandle("https://www.instagram.com/p/Cabc123/")).toBe("");
    expect(instagramHandle(null)).toBe("");
  });
});

describe("jpegToPdf", () => {
  it("makes a page of the exact size, with a cut line and correct object positions", async () => {
    const jpeg = await sharp({ create: { width: 20, height: 10, channels: 3, background: "#ff0000" } }).jpeg().toBuffer();
    const pdf = jpegToPdf({ jpeg, pixelWidth: 20, pixelHeight: 10, widthMm: 25.4 * 2, heightMm: 25.4, bleedMm: 0 });
    const text = Buffer.from(pdf).toString("latin1");
    expect(text).toContain("/MediaBox [0 0 144.000 72.000]");
    expect(text).toContain("/TrimBox [0.000 0.000 144.000 72.000]");
    expect(Buffer.from(pdf).includes(jpeg)).toBe(true);

    const start = Number(text.match(/startxref\n(\d+)/)[1]);
    expect(text.slice(start, start + 4)).toBe("xref");
    const positions = [...text.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map((match) => Number(match[1]));
    expect(positions).toHaveLength(5);
    positions.forEach((position, i) => expect(text.slice(position)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
  });
});
