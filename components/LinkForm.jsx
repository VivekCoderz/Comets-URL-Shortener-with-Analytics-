"use client";

import { useEffect, useRef, useState } from "react";
import { addUtm, UTM_PRESETS } from "@/lib/utm";
import DuplicatePrompt from "@/components/DuplicatePrompt";
import { track } from "@/lib/analytics";
import { getEnv } from "@/lib/env";
import {
  expiresAtSchema,
  firstIssue,
  linkPasswordSchema,
  longUrlSchema,
  maxClicksSchema,
  UNSAFE_URL_MESSAGE,
  UNSAFE_URL_STATUS,
} from "@/lib/validators";

// "comets.vercel.app/" shown in front of the alias box (screen 01).
const shortHost = `${new URL(getEnv({ publicOnly: true }).NEXT_PUBLIC_BASE_URL).host}/`;

// Error codes from POST /api/links that are about the alias (PRD sections 9 and 9.1).
// These show under the alias box; every other error shows under the URL box.
const ALIAS_ERRORS = ["ALIAS_TAKEN", "INVALID_ALIAS", "RESERVED_ALIAS"];

// Today's link quota { limit, used, remaining } from GET /api/auth/me (CMT-44),
// or null if it can't be read. Then the chip is simply not shown; the server
// still enforces the limit.
async function fetchQuota() {
  try {
    const res = await fetch("/api/auth/me");
    if (!res.ok) return null;
    const body = await res.json();
    return body.quota ?? null;
  } catch {
    return null;
  }
}

// The user's active custom domains (GET /api/domains), e.g. ["go.brand.com"].
// [] when they have none or the list can't be read.
async function fetchActiveDomains() {
  try {
    const res = await fetch("/api/domains");
    if (!res.ok) return [];
    const body = await res.json();
    return (body.domains ?? []).filter((d) => d.status === "active").map((d) => d.hostname);
  } catch {
    return [];
  }
}

