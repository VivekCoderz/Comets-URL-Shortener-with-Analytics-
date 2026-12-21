"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { launchOfferNames, PLANS } from "@/lib/plans";

// Free, Pro and Business cards (PRD FR-15, page /pricing and /dashboard/billing).
// Logged-in users can switch plans here; guests are sent to sign up.
// The free launch offer on paid plans needs a Google-linked account
// (me.googleLinked); others are sent to Google first.
// Test mode: no payment is taken (see app/api/billing/plan/route.js).
// Pro is the highlighted card ("Most popular").
const HIGHLIGHT = "pro";

const priceFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function PlanPicker({ dark = false }) {
  // undefined = still loading, null = guest
  const [me, setMe] = useState(undefined);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);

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

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-3">
        {Object.values(PLANS).map((plan) => {
          const current = me?.plan === plan.id;
          const paid = plan.priceInr > 0;
          const highlight = plan.id === HIGHLIGHT;
          // Moving to a cheaper plan than the one you have now.
          const downgrade = me ? plan.priceInr < (PLANS[me.plan]?.priceInr ?? 0) : false;
          return (
            <section
              key={plan.id}
              className={`relative flex flex-col gap-4 rounded-2xl border p-6 ${card} ${
                highlight ? "ring-2 ring-orange-500" : ""
              }`}
            >
              {paid && (plan.launchOffer || highlight) && (
                <span
                  className={`absolute -top-3 left-6 rounded-full px-3 py-0.5 text-xs font-semibold ${
                    highlight
                      ? "bg-linear-to-r from-orange-500 to-orange-600 text-white"
                      : dark
                        ? "bg-white/15 text-white"
                        : "bg-zinc-900 text-white"
                  }`}
                >
                  {plan.launchOffer ? "Launch offer · Free for now" : "Most popular"}
                </span>
              )}
              <div>
                <h2 className="text-lg font-semibold">{plan.name}</h2>
                <p className="mt-1">
                  {plan.launchOffer ? (
                    <>
                      {/* Launch offer (lib/plans.js): normal price struck through. */}
                      <span className={`mr-2 text-xl line-through ${muted}`}>
                        {priceFormat.format(plan.priceInr)}
                      </span>
                      <span className="text-3xl font-bold text-emerald-500">Free</span>
                      <span className={`text-sm ${muted}`}> for now</span>
                    </>
                  ) : (
                    <>
                      <span className="text-3xl font-bold">
                        {priceFormat.format(plan.priceInr)}
                      </span>
                      <span className={`text-sm ${muted}`}> / month</span>
                    </>
                  )}
                </p>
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

              {me === undefined ? (
                <span
                  className={`h-10 animate-pulse rounded-xl ${dark ? "bg-white/10" : "bg-zinc-100"}`}
                />
              ) : me === null ? (
                <div className="flex flex-col gap-2">
                  <Link
                    href="/signup"
                    onClick={() => track("upgrade_cta_click", { plan: plan.id })}
                    className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:opacity-90"
                  >
                    {paid
                      ? plan.launchOffer
                        ? `Sign up and get ${plan.name} free`
                        : `Start with ${plan.name}`
                      : "Sign up free"}
                  </Link>
                  {paid && plan.launchOffer && (
                    <p className={`text-xs ${muted}`}>
                      Sign up with Google to get {plan.name} free.
                    </p>
                  )}
                </div>
              ) : paid && plan.launchOffer && !current && !me.googleLinked ? (
                // The free launch offer needs a Google-linked account (the API
                // answers GOOGLE_REQUIRED otherwise), so send them to Google first.
                <div className="flex flex-col gap-2">
                  {/* A full page load on purpose: this API route redirects to Google, which <Link> can't follow. */}
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                  <a
                    href="/api/auth/google"
                    onClick={() => track("upgrade_cta_click", { plan: plan.id })}
                    className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:opacity-90"
                  >
                    Continue with Google to get {plan.name} free
                  </a>
                  <p className={`text-xs ${muted}`}>
                    Use the same email as this account ({me.email}). After that,
                    you sign in with Google instead of your password. Then come
                    back here and tap &quot;Get {plan.name} free&quot;.
                  </p>
                </div>
              ) : current ? (
                <span
                  className={`rounded-xl border px-4 py-2.5 text-center text-sm font-semibold ${dark ? "border-white/20" : "border-zinc-200"}`}
                >
                  Your current plan
                </span>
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
                      : plan.launchOffer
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
      <p className={`text-xs ${muted}`}>
        {launchOfferNames()
          ? `Launch offer: ${launchOfferNames()} ${launchOfferNames().includes(" and ") ? "are" : "is"} free for now for accounts that sign in with Google, no card needed. If they become paid later, nothing is ever charged without you choosing to pay.`
          : "Switching plans takes effect at once."}
      </p>
    </div>
  );
}
