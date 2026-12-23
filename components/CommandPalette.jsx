"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Ctrl+K / ⌘K anywhere in the dashboard: jump to a page or find one of your
// links by code, title or URL (GET /api/links?search=…, your links only).
// The sidebar's "Search" button opens it too (event "open-command-palette").

const PAGES = [
  { label: "Overview", hint: "Dashboard", href: "/dashboard", icon: "📊" },
  { label: "My links", hint: "Create and manage links", href: "/dashboard/links", icon: "🔗" },
  { label: "Bulk shorten", hint: "Up to 100 links at once", href: "/dashboard/links/bulk", icon: "📦" },
  { label: "Link Guardian", hint: "Risk scores and reports", href: "/dashboard/guardian", icon: "🛡️" },
  { label: "Domains", hint: "Your own short domain", href: "/dashboard/domains", icon: "🌐" },
  { label: "API keys", hint: "Keys for /api/v1", href: "/dashboard/api-keys", icon: "🔑" },
  { label: "Plan & billing", hint: "Free, Pro or Business", href: "/dashboard/billing", icon: "⭐" },
  { label: "Email alerts", hint: "First click and weekly report", href: "/dashboard/emails", icon: "✉️" },
  { label: "Activity", hint: "Logins and changes", href: "/dashboard/activity", icon: "🕘" },
  { label: "API docs", hint: "OpenAPI reference", href: "/docs", icon: "📘" },
  { label: "Report a link", hint: "Phishing, malware, spam", href: "/report", icon: "🚩" },
];

export const OPEN_PALETTE_EVENT = "open-command-palette";

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [links, setLinks] = useState([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  // Keyboard shortcut + the sidebar button.
  useEffect(() => {
    function onKey(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Search the user's links, 200 ms after they stop typing.
  useEffect(() => {
    const text = query.trim();
    if (!open || text.length < 2) return;
    let ignore = false;
    const timer = setTimeout(() => {
      fetch(`/api/links?limit=6&search=${encodeURIComponent(text)}`)
        .then((res) => (res.ok ? res.json() : { links: [] }))
        .then((body) => !ignore && setLinks(body.links ?? []))
        .catch(() => !ignore && setLinks([]));
    }, 200);
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  if (!open) return null;

  const text = query.trim().toLowerCase();
  const pages = PAGES.filter((page) => !text || `${page.label} ${page.hint}`.toLowerCase().includes(text));
  const items = [
    ...pages.map((page) => ({ key: page.href, icon: page.icon, label: page.label, hint: page.hint, href: page.href })),
    ...(text.length >= 2 ? links : []).map((link) => ({
      key: link.id,
      icon: "↗",
      label: `/${link.code}`,
      hint: link.title || link.longUrl,
      href: `/dashboard/links/${link.id}`,
    })),
  ];
  const current = Math.min(active, Math.max(0, items.length - 1));

  function close() {
    setOpen(false);
    setQuery("");
    setLinks([]);
    setActive(0);
  }

  function go(item) {
    close();
    router.push(item.href);
  }

  function onKeyDown(event) {
    if (event.key === "Escape") close();
    else if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((current + 1) % Math.max(1, items.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((current - 1 + items.length) % Math.max(1, items.length));
    } else if (event.key === "Enter" && items[current]) {
      event.preventDefault();
      go(items[current]);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#050B2B]/50 px-4 pt-[12vh] backdrop-blur-sm" onMouseDown={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search and jump"
        onMouseDown={(event) => event.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-zinc-100 px-4">
          <span aria-hidden="true" className="text-zinc-400">⌕</span>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[current] ? `palette-${current}` : undefined}
            placeholder="Search pages and your links…"
            className="w-full py-3.5 text-sm outline-none placeholder:text-zinc-400"
          />
          <kbd className="rounded border border-zinc-200 px-1.5 text-[10px] text-zinc-400">Esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" className="max-h-80 overflow-y-auto py-2">
          {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-zinc-500">Nothing found.</li>}
          {items.map((item, index) => (
            <li
              key={item.key}
              id={`palette-${index}`}
              role="option"
              aria-selected={index === current}
              onMouseEnter={() => setActive(index)}
              onClick={() => go(item)}
              className={`mx-2 flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm ${index === current ? "bg-orange-50 text-orange-800" : "text-zinc-700"}`}
            >
              <span aria-hidden="true" className="w-5 text-center">{item.icon}</span>
              <span className="font-medium">{item.label}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-zinc-400">{item.hint}</span>
            </li>
          ))}
        </ul>
        <p className="border-t border-zinc-100 px-4 py-2 text-[11px] text-zinc-400">↑↓ to move · Enter to open · Ctrl K to toggle</p>
      </div>
    </div>
  );
}
