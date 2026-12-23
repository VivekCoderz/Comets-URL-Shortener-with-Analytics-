import { shortUrlFor } from "@/lib/links";
import { siteUrl } from "@/lib/site";
import { unsubscribeUrl } from "@/lib/emailPrefs";

// The two emails we send: subject, plain text and HTML.
// Sign-up doesn't check that an email address is really yours, so an email may
// reach a stranger. That is why it holds only short links and numbers, never
// text somebody typed (name, link title, destination).

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const number = (n) => n.toLocaleString("en-IN");
const clicksText = (n) => `${number(n)} click${n === 1 ? "" : "s"}`;

// "2026-12-14" → "14 Dec"
const dayText = (day) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

// The same content as plain text and as HTML (inline styles: mail apps ignore
// style sheets). `rows` = [[left, right], …]; `right` may be empty.
function layout({ user, kind, title, intro, rows, outro, button }) {
  const stopUrl = unsubscribeUrl(user._id, kind);
  const stopNote = "Aapko yeh email isliye mila kyunki is address se CometURL par account bana hai.";

  const text = [
    title,
    "",
    intro,
    "",
    ...rows.map(([left, right]) => (right ? `${left}: ${right}` : left)),
    "",
    outro,
    "",
    `${button.label}: ${button.url}`,
    "",
    "--",
    stopNote,
    `Yeh emails band karein: ${stopUrl}`,
  ].join("\n");

  const rowsHtml = rows
    .map(
      ([left, right]) =>
        `<tr><td style="padding:10px 0;border-top:1px solid #e4e4e7;word-break:break-all">${escapeHtml(left)}</td>` +
        `<td style="padding:10px 0 10px 16px;border-top:1px solid #e4e4e7;text-align:right;white-space:nowrap;font-weight:600">${escapeHtml(right)}</td></tr>`,
    )
    .join("");
  const html =
    `<!doctype html><html lang="hi-Latn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>` +
    `<body style="margin:0;background:#f4f4f5;padding:24px 12px;font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#18181b">` +
    `<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px 24px">` +
    `<p style="margin:0 0 20px;font-weight:700;color:#050b2b">CometURL</p>` +
    `<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3">${escapeHtml(title)}</h1>` +
    `<p style="margin:0 0 16px">${escapeHtml(intro)}</p>` +
    `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:15px">${rowsHtml}</table>` +
    `<p style="margin:16px 0 20px">${escapeHtml(outro)}</p>` +
    `<a href="${escapeHtml(button.url)}" style="display:inline-block;background:#c2410c;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px">${escapeHtml(button.label)}</a>` +
    `</div><p style="max-width:520px;margin:16px auto 0;font-size:12px;color:#52525b;text-align:center">${escapeHtml(stopNote)}<br>` +
    `<a href="${escapeHtml(stopUrl)}" style="color:#52525b">Yeh emails band karein</a></p></body></html>`;

  return { to: user.email, text, html, unsubscribeUrl: stopUrl };
}

// links = the person's links ({ _id, code, domain }) that just got their first click.
export function firstClickEmail(user, links) {
  const one = links.length === 1;
  const title = one ? "Aapke link par pehla click aaya" : `Aapke ${links.length} links par pehla click aaya`;
  return {
    subject: title,
    ...layout({
      user,
      kind: "firstClick",
      title,
      intro: one ? "Badhai ho! Kisi ne aapka link khola:" : "Badhai ho! In links ko pehli baar kisi ne khola:",
      rows: links.map((link) => [shortUrlFor(link.code, link.domain), ""]),
      outro: "Click kis sheher se aaya aur kis phone se, yeh aap dashboard par dekh sakte hain.",
      button: {
        label: "Click ki jaankari dekhein",
        url: one ? `${siteUrl()}/dashboard/links/${links[0]._id}` : `${siteUrl()}/dashboard/links`,
      },
    }),
  };
}

// report = { from, to, clicks, previousClicks, qrClicks, topLinks: [{ code, domain, clicks }] }
export function weeklyReportEmail(user, report) {
  const title = `Pichhle hafte aapke links par ${clicksText(report.clicks)}`;
  const change = report.clicks - report.previousClicks;
  let compared = `Usse pichhle hafte jitne hi (${number(report.previousClicks)}).`;
  if (report.previousClicks === 0) compared = "Usse pichhle hafte koi click nahi tha.";
  else if (change !== 0) {
    compared = `Usse pichhle hafte se ${number(Math.abs(change))} ${change > 0 ? "zyada" : "kam"} (tab ${number(report.previousClicks)} the).`;
  }

  return {
    subject: title,
    ...layout({
      user,
      kind: "weekly",
      title,
      intro: `${dayText(report.from)} se ${dayText(report.to)} tak. ${compared}`,
      rows: [
        ...report.topLinks.map((link) => [shortUrlFor(link.code, link.domain), clicksText(link.clicks)]),
        ...(report.qrClicks > 0 ? [["QR code se aaye", clicksText(report.qrClicks)]] : []),
      ],
      outro: "Sheher, phone aur website ke hisaab se poori report dashboard par hai.",
      button: { label: "Poori report dekhein", url: `${siteUrl()}/dashboard` },
    }),
  };
}
