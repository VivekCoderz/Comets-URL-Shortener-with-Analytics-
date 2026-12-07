"use client";

import { useState } from "react";
import { buildUtmUrl, UTM_PRESETS, utmValue } from "@/lib/utm";

// UTM link builder on /utm-link-builder. Runs only in the browser: nothing
// is sent to our server unless the user presses "Shorten it" and then
// Shorten in the box at the top of the page.

// One row per UTM tag: the label, a short hint and an example placeholder.
const TAGS = [
  ["source", "Where the link is shared", "instagram"],
  ["medium", "The type of channel", "social"],
  ["campaign", "The campaign or event name", "diwali-sale-2026"],
  ["term", "Optional: paid search keyword", "running-shoes"],
  ["content", "Optional: which ad or button", "story-link"],
];

const field =
  "rounded-lg border border-white/15 bg-white/10 px-3 py-2.5 text-white outline-none placeholder:text-zinc-400 focus:border-orange-400";

export default function UtmLinkBuilder() {
  const [url, setUrl] = useState("");
  const [tags, setTags] = useState({ source: "", medium: "", campaign: "", term: "", content: "" });
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");

  const link = url.trim() ? buildUtmUrl(url, tags) : null;

  // Tags the user typed that become empty after cleaning (e.g. only Hindi
  // letters or only symbols). They are left out of the link, so we say so.
  const dropped = Object.keys(tags).filter((name) => tags[name].trim() && !utmValue(tags[name]));

  function setTag(name, value) {
    setTags((current) => ({ ...current, [name]: value }));
  }

  // The clipboard can be blocked (permission denied, or the page is not
  // https), so a failure shows a short message instead of doing nothing.
  async function copy() {
    setCopyError("");
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopyError("Could not copy. Select the link above and copy it by hand.");
    }
  }

  // Puts the tagged link in the shortener box at the top of the page
  // (same as the WhatsApp link builder).
  function shorten() {
    const input = document.querySelector('input[name="longUrl"]');
    if (!input) return;
    input.value = link;
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    input.focus();
  }

  return (
    <section aria-labelledby="utm-builder" className="rounded-2xl border border-orange-400/30 bg-orange-400/5 p-5 sm:p-6">
      <h2 id="utm-builder" className="text-2xl font-bold sm:text-3xl">
        UTM link builder
      </h2>
      <p className="mt-1 text-sm text-zinc-300">
        Add UTM tags to any link so Google Analytics (or the analytics on that site) shows where each visitor came from.
      </p>

      <label className="mt-5 flex flex-col gap-1 text-sm font-medium">
        Website URL
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="https://example.com/sale"
          className={field}
        />
      </label>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-zinc-400">Quick fill:</span>
        {Object.entries(UTM_PRESETS).map(([label, preset]) => (
          <button
            key={label}
            type="button"
            onClick={() => setTags((current) => ({ ...current, ...preset }))}
            className="rounded-full border border-white/15 px-3 py-1 hover:border-orange-300 hover:text-orange-300"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {TAGS.map(([name, hint, example]) => (
          <label key={name} className="flex flex-col gap-1 text-sm font-medium">
            <span>
              utm_{name} <span className="font-normal text-zinc-400">· {hint}</span>
            </span>
            <input
              value={tags[name]}
              onChange={(e) => setTag(name, e.target.value)}
              maxLength={100}
              autoComplete="off"
              placeholder={example}
              className={field}
            />
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-zinc-400">
        Values are made lower case and spaces become dashes (e.g. &quot;Diwali Sale&quot; → &quot;{utmValue("Diwali Sale")}&quot;), so
        your reports don&apos;t split one source into two.
      </p>

      {dropped.length > 0 && (
        <p className="mt-2 text-sm text-amber-300">
          {dropped.map((name) => `utm_${name}`).join(", ")} left out: use English letters, numbers, dots, dashes or
          underscores.
        </p>
      )}

      {url.trim() && !link && (
        <p className="mt-3 text-sm text-red-300">Please enter the full address, starting with https:// or http://.</p>
      )}

      {link && (
        <div className="mt-4 flex flex-col gap-3">
          <p className="break-all rounded-lg bg-black/30 px-3 py-2 font-mono text-sm text-orange-200">{link}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10">
              {copied ? "Copied!" : "Copy link"}
            </button>
            <button type="button" onClick={shorten} className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600">
              Shorten it ↑
            </button>
          </div>
          {copyError && <p className="text-sm text-red-300">{copyError}</p>}
        </div>
      )}
    </section>
  );
}
