"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import CopyButton from "@/components/CopyButton";
import Modal from "@/components/Modal";
import {
  expiresAtSchema,
  firstIssue,
  linkPasswordSchema,
  longUrlSchema,
  MAX_TAGS,
  maxClicksSchema,
  tagsSchema,
  UNSAFE_URL_MESSAGE,
  UNSAFE_URL_STATUS,
} from "@/lib/validators";
import { getEnv } from "@/lib/env";

// "cometurl.vercel.app": the main-site choice in the edit popup's Domain picker.
const MAIN_HOST = new URL(getEnv({ publicOnly: true }).NEXT_PUBLIC_BASE_URL).host;

// Badge next to the short code when a visitor would NOT reach the destination
// (status from lib/linkStatus.js). Active links get no badge.
const STATUS_BADGES = {
  disabled: { label: "Paused", className: "bg-zinc-100 text-zinc-600" },
  expired_date: { label: "Expired", className: "bg-amber-100 text-amber-800" },
  expired_clicks: { label: "Click limit reached", className: "bg-amber-100 text-amber-800" },
};

// Search, filters, sort and page live in the page URL
// (/dashboard/links?search=fest&status=paused&tag=ads&sort=clicks&page=2),
// so they survive a reload and the back button. Same names as GET /api/links.
const FILTER_KEYS = ["search", "status", "tag", "sort", "page"];
// Values that are the default anyway are left out of the URL.
const FILTER_DEFAULTS = { sort: "newest", page: "1" };

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "expired", label: "Expired" },
  { value: "unsafe", label: "Unsafe" },
];
const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "clicks", label: "Most clicks" },
];

// The filters in the URL → { search, status, tag, sort, page } ("" = not set).
function readFilters(searchParams) {
  return Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]));
}

// Filters → query string, skipping empty and default values.
// `base` keeps any other query params the page may have.
function filterQuery(filters, base = "") {
  const params = new URLSearchParams(base);
  for (const key of FILTER_KEYS) {
    const value = filters[key];
    if (value && value !== FILTER_DEFAULTS[key]) params.set(key, value);
    else params.delete(key);
  }
  return params.toString();
}

// "fest, Ads ,fest" → ["fest", "ads"] (checked with the same rules as the server).
function parseTagsInput(text) {
  const tags = text.split(",").map((tag) => tag.trim()).filter(Boolean);
  return tagsSchema.safeParse(tags);
}

// Safety badge per link (CMT-50, PRD FR-13): the Safe Browsing result.
// "Unchecked" = Google couldn't be reached yet; the re-check job (CMT-53) retries.
const SAFETY_BADGES = {
  safe: { label: "Safe", className: "bg-emerald-100 text-emerald-700" },
  unchecked: { label: "Unchecked", className: "bg-zinc-100 text-zinc-600" },
  unsafe: { label: "Unsafe", className: "bg-red-100 text-red-700" },
};

