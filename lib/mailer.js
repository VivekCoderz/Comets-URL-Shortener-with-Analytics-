import { randomUUID } from "node:crypto";
import { hostname } from "node:os";
import tls from "node:tls";
import { getEnv } from "@/lib/env";
import { SITE_NAME } from "@/lib/site";

// Sends emails through the team's own Gmail account (smtp.gmail.com).
//
// Why Gmail: services like Resend or Brevo need a domain of our own before
// they deliver properly to other people, and we don't have one yet. When we
// do, only this file has to change.
//
// Off until both GMAIL_USER and GMAIL_APP_PASSWORD are set (lib/env.js): then
// emailConfig() is null and nothing is ever sent (lib/emailAlerts.js).
//
// SMTP is a short text conversation: we send one line, Gmail answers with a
// 3-digit code (2xx / 3xx = go on, 4xx / 5xx = no). That is small enough to
// write here, so there is no extra package.

const HOST = "smtp.gmail.com";
const PORT = 465; // TLS from the first byte; Vercel only blocks port 25
const TIMEOUT_MS = 10_000;

// { provider: "resend", apiKey, from } | { provider: "gmail", user, pass } | null
// Also off on a laptop: the links in the emails would point to localhost.
export function emailConfig() {
  const { GMAIL_USER, GMAIL_APP_PASSWORD, RESEND_API_KEY, RESEND_FROM_EMAIL, NEXT_PUBLIC_BASE_URL } = getEnv();
  if (!NEXT_PUBLIC_BASE_URL.startsWith("https://")) return null;

  const apiKey = RESEND_API_KEY?.trim();
  const from = RESEND_FROM_EMAIL?.trim();
  if (apiKey && from) return { provider: "resend", apiKey, from };

  // Google shows the app password as "abcd efgh ijkl mnop": drop the spaces.
  const pass = GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  const user = GMAIL_USER?.trim();
  if (!user || !pass) return null;
  return { provider: "gmail", user, pass };
}

// `badRecipient` true: only this one address was refused, others can go on.
export class MailError extends Error {
  constructor(message, { badRecipient = false } = {}) {
    super(message);
    this.badRecipient = badRecipient;
  }
}

async function openResendMailer({ apiKey, from }, fetchImpl = fetch) {
  return {
    async send({ to, subject, text, html, unsubscribeUrl }) {
      if (!/^[^\s<>"(),:;]+@[^\s<>"(),:;]+$/.test(to)) {
        throw new MailError("not a usable email address", { badRecipient: true });
      }
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: `${SITE_NAME} <${from}>`,
          to: [to],
          subject: String(subject).replace(/[\r\n]+/g, " "),
          text,
          html,
          headers: {
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const message = body?.message ?? `Resend answered ${res.status}`;
        throw new MailError(message, { badRecipient: res.status === 422 });
      }
    },
    close() {},
  };
}

// Opens one connection and logs in. Returns { send(mail), close() }.
// One connection for a whole batch, because Gmail limits how often we log in.
// `connect` and `fetchImpl` are only replaced in tests.
export async function openMailer(
  config,
  { connect = () => tls.connect({ host: HOST, port: PORT, servername: HOST }), fetchImpl = fetch } = {},
) {
  if (config?.provider === "resend") {
    return openResendMailer(config, fetchImpl);
  }
  const { user, pass } = config;
  const socket = connect();
  const nextReply = replyReader(socket);

  async function command(line, expected, label) {
    if (line !== null) socket.write(`${line}\r\n`);
    const reply = await nextReply();
    if (!String(reply.code).startsWith(expected)) {
      // Never put `line` in the message: the AUTH line holds the password.
      throw Object.assign(new MailError(`${label} refused: ${reply.code} ${reply.text}`), { code: reply.code });
    }
  }

  try {
    await command(null, "2", "connection");
    await command(`EHLO ${hostname().replace(/[^a-zA-Z0-9.-]/g, "") || "localhost"}`, "2", "EHLO");
    await command(`AUTH PLAIN ${Buffer.from(`\0${user}\0${pass}`).toString("base64")}`, "2", "login");
  } catch (error) {
    socket.destroy();
    throw error;
  }

  return {
    async send(mail) {
      const message = buildMessage(user, mail); // first: throws on a bad address
      await command(`MAIL FROM:<${user}>`, "2", "sender");
      try {
        await command(`RCPT TO:<${mail.to}>`, "2", "recipient");
      } catch (error) {
        // 5xx here = this address doesn't exist. 5.4.5 is different: it means
        // OUR daily limit is used up, so the whole batch has to stop.
        if (error.code >= 500 && !error.message.includes("5.4.5")) {
          await command("RSET", "2", "reset");
          error.badRecipient = true;
        }
        throw error;
      }
      await command("DATA", "3", "DATA");
      // The body is base64, so no line can be a lone "." (which ends the mail).
      await command(`${message}\r\n.`, "2", "message");
    },
    close() {
      socket.end("QUIT\r\n");
    },
  };
}

