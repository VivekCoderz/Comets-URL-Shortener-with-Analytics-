"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { track } from "@/lib/analytics";
import { canJoinPaidPlan, offerPhase, percentOff, PLANS, priceInPhase } from "@/lib/plans";

// Free, Pro and Business cards (PRD FR-15, page /pricing and /dashboard/billing).
// Logged-in users can switch plans here; guests are sent to sign up.
// Prices follow the dated launch offer in lib/plans.js (OFFER):
//   until 31 Jan 2027  paid plans free (needs a Google-linked account,
//                      me.googleLinked; others are sent to Google first)
//   1 Feb–31 Dec 2027  introductory price, normal price struck through
//   after that         normal price
// After the offer, paid plans say "Coming soon" until checkout is live
// (app/api/billing/plan/route.js refuses them too).
// Pro is the highlighted card ("Most popular").
const HIGHLIGHT = "pro";

const inrFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const usdFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const INR_PER_USD = 85; // reference rate for global preview; actual billing is in INR until USD checkout is live.

function formatMoney(amountInr, currency) {
  if (amountInr === 0) return currency === "USD" ? usdFormat.format(0) : inrFormat.format(0);
  if (currency === "USD") return `~${usdFormat.format(Math.max(1, Math.round(amountInr / INR_PER_USD)))}`;
  return inrFormat.format(amountInr);
}

// The offer phase needs today's date, and only the browser should read it:
// this page is built once, so a date read while building would be frozen
// (Next.js refuses that). useSyncExternalStore gives null while the page is
// built and while it loads, then the phase from the browser's clock.
const noSubscribe = () => () => {};
const phaseFromClock = () => offerPhase(Date.now());
const phaseWhileBuilding = () => null;