function SafetyBadge({ status }) {
  const badge = SAFETY_BADGES[status] ?? SAFETY_BADGES.unchecked;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${badge.className}`}
    >
      {badge.label}
    </span>
  );
}

// "3 Nov": dates are shown in IST, the same day boundary as the rest of the app (PRD 7.8).
const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
});
const numberFormat = new Intl.NumberFormat("en-IN");

const inputClass =
  "w-full rounded-xl border border-zinc-300 px-4 py-2.5 font-normal outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100";
const smallButton =
  "rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50";

const selectClass =
  "rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100";

// ---- Parts of one link, used by the cards (phones) and the table (wide) ----

// "/geeta-fest" with its 🔒 and Paused / Expired badge. Opens the link's page.
function LinkName({ link }) {
  return (
    <>
      <Link href={`/dashboard/links/${link.id}`} className="hover:underline">
        {/* Custom domain links show their domain (go.brand.com/fest). */}
        {link.domain && <span className="font-normal text-zinc-500">{link.domain}</span>}/{link.code}
      </Link>
      {/* 🔒 = password-protected (screen 06, CMT-44). */}
      {link.hasPassword && (
        <span title="Password-protected" aria-label="Password-protected" className="ml-1.5">
          🔒
        </span>
      )}
      {STATUS_BADGES[link.status] && (
        <span
          className={`ml-2 rounded-full px-2 py-0.5 font-sans text-xs font-medium whitespace-nowrap ${STATUS_BADGES[link.status].className}`}
        >
          {STATUS_BADGES[link.status].label}
        </span>
      )}
    </>
  );
}

// Long URLs are cut short; the full URL shows on hover (PRD FR-14).
// Tag chips: clicking one shows only links with that tag.
function Destination({ link, onPickTag }) {
  return (
    <div className="min-w-0 text-zinc-600">
      <div className="truncate" title={link.longUrl}>
        {link.longUrl.replace(/^https?:\/\//, "")}
      </div>
      {link.tags?.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {link.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onPickTag(tag)}
              title={`Show links tagged ${tag}`}
              className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700 hover:bg-orange-100"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Safety({ link }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <SafetyBadge status={link.safetyStatus} />
      {/* Link Guardian warning, only when there is something to look at. */}
      {link.risk && link.risk.level !== "low" && (
        <Link
          href="/dashboard/guardian"
          title={link.risk.reasons.map((reason) => reason.text).join("\n")}
          className={`rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
            link.risk.level === "high" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"
          }`}
        >
          {link.risk.level === "high" ? "High risk" : "Check"}
        </Link>
      )}
    </div>
  );
}

function LinkActions({ link, pausing, onEdit, onTogglePause, onDelete }) {
  return (
    <>
      <CopyButton text={link.shortUrl} label="" />
      <Link
        href={`/dashboard/links/${link.id}`}
        aria-label={`QR code and stats of /${link.code}`}
        className={`${smallButton} whitespace-nowrap`}
      >
        QR &amp; stats
      </Link>
      <button type="button" onClick={onEdit} aria-label={`Edit /${link.code}`} className={smallButton}>
        Edit
      </button>
      <button
        type="button"
        onClick={onTogglePause}
        disabled={pausing}
        aria-label={`${link.isActive ? "Pause" : "Resume"} /${link.code}`}
        title={link.isActive ? "Stop the link for now: visitors see the expired page" : "Turn the link back on"}
        className={`${smallButton} disabled:opacity-60`}
      >
        {link.isActive ? "Pause" : "Resume"}
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete /${link.code}`}
        className={`${smallButton} text-red-600`}
      >
        Delete
      </button>
    </>
  );
}

