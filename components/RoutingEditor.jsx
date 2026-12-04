"use client";

import { useEffect, useState } from "react";
import { DEVICE_VALUES, MAX_RULES, OS_VALUES, VARIANT_LABELS } from "@/lib/routingOptions";

// Smart routing editor on the link details page (lib/routing.js).
// Loads GET /api/links/[id]/routing and saves with PUT (the server checks
// every URL again, including Google Safe Browsing).

const input =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100";
const small = "rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium hover:bg-zinc-50";
const numberFormat = new Intl.NumberFormat("en-IN");

const RULE_HELP = {
  device: "Phone, tablet or computer",
  os: "iPhone/iPad (iOS), Android, Windows…",
  country: "2-letter codes, e.g. IN, US, GB",
};

// "2026-12-10T18:00" typed in the browser is Indian time (the app's time zone).
const toIso = (local) => (local ? `${local}:00+05:30` : null);
function toLocalInput(iso) {
  if (!iso) return "";
  const ist = new Date(new Date(iso).getTime() + 330 * 60 * 1000);
  return ist.toISOString().slice(0, 16);
}

export default function RoutingEditor({ linkId, longUrl }) {
  const [state, setState] = useState({ status: "loading" });
  const [form, setForm] = useState(null);
  const [save, setSave] = useState({ status: "idle", message: "" });

  useEffect(() => {
    let ignore = false;
    fetch(`/api/links/${linkId}/routing`)
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error?.message ?? "Could not load smart routing.");
        return body;
      })
      .then((body) => {
        if (ignore) return;
        const routing = body.routing ?? {};
        setForm({
          rules: (routing.rules ?? []).map((rule) => ({ ...rule, values: rule.values.join(", ") })),
          variants: routing.variants ?? [],
          fallbackUrl: routing.fallbackUrl ?? "",
          activatesAt: toLocalInput(routing.activatesAt),
        });
        setState({ status: "ready", variantClicks: body.variantClicks });
      })
      .catch((error) => !ignore && setState({ status: "error", error: error.message }));
    return () => {
      ignore = true;
    };
  }, [linkId]);

  if (state.status === "loading") return <Card><p className="text-sm text-zinc-500">Loading smart routing…</p></Card>;
  if (state.status === "error") return <Card><p role="alert" className="text-sm text-red-600">{state.error}</p></Card>;

  const set = (patch) => setForm((current) => ({ ...current, ...patch }));
  const setRule = (index, patch) => set({ rules: form.rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)) });
  const setVariant = (index, patch) => set({ variants: form.variants.map((v, i) => (i === index ? { ...v, ...patch } : v)) });
  const totalWeight = form.variants.reduce((sum, v) => sum + (Number(v.weight) || 0), 0);

  async function handleSave(event) {
    event.preventDefault();
    setSave({ status: "saving", message: "" });
    const body = {
      rules: form.rules.map((rule) => ({
        type: rule.type,
        values: rule.values.split(",").map((v) => v.trim()).filter(Boolean),
        url: rule.url.trim(),
      })),
      variants: form.variants.map((v) => ({ url: v.url.trim(), weight: Number(v.weight) })),
      fallbackUrl: form.fallbackUrl.trim() || null,
      activatesAt: toIso(form.activatesAt),
    };
    try {
      const res = await fetch(`/api/links/${linkId}/routing`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const answer = await res.json().catch(() => null);
      if (!res.ok) {
        setSave({ status: "error", message: answer?.error?.message ?? "Could not save." });
        return;
      }
      setSave({ status: "saved", message: answer.routing ? "Saved. The next click uses it." : "Smart routing is off." });
    } catch {
      setSave({ status: "error", message: "Network error. Please try again." });
    }
  }

  return (
    <Card>
      <form onSubmit={handleSave} noValidate className="flex flex-col gap-6">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <span aria-hidden="true">🧭</span> Smart routing
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Send different visitors to different pages. Rules are checked first (top to bottom), then the A/B split,
            then the main URL.
          </p>
        </div>

        {/* Rules */}
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Rules</h3>
          {form.rules.length === 0 && <p className="text-sm text-zinc-500">No rules. Example: iPhone users → your App Store page.</p>}
          {form.rules.map((rule, index) => (
            <div key={index} className="grid gap-2 rounded-xl border border-zinc-200 p-3 sm:grid-cols-[8rem_1fr_1.5fr_auto] sm:items-start">
              <label className="text-xs font-medium text-zinc-500">
                If visitor&apos;s
                <select value={rule.type} onChange={(e) => setRule(index, { type: e.target.value, values: "" })} className={`${input} mt-1`}>
                  <option value="device">Device</option>
                  <option value="os">OS</option>
                  <option value="country">Country</option>
                </select>
              </label>
              <label className="text-xs font-medium text-zinc-500">
                is one of
                <ValuePicker rule={rule} onChange={(values) => setRule(index, { values })} />
                <span className="mt-1 block font-normal text-zinc-400">{RULE_HELP[rule.type]}</span>
              </label>
              <label className="text-xs font-medium text-zinc-500">
                send them to
                <input value={rule.url} onChange={(e) => setRule(index, { url: e.target.value })} placeholder="https://…" className={`${input} mt-1`} />
              </label>
              <button type="button" onClick={() => set({ rules: form.rules.filter((_, i) => i !== index) })} className={`${small} self-end text-red-600`} aria-label={`Remove rule ${index + 1}`}>
                Remove
              </button>
            </div>
          ))}
          {form.rules.length < MAX_RULES && (
            <div>
              <button type="button" onClick={() => set({ rules: [...form.rules, { type: "os", values: "", url: "" }] })} className={small}>
                + Add rule
              </button>
            </div>
          )}
        </section>

        {/* A/B test */}
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">A/B test</h3>
          {form.variants.length === 0 ? (
            <p className="text-sm text-zinc-500">Split visitors between 2–4 pages and compare the clicks below.</p>
          ) : (
            form.variants.map((variant, index) => (
              <div key={index} className="grid items-center gap-2 sm:grid-cols-[2rem_1fr_7rem_5rem_auto]">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 font-mono text-sm font-bold text-blue-700">
                  {VARIANT_LABELS[index]}
                </span>
                <input value={variant.url} onChange={(e) => setVariant(index, { url: e.target.value })} placeholder="https://…" aria-label={`Variant ${VARIANT_LABELS[index]} URL`} className={input} />
                <input type="number" min={1} max={100} value={variant.weight} onChange={(e) => setVariant(index, { weight: e.target.value })} aria-label={`Variant ${VARIANT_LABELS[index]} weight`} className={input} />
                <span className="text-sm text-zinc-500">
                  {totalWeight > 0 ? Math.round(((Number(variant.weight) || 0) / totalWeight) * 100) : 0}%
                </span>
                <button type="button" onClick={() => set({ variants: form.variants.filter((_, i) => i !== index) })} className={`${small} text-red-600`} aria-label={`Remove variant ${VARIANT_LABELS[index]}`}>
                  Remove
                </button>
              </div>
            ))
          )}
          <div className="flex gap-2">
            {form.variants.length === 0 ? (
              <button
                type="button"
                onClick={() => set({ variants: [{ url: longUrl, weight: 50 }, { url: "", weight: 50 }] })}
                className={small}
              >
                + Start an A/B test
              </button>
            ) : (
              form.variants.length < VARIANT_LABELS.length && (
                <button type="button" onClick={() => set({ variants: [...form.variants, { url: "", weight: 25 }] })} className={small}>
                  + Add variant
                </button>
              )
            )}
          </div>
          <VariantResults rows={state.variantClicks} />
        </section>

        {/* Schedule + fallback */}
        <section className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Goes live at <span className="font-normal text-zinc-500">(India time, optional)</span>
            <input type="datetime-local" value={form.activatesAt} onChange={(e) => set({ activatesAt: e.target.value })} className={`${input} font-normal`} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Fallback URL <span className="font-normal text-zinc-500">(before it&apos;s live and after it expires)</span>
            <input value={form.fallbackUrl} onChange={(e) => set({ fallbackUrl: e.target.value })} placeholder="https://…" className={`${input} font-normal`} />
          </label>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={save.status === "saving"}
            className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {save.status === "saving" ? "Saving…" : "Save routing"}
          </button>
          {save.message && (
            <p role={save.status === "error" ? "alert" : "status"} className={`text-sm ${save.status === "error" ? "text-red-600" : "text-emerald-700"}`}>
              {save.message}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}

// Device and OS: tick boxes. Country: free text (IN, US…).
function ValuePicker({ rule, onChange }) {
  const options = rule.type === "device" ? DEVICE_VALUES : rule.type === "os" ? OS_VALUES : null;
  if (!options) {
    return <input value={rule.values} onChange={(e) => onChange(e.target.value)} placeholder="IN, US" className={`${input} mt-1 uppercase`} />;
  }
  const chosen = rule.values.split(",").map((v) => v.trim()).filter(Boolean);
  const toggle = (value) =>
    onChange((chosen.includes(value) ? chosen.filter((v) => v !== value) : [...chosen, value]).join(", "));
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {options.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={chosen.includes(value)}
          onClick={() => toggle(value)}
          className={`rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${
            chosen.includes(value) ? "border-orange-500 bg-orange-50 text-orange-700" : "border-zinc-200 text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          {value}
        </button>
      ))}
    </div>
  );
}

// Real clicks per variant (bots and refreshes left out).
function VariantResults({ rows }) {
  if (!rows?.length) return null;
  const best = Math.max(...rows.map((row) => row.clicks));
  return (
    <div className="rounded-xl bg-zinc-50 p-3">
      <p className="mb-2 text-xs font-semibold tracking-wide text-zinc-500 uppercase">Results so far</p>
      <ul className="flex flex-col gap-2 text-sm">
        {rows.map((row) => (
          <li key={row.variant} className="flex items-center gap-3">
            <span className="w-5 font-mono font-bold text-blue-700">{row.variant}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-200">
              <div className="h-full rounded-full bg-orange-500" style={{ width: `${(row.clicks / best) * 100}%` }} />
            </div>
            <span className="w-40 text-right text-zinc-600">
              {numberFormat.format(row.clicks)} clicks · {numberFormat.format(row.uniqueVisitors)} people
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Card({ children }) {
  return <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">{children}</section>;
}
