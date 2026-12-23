"use client";

import Link from "next/link";
import { useState } from "react";
import LinkForm from "@/components/LinkForm";
import { buildWhatsAppLink } from "@/components/WhatsAppLinkBuilder";
import { HOME_TEXT } from "@/lib/homeText";

// The box at the top of the home page, with tabs above it: Short link, QR code,
// WhatsApp link, Google review QR. All four make a normal short link with the
// same form (components/LinkForm.jsx) and end on the same result screen, which
// already has the QR designer. The tabs only change the words, the help line
// and, for WhatsApp, the boxes to fill in.
//   lang  "en" | "hi" (lib/homeText.js)
//   tabs  false on the landing pages: only the plain form

const TOOLS = [
  ["link", "🔗"],
  ["qr", "🔳"],
  ["whatsapp", "💬"],
  ["review", "⭐"],
];

export default function HomeTools({ lang, tabs, source, onCreated }) {
  const [tool, setTool] = useState("link");
  const { form, tools } = HOME_TEXT[lang];
  const current = tools[tool];

  if (!tabs) return <LinkForm variant="hero" analyticsSource={source} onCreated={onCreated} />;

  const isWhatsApp = tool === "whatsapp";

  return (
    <div>
      <div role="group" aria-label={tools.groupLabel} className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TOOLS.map(([id, icon]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tool === id}
            onClick={() => setTool(id)}
            className={`rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors ${
              tool === id
                ? "border-white bg-white text-zinc-900"
                : "border-white/15 bg-[#0a1238] text-zinc-200 hover:border-white/40"
            }`}
          >
            <span aria-hidden="true">{icon}</span> {tools[id].label}
          </button>
        ))}
      </div>

      {/* A new form when switching to or from WhatsApp, so an old error message
          doesn't stay. Between the other tabs a pasted link is kept. */}
      <LinkForm
        key={isWhatsApp ? "whatsapp" : "url"}
        variant="hero"
        analyticsSource={source}
        onCreated={onCreated}
        text={{
          ...form,
          placeholder: current.placeholder,
          button: current.button,
          urlError: isWhatsApp ? current.phoneError : form.urlError,
        }}
        urlField={isWhatsApp ? <WhatsAppFields text={current} /> : null}
      />

      {current.hint && (
        <p className="mt-3 px-1 text-left text-sm text-zinc-300">
          {current.hint}{" "}
          <Link href={current.guide[1]} className="font-semibold whitespace-nowrap text-orange-300 hover:text-orange-200">
            {current.guide[0]} →
          </Link>
        </p>
      )}
    </div>
  );
}

const box =
  "w-full rounded-xl bg-white px-4 py-3 text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-4 focus:ring-orange-400/40";

// Number + message → a wa.me address in a hidden "longUrl" input, which
// LinkForm sends like a pasted link. An unfinished number leaves it empty.
function WhatsAppFields({ text }) {
  const [countryCode, setCountryCode] = useState("91");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-3 text-sm font-medium text-zinc-200">
      <input type="hidden" name="longUrl" value={buildWhatsAppLink(countryCode, phone, message) ?? ""} />
      <label className="flex flex-col justify-end gap-1">
        {text.code}
        <span className="relative flex items-center">
          <span aria-hidden="true" className="absolute left-3 text-zinc-500">+</span>
          <input
            value={countryCode}
            onChange={(event) => setCountryCode(event.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            className={`${box} pl-7`}
          />
        </span>
      </label>
      <label className="flex flex-col justify-end gap-1">
        {text.phone}
        <input
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          type="tel"
          autoComplete="tel-national"
          placeholder="98765 43210"
          className={box}
        />
      </label>
      <label className="col-span-2 flex flex-col gap-1">
        {text.message}
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder={text.messagePlaceholder}
          className={box}
        />
      </label>
    </div>
  );
}