// Table of the logged-in user's links (screen 06), loaded from GET /api/links.
// Above it: search, status / tag filters and sort. Each row: short link (with
// a Paused / Expired badge), destination and tags, safety, clicks, created,
// and Copy / QR & stats / Edit / Pause or Resume / Delete. Below it: page
// buttons. Below 1280px each row is a card instead.
// Change `refreshKey` to load the list again, e.g. after a new link is created.
// Reads the URL with useSearchParams(), so the page wraps it in <Suspense>.
export default function LinkTable({ refreshKey = 0 }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = readFilters(searchParams);
  // The same filters as the API query, e.g. "status=paused&sort=clicks".
  const apiQuery = filterQuery(filters);

  const [state, setState] = useState({
    status: "loading",
    links: [],
    total: 0,
    page: 1,
    limit: 20,
    userTags: [],
    error: "",
  });
  // Bumped after an edit, pause or delete so the list is loaded again.
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(null); // the link in the edit popup
  const [deleting, setDeleting] = useState(null); // the link in the delete popup
  const [pausing, setPausing] = useState(null); // id of the link being paused / resumed
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    // `ignore` stops an old, slower request from overwriting a newer one.
    let ignore = false;

    async function load() {
      try {
        const res = await fetch(`/api/links${apiQuery ? `?${apiQuery}` : ""}`);
        const body = await res.json().catch(() => null);
        if (ignore) return;
        if (!res.ok) {
          setState((old) => ({
            ...old,
            status: "error",
            links: [],
            error: body?.error?.message ?? "Could not load your links.",
          }));
          return;
        }
        setState({
          status: "ready",
          links: body.links,
          total: body.total,
          page: body.page,
          limit: body.limit,
          userTags: body.userTags ?? [],
          error: "",
        });
      } catch {
        if (!ignore) {
          setState((old) => ({
            ...old,
            status: "error",
            links: [],
            error: "Could not reach the server.",
          }));
        }
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, [refreshKey, version, apiQuery]);

  function reload() {
    setVersion((value) => value + 1);
  }

  // Changes some filters and writes them to the URL. Any change other than
  // the page goes back to page 1. replace (not push): typing filters should
  // not fill the browser history.
  function setFilters(changes) {
    const next = { ...filters, page: "", ...changes };
    const query = filterQuery(next, searchParams.toString());
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  // Pause = isActive false: visitors get the "expired" page until it is resumed.
  // PATCH also clears the redirect cache, so it works from the very next click.
  async function togglePause(link) {
    setActionError("");
    setPausing(link.id);
    const message = await sendChange(link.id, "PATCH", { isActive: !link.isActive });
    setPausing(null);
    if (message) setActionError(message);
    else reload();
  }

  const hasFilters = Boolean(filters.search || filters.status || filters.tag || Number(filters.page) > 1);
  const lastPage = Math.max(1, Math.ceil(state.total / state.limit));

  let content;
  if (state.status === "loading" && state.links.length === 0) {
    content = <TableMessage>Loading your links…</TableMessage>;
  } else if (state.status === "error") {
    content = <TableMessage tone="error">{state.error}</TableMessage>;
  } else if (state.links.length === 0) {
    content = hasFilters ? (
      <TableMessage>No links match these filters.</TableMessage>
    ) : (
      <TableMessage>No links yet. Create your first one above.</TableMessage>
    );
  } else {
    // The same parts in both layouts, so they can't drift apart.
    const actionsFor = (link) => (
      <LinkActions
        link={link}
        pausing={pausing === link.id}
        onEdit={() => setEditing(link)}
        onTogglePause={() => togglePause(link)}
        onDelete={() => setDeleting(link)}
      />
    );
    const pickTag = (tag) => setFilters({ tag });

    content = (
      <>
        {/* Phones, tablets and small laptops: one card per link, so every
            button is visible without scrolling sideways. */}
        <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
          {state.links.map((link) => (
            <li key={link.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 text-sm shadow-sm">
              <div className="font-mono text-base font-semibold break-all text-orange-600">
                <LinkName link={link} />
              </div>
              <Destination link={link} onPickTag={pickTag} />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-600">
                <Safety link={link} />
                <span>
                  <b className="text-zinc-900">{numberFormat.format(link.totalClicks)}</b> clicks
                </span>
                <span>{dateFormat.format(new Date(link.createdAt))}</span>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">{actionsFor(link)}</div>
            </li>
          ))}
        </ul>

        {/* Wide screens: the table of screen 06. */}
        <div className="hidden overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm xl:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 text-xs font-medium tracking-wide text-zinc-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Short link</th>
                <th className="px-4 py-3 font-medium">Destination</th>
                <th className="px-4 py-3 font-medium">Safety</th>
                <th className="px-4 py-3 font-medium">Clicks</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {state.links.map((link) => (
                <tr key={link.id}>
                  <td className="px-4 py-4 font-mono font-semibold whitespace-nowrap text-orange-600">
                    <LinkName link={link} />
                  </td>
                  {/* w-full + max-w-0: takes the space left over and cuts long URLs. */}
                  <td className="w-full max-w-0 px-4 py-4">
                    <Destination link={link} onPickTag={pickTag} />
                  </td>
                  <td className="px-4 py-4">
                    <Safety link={link} />
                  </td>
                  <td className="px-4 py-4 font-semibold">{numberFormat.format(link.totalClicks)}</td>
                  <td className="px-4 py-4 whitespace-nowrap text-zinc-600">
                    {dateFormat.format(new Date(link.createdAt))}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex justify-end gap-2">{actionsFor(link)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Search, filters and sort. Every change goes into the page URL. */}
      <div className="flex flex-wrap items-center gap-2">
        {/* key: a new search in the URL (back button) refills the box. */}
        <form
          key={filters.search}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const text = String(new FormData(event.currentTarget).get("search") ?? "").trim();
            setFilters({ search: text });
          }}
          className="flex min-w-60 flex-1 gap-2"
        >
          <input
            name="search"
            type="search"
            defaultValue={filters.search}
            maxLength={100}
            placeholder="Search code, title or destination"
            aria-label="Search your links"
            className={`${selectClass} min-w-0 flex-1`}
          />
          <button type="submit" className={smallButton}>
            Search
          </button>
        </form>
        <select
          value={filters.status}
          onChange={(event) => setFilters({ status: event.target.value })}
          aria-label="Filter by status"
          className={selectClass}
        >
          {STATUS_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {/* Only the tags the user has actually used (userTags from the API). */}
        {(state.userTags.length > 0 || filters.tag) && (
          <select
            value={filters.tag}
            onChange={(event) => setFilters({ tag: event.target.value })}
            aria-label="Filter by tag"
            className={selectClass}
          >
            <option value="">All tags</option>
            {[...new Set([...state.userTags, filters.tag].filter(Boolean))].map((tag) => (
              <option key={tag} value={tag}>
                #{tag}
              </option>
            ))}
          </select>
        )}
        <select
          value={filters.sort || "newest"}
          onChange={(event) => setFilters({ sort: event.target.value })}
          aria-label="Sort links"
          className={selectClass}
        >
          {SORT_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button
            type="button"
            onClick={() => setFilters({ search: "", status: "", tag: "" })}
            className="rounded-lg px-3 py-2 text-sm font-medium text-orange-700 hover:bg-orange-50"
          >
            Clear filters
          </button>
        )}
      </div>

      {actionError && (
        <p role="alert" className="text-sm text-red-600">
          {actionError}
        </p>
      )}

      {content}

      {/* Page buttons, only when there is more than one page. */}
      {state.status === "ready" && state.total > state.limit && (
        <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-600">
          <span>
            {numberFormat.format((state.page - 1) * state.limit + 1)}–
            {numberFormat.format(Math.min(state.page * state.limit, state.total))} of{" "}
            {numberFormat.format(state.total)} links
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={state.page <= 1}
              onClick={() => setFilters({ page: String(state.page - 1) })}
              className={`${smallButton} disabled:opacity-50`}
            >
              ← Previous
            </button>
            <button
              type="button"
              disabled={state.page >= lastPage}
              onClick={() => setFilters({ page: String(state.page + 1) })}
              className={`${smallButton} disabled:opacity-50`}
            >
              Next →
            </button>
          </div>
        </nav>
      )}

      {/* The popups only exist while open, so they always have a link to work on. */}
      {editing && (
        <EditLinkPopup
          link={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
      {deleting && (
        <DeleteLinkPopup
          link={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            reload();
          }}
        />
      )}
    </>
  );
}

// Sends PATCH or DELETE to /api/links/[id] (Vivek, CMT-15).
// Returns "" on success, or the message to show.
async function sendChange(id, method, data) {
  try {
    const res = await fetch(`/api/links/${encodeURIComponent(id)}`, {
      method,
      headers: data ? { "Content-Type": "application/json" } : undefined,
      body: data ? JSON.stringify(data) : undefined,
    });
    if (res.ok) return "";
    // Editing to a URL Safe Browsing flags is refused with 422 too (CMT-50).
    if (res.status === UNSAFE_URL_STATUS) return UNSAFE_URL_MESSAGE;
    const body = await res.json().catch(() => null);
    return body?.error?.message ?? "Something went wrong. Please try again.";
  } catch {
    return "Could not reach the server. Check your connection and try again.";
  }
}

// "2026-12-25T12:30:00.000Z" → "2026-12-25T18:00" in the browser's own time
// (India: +05:30), the format <input type="datetime-local"> shows. null → "".
function toLocalInputValue(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// Edit popup: destination URL and title (screen 09), tags, expiry date and
// click limit (PRD FR-08, CMT-32), and the link password (CMT-44).
//
// Expiry date and click limit: an empty box means "no limit" (null). Each is
// sent only when it changed, so an untouched date that has already passed
// isn't refused as "must be in the future". The server answers the same rules
// as the API (expiresAtSchema, maxClicksSchema); moving the date later or
// raising the limit makes an expired link work again.
//
// Password:
//   no password yet → an optional "Password" box; filling it protects the link.
//   has a password  → "Password protected" + a "Remove password" button (saves
//                     at once), and an optional box to change it.
// An empty box never changes anything. We never see the old password, only
// link.hasPassword.
function EditLinkPopup({ link, onClose, onSaved }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // The user's active custom domains (GET /api/domains), for the Domain picker.
  const [domains, setDomains] = useState([]);

  useEffect(() => {
    if (!link) return;
    let ignore = false;
    (async () => {
      try {
        const res = await fetch("/api/domains");
        const body = res.ok ? await res.json() : null;
        const list = (body?.domains ?? []).filter((d) => d.status === "active").map((d) => d.hostname);
        if (!ignore) setDomains(list);
      } catch {
        if (!ignore) setDomains([]);
      }
    })();
    return () => {
      ignore = true;
    };
  }, [link]);

  async function removePassword() {
    setError("");
    setSaving(true);
    const message = await sendChange(link.id, "PATCH", { password: null });
    setSaving(false);
    if (message) setError(message);
    else onSaved();
  }

  function close() {
    setError("");
    onClose();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);

    const parsed = longUrlSchema.safeParse(form.get("longUrl") ?? "");
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    const title = String(form.get("title") ?? "").trim();
    // An empty title box removes the title (null).
    const change = { longUrl: parsed.data, title: title || null };

    // Tags: "fest, ads". Sent only when they changed; an empty box removes them all.
    const tags = parseTagsInput(String(form.get("tags") ?? ""));
    if (!tags.success) {
      setError(firstIssue(tags.error));
      return;
    }
    if (tags.data.join(",") !== (link.tags ?? []).join(",")) change.tags = tags.data;

    // Domain picker: "" = the main site (null). Sent only when it changed.
    if (form.has("domain")) {
      const domain = String(form.get("domain")) || null;
      if (domain !== (link.domain ?? null)) change.domain = domain;
    }

    // Expiry date: the box is in the browser's own time; the server needs a
    // timezone, so we send toISOString() (UTC, ends in "Z").
    const expiresInput = String(form.get("expiresAt") ?? "");
    if (expiresInput !== toLocalInputValue(link.expiresAt)) {
      if (expiresInput) {
        const when = new Date(expiresInput);
        if (Number.isNaN(when.getTime())) {
          setError("Pick a valid expiry date and time");
          return;
        }
        const checked = expiresAtSchema.safeParse(when.toISOString());
        if (!checked.success) {
          setError(firstIssue(checked.error));
          return;
        }
        change.expiresAt = when.toISOString();
      } else {
        change.expiresAt = null; // box cleared: no expiry
      }
    }

    // Click limit: a whole number, 1 or more. Empty = no limit.
    const maxInput = String(form.get("maxClicks") ?? "").trim();
    const maxClicks = maxInput === "" ? null : Number(maxInput);
    if (maxClicks !== (link.maxClicks ?? null)) {
      if (maxClicks !== null) {
        const checked = maxClicksSchema.safeParse(maxClicks);
        if (!checked.success) {
          setError(firstIssue(checked.error));
          return;
        }
      }
      change.maxClicks = maxClicks;
    }

    const password = String(form.get("password") ?? "");
    if (password.trim()) {
      const checked = linkPasswordSchema.safeParse(password);
      if (!checked.success) {
        setError(firstIssue(checked.error));
        return;
      }
      change.password = checked.data;
    }

    setSaving(true);
    const message = await sendChange(link.id, "PATCH", change);
    setSaving(false);
    if (message) setError(message);
    else onSaved();
  }

  return (
    <Modal open={Boolean(link)} onClose={close} labelledBy="edit-title">
      {link && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          <div>
            <h2
              id="edit-title"
              className="font-mono text-lg font-semibold text-orange-600"
            >
              /{link.code}
            </h2>
            <p className="text-sm text-zinc-500">
              The short code can&apos;t be changed after creation.
            </p>
          </div>

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Destination URL
            <input
              name="longUrl"
              type="url"
              defaultValue={link.longUrl}
              className={inputClass}
            />
          </label>

          {(domains.length > 0 || link.domain) && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Domain
              <select name="domain" defaultValue={link.domain ?? ""} className={inputClass}>
                <option value="">{MAIN_HOST}</option>
                {[...new Set([...(link.domain ? [link.domain] : []), ...domains])].map((hostname) => (
                  <option key={hostname} value={hostname}>
                    {hostname}
                  </option>
                ))}
              </select>
              {link.domain && (
                <span className="text-xs font-normal text-zinc-500">
                  If you move it, links shared as {link.domain}/{link.code} stop opening. The main-site address
                  always works.
                </span>
              )}
            </label>
          )}

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Title
            <input
              name="title"
              defaultValue={link.title ?? ""}
              placeholder="Geeta Fest registrations"
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Tags (optional)
            <input
              name="tags"
              defaultValue={(link.tags ?? []).join(", ")}
              placeholder="fest, instagram"
              className={inputClass}
            />
            <span className="text-xs font-normal text-zinc-500">
              Up to {MAX_TAGS}, separated by commas. Letters, numbers and hyphens.
            </span>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Expires on (optional)
              <input
                name="expiresAt"
                type="datetime-local"
                defaultValue={toLocalInputValue(link.expiresAt)}
                className={inputClass}
              />
              <span className="text-xs font-normal text-zinc-500">
                Your local time. Empty = never expires.
              </span>
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Click limit (optional)
              <input
                name="maxClicks"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                defaultValue={link.maxClicks ?? ""}
                placeholder="e.g. 100"
                className={inputClass}
              />
              <span className="text-xs font-normal text-zinc-500">
                Stops after this many clicks. Empty = no limit.
              </span>
            </label>
          </div>

          {link.hasPassword && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-50 px-4 py-3 text-sm">
              <span className="font-medium">🔒 Password protected</span>
              <button
                type="button"
                onClick={removePassword}
                disabled={saving}
                className={`${smallButton} text-red-600 disabled:opacity-60`}
              >
                Remove password
              </button>
            </div>
          )}

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {link.hasPassword
              ? "Change password (optional)"
              : "Password (optional)"}
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder={
                link.hasPassword
                  ? "Leave empty to keep the current one"
                  : "6+ characters"
              }
              className={inputClass}
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={close}
              className={`${smallButton} px-5 py-2.5`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

// Delete popup. It's a soft delete: the link stops working and its code is
// never given to anyone else (PRD rule 7.10).
function DeleteLinkPopup({ link, onClose, onDeleted }) {
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  function close() {
    setError("");
    onClose();
  }

  async function handleDelete() {
    setError("");
    setDeleting(true);
    const message = await sendChange(link.id, "DELETE");
    setDeleting(false);
    if (message) setError(message);
    else onDeleted();
  }

  return (
    <Modal open={Boolean(link)} onClose={close} labelledBy="delete-title">
      {link && (
        <>
          <h2 id="delete-title" className="text-lg font-semibold">
            Delete{" "}
            <span className="font-mono text-orange-600">/{link.code}</span>?
          </h2>
          <p className="mt-2 text-sm text-zinc-500">
            The short link will stop working, and this code can&apos;t be used
            again.
          </p>

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={close}
              className={`${smallButton} px-5 py-2.5`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="rounded-xl border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100 disabled:opacity-60"
            >
              {deleting ? "Deleting…" : "🗑 Delete link"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function TableMessage({ children, tone = "normal" }) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={`rounded-2xl border border-zinc-200 bg-white px-5 py-10 text-center text-sm shadow-sm ${
        tone === "error" ? "text-red-600" : "text-zinc-500"
      }`}
    >
      {children}
    </p>
  );
}
