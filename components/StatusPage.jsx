import Link from "next/link";
import BrandLogo from "@/components/BrandLogo";

// One full-screen message with a button, used by the "Link not found",
// "This link has expired" and "This link was blocked" pages (screens PDF v2,
// screen 12) and the error pages. Space-themed CometURL frame: logo on top,
// stars behind.
//   actionHref / actionLabel  the main button (a link); leave actionLabel out
//                             to show your own buttons in children instead
//   children                  optional extra content under the message

// Fixed star positions (decoration only), so the server and browser agree.
const STARS = [
  [8, 12, 1],
  [18, 70, 2],
  [27, 30, 1],
  [35, 88, 1],
  [44, 8, 2],
  [52, 62, 1],
  [61, 22, 1],
  [68, 82, 2],
  [76, 40, 1],
  [84, 14, 1],
  [90, 66, 2],
  [14, 46, 1],
  [72, 94, 1],
  [40, 52, 1],
  [95, 34, 1],
  [5, 84, 2],
];

// The orange main button, also used by the error pages for "Try again".
export const PRIMARY_BUTTON =
  "mt-2 rounded-xl bg-linear-to-r from-orange-500 to-amber-400 px-5 py-2.5 text-sm font-semibold text-[#050B2B] shadow-lg shadow-orange-500/25 transition hover:shadow-orange-500/40";

export default function StatusPage({
  badge,
  title,
  message,
  actionHref = "/",
  actionLabel,
  children = null,
}) {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#050B2B] text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-blue-600/30 blur-3xl" />
        <div className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl" />
        {STARS.map(([top, left, size]) => (
          <span
            key={`${top}-${left}`}
            className="absolute rounded-full bg-white/70"
            style={{
              top: `${top}%`,
              left: `${left}%`,
              width: size * 2,
              height: size * 2,
            }}
          />
        ))}
      </div>

      <header className="relative mx-auto w-full max-w-5xl px-4 py-5 sm:px-8">
        <BrandLogo tone="dark" size="md" />
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 pb-20">
        <div className="flex max-w-md flex-col items-center gap-4 text-center">
          {badge}
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-zinc-300">{message}</p>
          {actionLabel && (
            <Link href={actionHref} className={PRIMARY_BUTTON}>
              {actionLabel}
            </Link>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
