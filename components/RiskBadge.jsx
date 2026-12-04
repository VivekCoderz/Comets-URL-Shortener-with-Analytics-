// Link Guardian risk display (lib/riskScore.js). No hooks, so it works in
// server and client components alike.
//   <RiskBadge risk={link.risk} />  small coloured pill: "Low risk · 0"
//   <RiskCard risk={…} reportCount={…} />  the badge + the reasons, for the link page

export const RISK_STYLES = {
  low: { label: "Low risk", pill: "bg-emerald-100 text-emerald-700", bar: "bg-emerald-500", icon: "🛡️" },
  medium: { label: "Medium risk", pill: "bg-amber-100 text-amber-800", bar: "bg-amber-500", icon: "⚠️" },
  high: { label: "High risk", pill: "bg-red-100 text-red-700", bar: "bg-red-500", icon: "🚨" },
};

export function RiskBadge({ risk }) {
  if (!risk) return <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-500">Not scored</span>;
  const style = RISK_STYLES[risk.level];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${style.pill}`}>
      {style.label}
      <span className="font-mono opacity-70">· {risk.score}</span>
    </span>
  );
}

// Score bar (0–100) with an accessible label.
export function RiskMeter({ risk }) {
  const style = RISK_STYLES[risk?.level ?? "low"];
  const score = risk?.score ?? 0;
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={score}
      aria-label="Risk score"
      className="h-2 w-full overflow-hidden rounded-full bg-zinc-100"
    >
      <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${Math.max(score, 2)}%` }} />
    </div>
  );
}

export function RiskCard({ risk, reportCount = 0 }) {
  const style = RISK_STYLES[risk?.level ?? "low"];
  return (
    <section aria-labelledby="risk-title" className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="risk-title" className="flex items-center gap-2 font-semibold">
          <span aria-hidden="true">{style.icon}</span> Link Guardian
        </h2>
        <RiskBadge risk={risk} />
      </div>
      <div className="mt-3">
        <RiskMeter risk={risk} />
      </div>
      {risk?.reasons?.length ? (
        <ul className="mt-3 flex flex-col gap-1.5 text-sm text-zinc-600">
          {risk.reasons.map((reason) => (
            <li key={reason.code} className="flex gap-2">
              <span aria-hidden="true" className="text-zinc-400">•</span>
              {reason.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-zinc-500">
          {risk ? "No warning signs in this address." : "This link hasn't been scored yet. Open Link Guardian to score it."}
        </p>
      )}
      {reportCount > 0 && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Visitors reported this link {reportCount} {reportCount === 1 ? "time" : "times"}. Check where it goes.
        </p>
      )}
      <p className="mt-3 text-xs text-zinc-400">
        Based on the address only (we never open the page). A warning, not a block.
      </p>
    </section>
  );
}