export default function PlanPicker({ dark = false }) {
  // undefined = still loading, null = guest
  const [me, setMe] = useState(undefined);
  const [currency, setCurrency] = useState("INR");
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  // "launch", "intro", "list", or null until the page has loaded
  const phase = useSyncExternalStore(noSubscribe, phaseFromClock, phaseWhileBuilding);

  useEffect(() => {
    let ignore = false;
    fetch("/api/auth/me")
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => !ignore && setMe(body?.user ?? null))
      .catch(() => !ignore && setMe(null));
    return () => {
      ignore = true;
    };
  }, []);

  async function choose(planId) {
    // Leaving a paid plan after the offer: there is no free way back.
    if (planId === "free" && me && me.plan !== "free" && !canJoinPaidPlan(phase)) {
      const sure = window.confirm(
        `You got ${PLANS[me.plan]?.name ?? "your plan"} free in the launch offer. If you switch to Free now, you can't switch back for free. Switch anyway?`,
      );
      if (!sure) return;
    }
    track("upgrade_cta_click", { plan: planId }); // optional analytics, only with consent
    setBusy(planId);
    setMessage(null);
    try {
      const response = await fetch("/api/billing/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan: planId }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error?.message ?? "Could not change the plan");
      setMe(body.user);
      track("plan_changed", { plan: planId });
      setMessage({
        ok: true,
        text:
          planId === "free"
            ? "You are back on the Free plan."
            : `You are on ${PLANS[planId].name} now. Enjoy the higher limits!`,
      });
    } catch (error) {
      setMessage({ ok: false, text: error.message });
    } finally {
      setBusy(null);
    }
  }

  const card = dark
    ? "border-white/10 bg-white/5 text-white"
    : "border-zinc-200 bg-white text-zinc-900";
  const muted = dark ? "text-zinc-400" : "text-zinc-500";
  const skeleton = `animate-pulse rounded-xl ${dark ? "bg-white/10" : "bg-zinc-100"}`;
  const orangeButton =
    "rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:opacity-90";
  const { pro, business } = PLANS;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {currency === "USD" && (
          <span className={`text-xs ${muted}`}>Approx. USD reference (1 USD ≈ ₹{INR_PER_USD})</span>
        )}
        <div
          role="group"
          aria-label="Currency"
          className={`inline-flex rounded-xl border p-0.5 text-xs font-semibold ${dark ? "border-white/15 bg-white/5" : "border-zinc-200 bg-zinc-50"}`}
        >
          {[
            ["INR", "₹ INR"],
            ["USD", "$ USD"],
          ].map(([code, label]) => (
            <button
              key={code}
              type="button"
              aria-pressed={currency === code}
              onClick={() => setCurrency(code)}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                currency === code
                  ? "bg-orange-500 text-white"
                  : dark
                    ? "text-zinc-300 hover:bg-white/10"
                    : "text-zinc-600 hover:bg-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {Object.values(PLANS).map((plan) => {
          const current = me?.plan === plan.id;
          const paid = plan.priceInr > 0;
          const highlight = plan.id === HIGHLIGHT;
          // Moving to a cheaper plan than the one you have now.
          const downgrade = me ? plan.priceInr < (PLANS[me.plan]?.priceInr ?? 0) : false;
          const { price, was } = priceInPhase(plan, phase);
          // A paid plan you can't move onto yet (after the offer, before checkout).
          const comingSoon = paid && phase !== null && !canJoinPaidPlan(phase);

          let badge = paid && highlight ? "Most popular" : null;
          if (paid && phase === "launch") badge = "Launch offer · Free till 31 Jan";
          if (paid && was && phase === "intro") badge = `${percentOff(price, was)}% off till 31 Dec 2027`;

          return (
            <section
              key={plan.id}
              className={`relative flex flex-col gap-4 rounded-2xl border p-6 ${card} ${
                highlight ? "ring-2 ring-orange-500" : ""
              }`}
            >
              {badge && (
                <span
                  className={`absolute -top-3 left-6 rounded-full px-3 py-0.5 text-xs font-semibold ${
                    highlight
                      ? "bg-linear-to-r from-orange-500 to-orange-600 text-white"
                      : dark
                        ? "bg-white/15 text-white"
                        : "bg-zinc-900 text-white"
                  }`}
                >
                  {badge}
                </span>
              )}
              <div>
                <h2 className="text-lg font-semibold">{plan.name}</h2>
                <p className="mt-1 min-h-9">
                  {paid && phase === null ? (
                    // The date isn't known yet (see phaseFromClock above).
                    <span className={`inline-block h-9 w-36 align-middle ${skeleton}`} />
                  ) : (
                    <>
                      {was && (
                        // The normal price struck through, next to today's price.
                        <span className={`mr-2 text-xl line-through ${muted}`}>
                          {formatMoney(was, currency)}
                        </span>
                      )}
                      {paid && price === 0 ? (
                        <>
                          <span className="text-3xl font-bold text-emerald-500">Free</span>
                          <span className={`text-sm ${muted}`}> till 31 Jan 2027</span>
                        </>
                      ) : (
                        <>
                          <span className={`text-3xl font-bold ${was ? "text-emerald-500" : ""}`}>
                            {formatMoney(price, currency)}
                          </span>
                          <span className={`text-sm ${muted}`}> / month</span>
                        </>
                      )}
                    </>
                  )}
                </p>
                {paid && was && phase === "intro" && (
                  <p className={`mt-1 text-xs ${muted}`}>
                    Introductory price until 31 Dec 2027, then {formatMoney(was, currency)} a month.
                  </p>
                )}
              </div>
              <ul className="flex flex-1 flex-col gap-2 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-2">
                    <span className="text-emerald-500" aria-hidden="true">
                      ✓
                    </span>
                    {feature}
                  </li>
                ))}
              </ul>

              {me === undefined || (paid && phase === null) ? (
                <span className={`h-10 ${skeleton}`} />
              ) : current ? (
                <span
                  className={`rounded-xl border px-4 py-2.5 text-center text-sm font-semibold ${dark ? "border-white/20" : "border-zinc-200"}`}
                >
                  Your current plan
                </span>
              ) : comingSoon ? (
                // After the launch offer, until paid checkout is live.
                <div className="flex flex-col gap-2">
                  <span
                    aria-disabled="true"
                    className={`rounded-xl border px-4 py-2.5 text-center text-sm font-semibold ${muted} ${dark ? "border-white/20" : "border-zinc-200"}`}
                  >
                    Checkout coming soon
                  </span>
                  <p className={`text-xs ${muted}`}>
                    The free launch offer ended on 31 Jan 2027.
                  </p>
                </div>
              ) : me === null ? (
                <div className="flex flex-col gap-2">
                  <Link
                    href="/signup"
                    onClick={() => track("upgrade_cta_click", { plan: plan.id })}
                    className={orangeButton}
                  >
                    {paid
                      ? phase === "launch"
                        ? `Sign up and get ${plan.name} free`
                        : `Start with ${plan.name}`
                      : "Sign up free"}
                  </Link>
                  {paid && phase === "launch" && (
                    <p className={`text-xs ${muted}`}>
                      Sign up with Google to get {plan.name} free.
                    </p>
                  )}
                </div>
              ) : paid && phase === "launch" && !me.googleLinked ? (
                // The free launch offer needs a Google-linked account (the API
                // answers GOOGLE_REQUIRED otherwise), so send them to Google first.
                <div className="flex flex-col gap-2">
                  {/* A full page load on purpose: this API route redirects to Google, which <Link> can't follow. */}
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                  <a
                    href="/api/auth/google"
                    onClick={() => track("upgrade_cta_click", { plan: plan.id })}
                    className={orangeButton}
                  >
                    Continue with Google to get {plan.name} free
                  </a>
                  <p className={`text-xs ${muted}`}>
                    Use the same email as this account ({me.email}). After that,
                    you sign in with Google instead of your password. Then come
                    back here and tap &quot;Get {plan.name} free&quot;.
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => choose(plan.id)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60 ${
                    paid && !downgrade
                      ? "bg-linear-to-r from-orange-500 to-orange-600 text-white hover:opacity-90"
                      : dark
                        ? "border border-white/20 hover:bg-white/10"
                        : "border border-zinc-200 hover:bg-zinc-50"
                  }`}
                >
                  {busy === plan.id
                    ? "Switching…"
                    : downgrade
                      ? `Switch to ${plan.name}`
                      : phase === "launch"
                        ? `Get ${plan.name} free`
                        : `Upgrade to ${plan.name}`}
                </button>
              )}
            </section>
          );
        })}
      </div>

      {message && (
        <p
          role="status"
          className={`rounded-xl px-4 py-3 text-sm ${message.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}
        >
          {message.text}
        </p>
      )}
      {phase !== null && (
        <p className={`text-xs ${muted}`}>
          {phase === "launch"
            ? `Launch offer: ${pro.name} and ${business.name} are free until 31 Jan 2027 (midnight India time) for accounts that sign in with Google, no card needed. Accounts that take a plan now keep it after the offer ends. Nothing is ever charged without you choosing to pay.`
            : phase === "intro"
              ? `Introductory price until 31 Dec 2027: ${pro.name} ₹${pro.introPriceInr} and ${business.name} ₹${business.introPriceInr} a month (normally ₹${pro.priceInr} and ₹${business.priceInr}). Accounts that took a plan in the launch offer keep it.`
              : canJoinPaidPlan(phase)
                ? "Switching plans takes effect at once."
                : ""}
          {comingSoonNote(phase)}
        </p>
      )}
    </div>
  );
}

// Added to the note under the cards while paid checkout isn't live yet.
function comingSoonNote(phase) {
  if (canJoinPaidPlan(phase)) return "";
  return phase === "list" ? "Paid checkout opens soon." : " Paid checkout opens soon.";
}
