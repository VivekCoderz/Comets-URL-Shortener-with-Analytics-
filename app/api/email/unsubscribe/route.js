import { z } from "zod";
import { connectDB } from "@/lib/db";
import { EMAIL_KINDS, validUnsubscribe } from "@/lib/emailPrefs";
import { UserModel } from "@/models/User";

// The "Yeh emails band karein" link in every email (lib/emailPrefs.js).
// /api/email/unsubscribe?u=<user id>&k=firstClick|weekly&t=<signature>
//
//   GET   shows a small page with a button. It changes nothing, because mail
//         scanners open every link in an email.
//   POST  turns the emails off: from that button, or from the mail app's own
//         "Unsubscribe" button (RFC 8058, no page and no login).
// A plain HTML answer, not a page of the app, so it works without JavaScript.

const querySchema = z.object({
  u: z.string().regex(/^[0-9a-f]{24}$/),
  t: z.string().max(100),
  k: z.enum([...EMAIL_KINDS, "all"]),
});

const KIND_TEXT = { firstClick: "Pehle click ka email", weekly: "Hafte ki report" };
const DONE_TEXT = {
  firstClick: "Pehle click ka email band ho gaya",
  weekly: "Hafte ki report band ho gayi",
  all: "Saare emails band ho gaye",
};

function page(status, title, body) {
  const html = `<!doctype html><html lang="hi-Latn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · CometURL</title><style>
body{margin:0;background:#fafafa;color:#18181b;font:16px/1.5 system-ui,sans-serif}
main{max-width:26rem;margin:12vh auto 0;padding:0 1.25rem}
h1{font-size:1.5rem;line-height:1.3;margin:0 0 .75rem}
form{display:flex;flex-direction:column;gap:.75rem;margin:1.5rem 0}
button{font:inherit;font-weight:600;padding:.75rem 1rem;border-radius:.5rem;border:1px solid #d4d4d8;background:#fff;color:inherit;cursor:pointer}
button:first-child{background:#c2410c;border-color:#c2410c;color:#fff}
a{color:#c2410c}</style></head><body><main><h1>${title}</h1>${body}</main></body></html>`;
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex", "cache-control": "no-store" },
  });
}

// The checked query, or null for a broken or forged link.
function readQuery(request, extra = {}) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = querySchema.safeParse({ ...params, ...extra });
  return parsed.success && validUnsubscribe(parsed.data.u, parsed.data.t) ? parsed.data : null;
}

const badLink = () =>
  page(400, "Yeh link sahi nahi hai", '<p>Email settings aap <a href="/dashboard/emails">dashboard</a> se bhi badal sakte hain.</p>');

export async function GET(request) {
  const query = readQuery(request);
  if (!query) return badLink();
  const one = query.k === "all" ? "" : `<button name="k" value="${query.k}">${KIND_TEXT[query.k]} band karein</button>`;
  return page(
    200,
    "CometURL ke emails band karein?",
    `<p>Aapke links aur unke clicks par koi asar nahi padega.</p><form method="post">${one}<button name="k" value="all">Saare emails band karein</button></form>`,
  );
}

export async function POST(request) {
  // Our own button sends k; a mail app's button only has the k in the address.
  const form = await request.formData().catch(() => null);
  const choice = form?.get("k");
  const query = readQuery(request, choice ? { k: choice } : {});
  if (!query) return badLink();

  const kinds = query.k === "all" ? EMAIL_KINDS : [query.k];
  await connectDB();
  await UserModel.updateOne({ _id: query.u }, { $set: Object.fromEntries(kinds.map((kind) => [`emailPrefs.${kind}`, false])) });
  return page(
    200,
    DONE_TEXT[query.k],
    '<p>Dobara chalu karna ho to <a href="/dashboard/emails">dashboard ki email settings</a> mein jaayein.</p>',
  );
}
