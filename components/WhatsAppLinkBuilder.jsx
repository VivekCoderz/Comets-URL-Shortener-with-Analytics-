"use client";

import { useState } from "react";

// Builds a WhatsApp click-to-chat link (https://wa.me/<number>?text=<message>)
// on /whatsapp-link-shortener. Runs only in the browser: the number and
// message are never sent to our server unless the user shortens the link.

// wa.me wants the full number in digits only: country code + number,
// no "+", spaces, dashes or leading zero.
export function buildWhatsAppLink(countryCode, phone, message) {
  const code = String(countryCode).replace(/\D/g, "");
  let number = String(phone).replace(/\D/g, "").replace(/^0+/, "");
  // Someone typed the country code in the number box too (e.g. 9198…).
  if (number.startsWith(code) && number.length > 10) number = number.slice(code.length);
  const full = `${code}${number}`;
  if (full.length < 8 || full.length > 15) return null; // E.164 allows at most 15 digits
  const text = message.trim();
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

const field =
  "rounded-lg border border-white/15 bg-white/10 px-3 py-2.5 text-white outline-none placeholder:text-zinc-400 focus:border-orange-400";

export default function WhatsAppLinkBuilder() {
  const [countryCode, setCountryCode] = useState("91");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  const link = phone ? buildWhatsAppLink(countryCode, phone, message) : null;

  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  // Puts the link in the shortener box at the top of the page.
  function shorten() {
    const input = document.querySelector('input[name="longUrl"]');
    if (!input) return;
    input.value = link;
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    input.focus();
  }

  return (
    <section aria-labelledby="wa-builder" className="rounded-2xl border border-emerald-400/30 bg-emerald-400/5 p-5 sm:p-6">
      <h2 id="wa-builder" className="text-2xl font-bold sm:text-3xl">
        WhatsApp link generator
      </h2>
      <p className="mt-1 text-sm text-zinc-300">
        Make a link that opens a WhatsApp chat with you, with your message already typed.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-[7rem_1fr]">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Country code
          <span className="flex items-center gap-1">
            <span className="text-zinc-400">+</span>
            <input
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              className={`${field} w-full`}
            />
          </span>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          WhatsApp number
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="98765 43210"
            className={field}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
          Message (optional)
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Hi! I saw your post and want to know more."
            className={field}
          />
        </label>
      </div>

      {phone && !link && <p className="mt-3 text-sm text-red-300">Please check the number: it looks too short or too long.</p>}

      {link && (
        <div className="mt-4 flex flex-col gap-3">
          <p className="break-all rounded-lg bg-black/30 px-3 py-2 font-mono text-sm text-emerald-200">{link}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
              {copied ? "Copied!" : "Copy link"}
            </button>
            <a href={link} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
              Test it
            </a>
            <button type="button" onClick={shorten} className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600">
              Shorten it ↑
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