// The "paste a long URL → Shorten" form, used on two pages:
//   variant="hero" → home page, dark background (screens 01 and 03)
//   variant="card" → /dashboard/links, white card (screen 06)
// It works for guests and logged-in users: the browser sends the login cookie
// by itself, and POST /api/links decides who owns the new link (PRD FR-03).
//
// After Shorten it calls onCreated(link, { existing }):
//   existing: false → a new link was made
//   existing: true  → the user chose "Use existing link" in the duplicate prompt
//
// Card variant only (logged-in users, CMT-44):
//   • "37 of 50 left today", read from GET /api/auth/me and read again after
//     each create. At 0 the Shorten button is disabled (the server also refuses).
//   • 🔒 Password chip: protects the new link with a password (6–128 characters).
//   • ⏰ Expiry and 🔢 Click limit chips (PRD FR-08, CMT-32): the link stops
//     working after a date and time, or after that many clicks. Same rules as
//     the API (expiresAtSchema, maxClicksSchema). Both can be changed later in
//     the Edit popup on the links list.
//
// Hero variant only (the tabs on the home page, components/home/HomeTools.jsx):
//   text      other wording: { urlLabel, placeholder, button, loading, advanced,
//             aliasLabel, aliasPlaceholder, urlError }. Missing ones stay English.
//   urlField  shown instead of the URL box. It must contain an input named
//             "longUrl" (the WhatsApp tab builds the address from a number).
//
// analyticsSource: "home" | "landing" for the optional Google Analytics event
// (default: "home" for the hero, "dashboard" for the card).
export default function LinkForm({ variant = "hero", onCreated, analyticsSource, text = {}, urlField = null }) {
  const formRef = useRef(null);
  const [error, setError] = useState(""); // shown under the URL box
  const [aliasError, setAliasError] = useState(""); // shown under the alias box
  const [loading, setLoading] = useState(false);
  // Home page: the alias sits behind "Advanced options" (screens 01 and 03).
  const [showAdvanced, setShowAdvanced] = useState(false);
  // Set when the server says "you already shortened this URL" (FR-04b).
  // `request` is kept so "Create a new one" can send the same thing again.
  const [duplicate, setDuplicate] = useState(null); // { existing, request } | null
  const [duplicateError, setDuplicateError] = useState("");
  // Card variant: today's quota { limit, used, remaining }, null until loaded.
  const [quota, setQuota] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [showExpiry, setShowExpiry] = useState(false);
  const [showMaxClicks, setShowMaxClicks] = useState(false);
  const [limitError, setLimitError] = useState(""); // expiry or click limit
  // UTM builder (card only): tags added to the long URL before shortening.
  const [showUtm, setShowUtm] = useState(false);
  const [utm, setUtm] = useState({ source: "", medium: "", campaign: "" });
  // Card only: the user's working custom domains, for the "Domain" picker.
  const [domains, setDomains] = useState([]);

  const isCard = variant === "card";

  // Load the quota once when the dashboard form appears.
  // `ignore` stops a late answer from updating a form that is already gone.
  useEffect(() => {
    if (!isCard) return;
    let ignore = false;
    fetchQuota().then((latest) => {
      if (!ignore && latest) setQuota(latest);
    });
    fetchActiveDomains().then((list) => {
      if (!ignore) setDomains(list);
    });
    return () => {
      ignore = true;
    };
  }, [isCard]);

  async function loadQuota() {
    const latest = await fetchQuota();
    if (latest) setQuota(latest);
  }

  // Sends one create request and handles every kind of answer.
  async function createLink(request) {
    setLoading(true);
    try {
      const res = await fetch("/api/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const body = await res.json().catch(() => null);

      if (!res.ok) {
        // Every API error is { error: { code, message } } (PRD section 9).
        // 422 = Safe Browsing flagged the URL (CMT-50): always the same clear text.
        const message =
          res.status === UNSAFE_URL_STATUS
            ? UNSAFE_URL_MESSAGE
            : (body?.error?.message ??
              "Something went wrong. Please try again.");
        if (duplicate)
          setDuplicateError(message); // popup is open: show it there
        else if (ALIAS_ERRORS.includes(body?.error?.code))
          setAliasError(message);
        else setError(message);
        return;
      }

      // 200 { duplicate: true, existing }: nothing was created yet, ask the user.
      if (body?.duplicate) {
        setDuplicate({ existing: body.existing, request });
        return;
      }

      // 201 { link }: done. Analytics gets only where and whether an alias
      // was used, never the link itself (lib/analytics.js).
      track("url_shortened", {
        source: analyticsSource ?? (isCard ? "dashboard" : "home"),
        has_alias: Boolean(request.alias),
      });
      formRef.current?.reset();
      setShowPassword(false);
      setShowExpiry(false);
      setShowMaxClicks(false);
      setDuplicate(null);
      onCreated?.(body.link, { existing: false });
    } catch {
      const message =
        "Could not reach the server. Check your connection and try again.";
      if (duplicate) setDuplicateError(message);
      else setError(message);
    } finally {
      setLoading(false);
      // The count changes after a create (and a 429 means our number was old).
      if (isCard) loadQuota();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setAliasError("");
    setPasswordError("");
    setLimitError("");
    const form = new FormData(event.currentTarget);

    // Same URL rules as the server (lib/validators.js), so obvious mistakes
    // are shown at once without a request.
    const parsed = longUrlSchema.safeParse(form.get("longUrl") ?? "");
    if (!parsed.success) {
      setError(text.urlError ?? firstIssue(parsed.error));
      return;
    }

    // The alias rules (length, characters, reserved words) are checked by the
    // server (CMT-16), which sends a clear message we show under the box.
    const request = { longUrl: parsed.data };
    if (isCard && showUtm) {
      request.longUrl = addUtm(parsed.data, utm);
      // Tags can push a long URL past the limit: check again.
      const tagged = longUrlSchema.safeParse(request.longUrl);
      if (!tagged.success) {
        setError(firstIssue(tagged.error));
        return;
      }
    }
    const alias = String(form.get("alias") ?? "").trim();
    if (alias) request.alias = alias;
    // Custom domain picker (card only, shown when the user has one).
    const domain = String(form.get("domain") ?? "");
    if (isCard && domain) request.domain = domain;

    // Password chip (card only). An empty box means "no password".
    const password = String(form.get("password") ?? "");
    if (isCard && showPassword && password.trim()) {
      const checked = linkPasswordSchema.safeParse(password);
      if (!checked.success) {
        setPasswordError(firstIssue(checked.error));
        return;
      }
      request.password = checked.data;
    }

    // ⏰ Expiry chip (card only). The box is in the browser's own time; the
    // server needs a timezone, so we send toISOString() (UTC, ends in "Z").
    const expiresInput = String(form.get("expiresAt") ?? "");
    if (isCard && showExpiry && expiresInput) {
      const when = new Date(expiresInput);
      const checked = expiresAtSchema.safeParse(
        Number.isNaN(when.getTime()) ? "" : when.toISOString(),
      );
      if (!checked.success) {
        setLimitError(firstIssue(checked.error));
        return;
      }
      request.expiresAt = when.toISOString();
    }

    // 🔢 Click limit chip (card only): a whole number, 1 or more.
    const maxInput = String(form.get("maxClicks") ?? "").trim();
    if (isCard && showMaxClicks && maxInput) {
      const checked = maxClicksSchema.safeParse(Number(maxInput));
      if (!checked.success) {
        setLimitError(firstIssue(checked.error));
        return;
      }
      request.maxClicks = checked.data;
    }

    await createLink(request);
  }

  function useExisting() {
    const { existing } = duplicate;
    formRef.current?.reset();
    setDuplicate(null);
    setDuplicateError("");
    onCreated?.(existing, { existing: true });
  }

  function createNew() {
    setDuplicateError("");
    // Same request again; forceNew tells the server to skip the duplicate check.
    createLink({ ...duplicate.request, forceNew: true });
  }

  function closePrompt() {
    setDuplicate(null);
    setDuplicateError("");
  }

  const isHero = variant === "hero";

  const urlInput = (
    <label className="relative flex flex-1 items-center">
      <span className="sr-only">{text.urlLabel ?? "Long URL"}</span>
      {isHero && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-4 text-zinc-400"
        >
          🔗
        </span>
      )}
      <input
        name="longUrl"
        type="url"
        inputMode="url"
        autoComplete="off"
        aria-invalid={Boolean(error)}
        placeholder={
          isHero
            ? (text.placeholder ?? "Paste a long link…")
            : "https://example.com/events/geeta-fest-2026"
        }
        className={
          isHero
            ? "w-full rounded-xl bg-white py-3.5 pr-4 pl-11 text-zinc-900 outline-none placeholder:text-zinc-400 focus:ring-4 focus:ring-orange-400/40"
            : "w-full rounded-xl border border-zinc-300 px-4 py-3 text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
        }
      />
    </label>
  );

  // No links left today: Shorten can't be used until midnight (India time).
  const outOfLinks = isCard && quota !== null && quota.remaining <= 0;

  const button = (
    <button
      type="submit"
      disabled={loading || outOfLinks}
      className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-7 py-3.5 font-semibold text-white shadow-lg shadow-orange-500/30 hover:opacity-90 disabled:opacity-60"
    >
      {loading && !duplicate
        ? (text.loading ?? "Shortening…")
        : isHero
          ? (text.button ?? "Shorten ⚡")
          : "Shorten"}
    </button>
  );

  const errorText = (message, id) =>
    message && (
      <p
        id={id}
        role="alert"
        className={`mt-2 text-sm ${isHero ? "text-red-300" : "text-red-600"}`}
      >
        {message}
      </p>
    );

  // Only exists while the server has reported a duplicate.
  const prompt = duplicate && (
    <DuplicatePrompt
      existing={duplicate.existing}
      busy={loading}
      error={duplicateError}
      onUseExisting={useExisting}
      onCreateNew={createNew}
      onClose={closePrompt}
    />
  );

  // noValidate: skip the browser's own popups so our messages show instead.
  if (isHero) {
    return (
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="w-full rounded-2xl border border-white/10 bg-white/5 p-3 text-left backdrop-blur"
      >
        {/* One column on phones (screen 03), one row from small screens up (screen 01). */}
        <div className={`flex flex-col gap-3 ${urlField ? "" : "sm:flex-row"}`}>
          {urlField ?? urlInput}
          {button}
        </div>
        {errorText(error, "url-error")}

        {/* ⚙ Advanced options → comets.vercel.app/ [custom-alias (optional)] (screen 01) */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 px-1 text-sm">
          <button
            type="button"
            onClick={() => setShowAdvanced((open) => !open)}
            aria-expanded={showAdvanced}
            aria-controls="advanced-options"
            className="text-zinc-300 hover:text-white"
          >
            ⚙ {text.advanced ?? "Advanced options"}
          </button>
          {showAdvanced && (
            <label id="advanced-options" className="flex items-center gap-2">
              <span className="font-mono text-xs text-zinc-400">
                {shortHost}
              </span>
              <input
                name="alias"
                autoComplete="off"
                spellCheck={false}
                aria-label={text.aliasLabel ?? "Custom alias (optional)"}
                aria-invalid={Boolean(aliasError)}
                placeholder={text.aliasPlaceholder ?? "custom-alias (optional)"}
                className="w-48 rounded-lg border border-dashed border-white/30 bg-white/5 px-3 py-1.5 text-white outline-none placeholder:text-zinc-400 focus:border-orange-400"
              />
            </label>
          )}
        </div>
        {errorText(aliasError, "alias-error")}
        {prompt}
      </form>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Create a short link</h2>
        {/* "● 37 of 50 left today" (screen 06). */}
        {quota && (
          <p
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              outOfLinks
                ? "bg-red-50 text-red-700"
                : "bg-emerald-50 text-emerald-700"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${outOfLinks ? "bg-red-500" : "bg-emerald-500"}`}
            />
            {quota.remaining} of {quota.limit} left today
          </p>
        )}
      </div>
      {/* URL · / alias (optional) · Shorten, in one row (screen 06). */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex flex-1 flex-col">
          {urlInput}
          {errorText(error, "url-error")}
        </div>
        {domains.length > 0 && (
          <select
            name="domain"
            aria-label="Domain"
            defaultValue=""
            className="rounded-xl border border-zinc-300 bg-white px-3 py-3 text-zinc-900 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100 sm:w-52"
          >
            <option value="">{shortHost.slice(0, -1)}</option>
            {domains.map((hostname) => (
              <option key={hostname} value={hostname}>
                {hostname}
              </option>
            ))}
          </select>
        )}
        <div className="flex flex-col sm:w-56">
          <input
            name="alias"
            autoComplete="off"
            spellCheck={false}
            aria-label="Custom alias (optional)"
            aria-invalid={Boolean(aliasError)}
            placeholder="/ alias (optional)"
            className="w-full rounded-xl border border-zinc-300 px-4 py-3 text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
          />
          {errorText(aliasError, "alias-error")}
        </div>
        {button}
      </div>

      {outOfLinks && (
        <p role="status" className="mt-2 text-sm text-red-600">
          You have used all {quota.limit} links for today. You can create more
          after midnight (India time).
        </p>
      )}

      {/* Advanced: 🔒 Password, 🏷️ UTM tags, ⏰ Expiry, 🔢 Click limit (screen 06). */}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-zinc-500">Advanced:</span>
        <button
          type="button"
          onClick={() => {
            setShowPassword((open) => !open);
            setPasswordError("");
          }}
          aria-expanded={showPassword}
          aria-controls="link-password"
          className={`rounded-full border px-3 py-1 ${
            showPassword
              ? "border-orange-300 bg-orange-50 text-orange-700"
              : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          🔒 Password
        </button>
        <button
          type="button"
          onClick={() => setShowUtm((open) => !open)}
          aria-expanded={showUtm}
          aria-controls="link-utm"
          className={`rounded-full border px-3 py-1 ${
            showUtm
              ? "border-orange-300 bg-orange-50 text-orange-700"
              : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          🏷️ UTM tags
        </button>
        <button
          type="button"
          onClick={() => {
            setShowExpiry((open) => !open);
            setLimitError("");
          }}
          aria-expanded={showExpiry}
          aria-controls="link-expiry"
          className={`rounded-full border px-3 py-1 ${
            showExpiry
              ? "border-orange-300 bg-orange-50 text-orange-700"
              : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          ⏰ Expiry
        </button>
        <button
          type="button"
          onClick={() => {
            setShowMaxClicks((open) => !open);
            setLimitError("");
          }}
          aria-expanded={showMaxClicks}
          aria-controls="link-max-clicks"
          className={`rounded-full border px-3 py-1 ${
            showMaxClicks
              ? "border-orange-300 bg-orange-50 text-orange-700"
              : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          🔢 Click limit
        </button>
        {showPassword && (
          <input
            id="link-password"
            name="password"
            type="password"
            autoComplete="new-password"
            aria-label="Link password"
            aria-invalid={Boolean(passwordError)}
            placeholder="Link password (6+ characters)"
            className="w-64 rounded-lg border border-zinc-300 px-3 py-1.5 text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
          />
        )}
        {showExpiry && (
          <input
            id="link-expiry"
            name="expiresAt"
            type="datetime-local"
            aria-label="Expires on (your local time)"
            aria-invalid={Boolean(limitError)}
            title="The link stops working at this date and time (your local time)"
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
          />
        )}
        {showMaxClicks && (
          <input
            id="link-max-clicks"
            name="maxClicks"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            aria-label="Click limit"
            aria-invalid={Boolean(limitError)}
            placeholder="Stop after … clicks"
            className="w-44 rounded-lg border border-zinc-300 px-3 py-1.5 text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
          />
        )}
      </div>
      {errorText(passwordError, "password-error")}
      {errorText(limitError, "limit-error")}
      {showUtm && (
        <fieldset id="link-utm" className="mt-3 flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50/60 p-3 text-sm">
          <legend className="sr-only">UTM tags</legend>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-zinc-500">Quick pick:</span>
            {Object.entries(UTM_PRESETS).map(([label, preset]) => (
              <button
                key={label}
                type="button"
                onClick={() => setUtm((current) => ({ ...current, ...preset }))}
                className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-xs hover:border-orange-300"
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {["source", "medium", "campaign"].map((field) => (
              <input
                key={field}
                value={utm[field]}
                onChange={(event) => setUtm((current) => ({ ...current, [field]: event.target.value }))}
                aria-label={`utm_${field}`}
                placeholder={`utm_${field}${field === "campaign" ? " (e.g. fest-2026)" : ""}`}
                className="rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
              />
            ))}
          </div>
          <p className="text-xs text-zinc-500">Added to the long URL when you press Shorten, so Google Analytics on that site knows where visitors came from.</p>
        </fieldset>
      )}
      {prompt}
    </form>
  );
}
