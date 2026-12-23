"use client";

import Link from "next/link";
import CopyButton from "@/components/CopyButton";
import useGuestLinks from "@/components/home/useGuestLinks";

// "Your recent links" under the home page form: the last 5 links this browser
// made without an account, with Copy, QR and the click count. Shows nothing
// for logged-in users and for guests who have not made a link yet.
//   onOpen(link)  opens the result view, where the QR designer is
//   lang          "en" or "hi"
const TEXT = {
  en: {
    title: "Your recent links",
    clicks: (n) => (n === 1 ? "1 click" : `${n.toLocaleString("en-IN")} clicks`),
    copy: "Copy",
    qrLabel: (url) => `QR code for ${url}`,
    signup: "Sign up free",
    why: "to keep these links and see countries, devices and full analytics.",
  },
  hi: {
    title: "आपके हाल के लिंक",
    clicks: (n) => `${n.toLocaleString("en-IN")} क्लिक`,
    copy: "कॉपी",
    qrLabel: (url) => `${url} का QR कोड`,
    signup: "फ्री साइन अप करें",
    why: "ताकि ये लिंक आपके अकाउंट में रहें और देश, डिवाइस व पूरा एनालिटिक्स दिखे।",
  },
};

export default function RecentLinks({ user, onOpen, lang = "en" }) {
  const links = useGuestLinks(user === null); // undefined = still asking who is logged in
  if (user !== null || links.length === 0) return null;
  const t = TEXT[lang] ?? TEXT.en;

  return (
    <section
      lang={lang}
      aria-labelledby="recent-links"
      className="w-full max-w-3xl rounded-2xl border border-white/10 bg-white/5 p-4 text-left backdrop-blur sm:p-5"
    >
      <h2 id="recent-links" className="text-sm font-semibold text-zinc-200">
        {t.title}
      </h2>
      <ul className="mt-2 divide-y divide-white/10">
        {links.map((link) => {
          const shown = link.shortUrl.replace(/^https?:\/\//, "");
          return (
            <li key={link.code} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="min-w-0 flex-1">
                <a
                  href={link.shortUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate font-mono text-sm font-semibold text-orange-300 hover:underline"
                >
                  {shown}
                </a>
                <p className="truncate text-xs text-zinc-400" title={link.longUrl}>
                  → {link.longUrl.replace(/^https?:\/\//, "")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="mr-auto text-sm font-semibold text-white sm:mr-2">{t.clicks(link.totalClicks)}</span>
                <CopyButton text={link.shortUrl} label={t.copy} />
                <button
                  type="button"
                  onClick={() => onOpen(link)}
                  aria-label={t.qrLabel(shown)}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  QR
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-zinc-300">
        <Link href="/signup" className="font-semibold text-orange-300 hover:underline">
          {t.signup}
        </Link>{" "}
        {t.why}
      </p>
    </section>
  );
}