// Turns the bytes from the server into replies. A reply can have many lines:
// "250-SIZE" means more follows, "250 OK" (with a space) is the last one.
function replyReader(socket) {
  let buffer = "";
  let text = [];
  let failure = null;
  let waiting = null; // the promise of the command we are waiting for
  const replies = [];

  const deliver = () => {
    if (!waiting) return;
    if (replies.length > 0) waiting.resolve(replies.shift());
    else if (failure) waiting.reject(failure);
    else return;
    waiting = null;
  };
  const fail = (message) => {
    failure ??= new MailError(message);
    deliver();
  };

  socket.setTimeout(TIMEOUT_MS, () => {
    fail("the mail server did not answer in time");
    socket.destroy();
  });
  socket.on("error", (error) => fail(`connection failed: ${error.message}`));
  socket.on("close", () => fail("the mail server closed the connection"));
  socket.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    let end;
    while ((end = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, end).trimEnd();
      buffer = buffer.slice(end + 1);
      text.push(line.slice(4));
      if (line[3] !== "-") {
        replies.push({ code: Number(line.slice(0, 3)), text: text.join(" ") });
        text = [];
      }
    }
    deliver();
  });

  return () =>
    new Promise((resolve, reject) => {
      waiting = { resolve, reject };
      deliver();
    });
}

// ---- The message itself -----------------------------------------------------

const base64Lines = (value) => Buffer.from(value, "utf8").toString("base64").replace(/.{76}(?=.)/g, "$&\r\n");

// Headers are plain ASCII on one line. A line break in a value would let
// someone add headers of their own, so it becomes a space.
function headerText(value) {
  const line = String(value).replace(/[\r\n]+/g, " ");
  if (/^[\x20-\x7e]*$/.test(line)) return line;
  // Other letters (Hindi, emoji) are sent as short base64 pieces (RFC 2047).
  const letters = [...line];
  const pieces = [];
  for (let i = 0; i < letters.length; i += 10) {
    pieces.push(`=?UTF-8?B?${Buffer.from(letters.slice(i, i + 10).join("")).toString("base64")}?=`);
  }
  return pieces.join("\r\n ");
}

// mail = { to, subject, text, html, unsubscribeUrl }
export function buildMessage(from, { to, subject, text, html, unsubscribeUrl }) {
  if (!/^[^\s<>"(),:;]+@[^\s<>"(),:;]+$/.test(to)) {
    throw new MailError("not a usable email address", { badRecipient: true });
  }
  const boundary = `part-${randomUUID()}`;
  const part = (type, body) =>
    [`--${boundary}`, `Content-Type: ${type}; charset=utf-8`, "Content-Transfer-Encoding: base64", "", base64Lines(body)].join("\r\n");

  return [
    `From: ${SITE_NAME} <${from}>`,
    `To: <${to}>`,
    `Subject: ${headerText(subject)}`,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${randomUUID()}@${from.split("@")[1]}>`,
    // Gmail and others show their own "Unsubscribe" button for these two.
    `List-Unsubscribe: <${unsubscribeUrl}>`,
    "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    part("text/plain", text),
    part("text/html", html),
    `--${boundary}--`,
  ].join("\r\n");
}
