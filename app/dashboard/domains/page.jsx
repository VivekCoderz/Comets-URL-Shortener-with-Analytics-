"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CopyButton from "@/components/CopyButton";
import Modal from "@/components/Modal";

// /dashboard/domains: your own short domain, e.g. go.yourbrand.com/fest
// (API: app/api/domains, rules: lib/domains.js).
// Steps for the owner: add the domain → add the DNS record(s) we show at
// their DNS provider → "Check again" until it says Active → pick the domain
// when creating a link.

const STATUS = {
  active: { label: "Active", className: "bg-emerald-50 text-emerald-700" },
  dns: { label: "Waiting for DNS", className: "bg-amber-50 text-amber-800" },
  verify: { label: "Needs TXT record", className: "bg-amber-50 text-amber-800" },
};

const inputClass =
  "w-full rounded-xl border border-zinc-300 px-4 py-2.5 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100";
const smallButton =
  "rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium hover:bg-zinc-50 disabled:opacity-50";

export default function DomainsPage() {
  const [state, setState] = useState({ status: "loading", domains: [], limit: 0, enabled: true, error: "" });
  const [version, setVersion] = useState(0); // bump to load the list again
  const [removing, setRemoving] = useState(null);

  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const res = await fetch("/api/domains");
        const body = await res.json().catch(() => null);
        if (ignore) return;
        if (!res.ok) {
          setState((s) => ({ ...s, status: "error", error: body?.error?.message ?? "Could not load your domains." }));
          return;
        }
        setState({ status: "ready", domains: body.domains, limit: body.limit, enabled: body.enabled, error: "" });
      } catch {
        if (!ignore) setState((s) => ({ ...s, status: "error", error: "Could not reach the server." }));
      }
    })();
    return () => {
      ignore = true;
    };
  }, [version]);

  const reload = () => setVersion((v) => v + 1);
  const replaceDomain = (domain) =>
    setState((s) => ({ ...s, domains: s.domains.map((d) => (d.id === domain.id ? domain : d)) }));

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-semibold">Custom domains</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Share links on your own domain, like <span className="font-mono">go.yourbrand.com/sale</span>. We
          recommend a subdomain (go., link., l.) so your main website is not affected.
        </p>
      </header>

      {state.status === "loading" && <Message>Loading your domains…</Message>}
      {state.status === "error" && <Message tone="error">{state.error}</Message>}

      {state.status === "ready" && !state.enabled && (
        <Message>Custom domains are not switched on for this site yet.</Message>
      )}
      {state.status === "ready" && state.enabled && state.limit === 0 && (
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-5 text-sm">
          <p className="font-medium text-orange-900">Custom domains are part of the Pro and Business plans.</p>
          <Link href="/dashboard/billing" className="mt-2 inline-block font-semibold text-orange-700 underline">
            See Plan &amp; billing
          </Link>
        </div>
      )}
      {state.status === "ready" && state.enabled && state.limit > 0 && (
        <AddDomainForm full={state.domains.length >= state.limit} limit={state.limit} onAdded={reload} />
      )}

      {state.status === "ready" &&
        state.domains.map((domain) => (
          <DomainCard key={domain.id} domain={domain} onChange={replaceDomain} onRemove={() => setRemoving(domain)} />
        ))}

      <RemoveModal
        domain={removing}
        onClose={() => setRemoving(null)}
        onRemoved={() => {
          setRemoving(null);
          reload();
        }}
      />
    </div>
  );
}

function AddDomainForm({ full, limit, onAdded }) {
  const [hostname, setHostname] = useState("");
  const [status, setStatus] = useState({ type: "idle", message: "" });

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ type: "saving", message: "" });
    try {
      const res = await fetch("/api/domains", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hostname }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setStatus({ type: "error", message: body?.error?.message ?? "Could not add the domain." });
        return;
      }
      setHostname("");
      setStatus({ type: "idle", message: "" });
      onAdded();
    } catch {
      setStatus({ type: "error", message: "Network error. Please try again." });
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="font-semibold">Add a domain</h2>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={hostname}
          onChange={(event) => setHostname(event.target.value)}
          disabled={full}
          aria-label="Domain"
          autoComplete="off"
          spellCheck={false}
          placeholder="go.yourbrand.com"
          className={`${inputClass} font-mono`}
        />
        <button
          type="submit"
          disabled={full || status.type === "saving" || !hostname.trim()}
          className="rounded-xl bg-linear-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-white hover:opacity-90 disabled:opacity-50"
        >
          {status.type === "saving" ? "Adding…" : "Add domain"}
        </button>
      </div>
      {full && <p className="text-sm text-zinc-500">Your plan allows {limit} domains. Remove one to add another.</p>}
      {status.type === "error" && (
        <p role="alert" className="text-sm text-red-600">
          {status.message}
        </p>
      )}
    </form>
  );
}

function DomainCard({ domain, onChange, onRemove }) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const badge = STATUS[domain.status] ?? STATUS.dns;

  async function check() {
    setChecking(true);
    setError("");
    try {
      const res = await fetch(`/api/domains/${domain.id}/check`, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message ?? "Could not check the domain.");
        return;
      }
      onChange(body.domain);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setChecking(false);
    }
  }

  // TXT records first (they prove the domain is yours), then the record that points it here.
  const records = [
    ...(domain.status === "verify" ? domain.verification.map((r) => ({ type: r.type, name: r.domain, value: r.value })) : []),
    ...(domain.status !== "active" && domain.dnsRecord ? [domain.dnsRecord] : []),
  ];

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-mono font-semibold break-all">{domain.hostname}</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>{badge.label}</span>
        </div>
        <div className="flex gap-2">
          {domain.status !== "active" && (
            <button type="button" onClick={check} disabled={checking} className={smallButton}>
              {checking ? "Checking…" : "Check again"}
            </button>
          )}
          <button type="button" onClick={onRemove} className={`${smallButton} text-red-600`}>
            Remove
          </button>
        </div>
      </div>

      {domain.status === "active" ? (
        <p className="text-sm text-zinc-600">
          Ready. Choose <span className="font-mono">{domain.hostname}</span> under “Domain” when you create a link
          on <Link href="/dashboard/links" className="text-orange-700 underline">My links</Link>.
        </p>
      ) : (
        <div className="flex flex-col gap-2 text-sm">
          <p className="text-zinc-600">
            Add {records.length === 1 ? "this record" : "these records"} where you manage DNS for your domain
            (GoDaddy, Hostinger, Cloudflare…), then press “Check again”. DNS changes can take from a few minutes to a
            few hours.
          </p>
          <div className="overflow-x-auto rounded-xl border border-zinc-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-50 text-xs tracking-wide text-zinc-500 uppercase">
                <tr>
                  <th className="px-4 py-2 font-medium">Type</th>
                  <th className="px-4 py-2 font-medium">Name</th>
                  <th className="px-4 py-2 font-medium">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {records.map((record) => (
                  <tr key={`${record.type}-${record.name}-${record.value}`}>
                    <td className="px-4 py-2 font-mono">{record.type}</td>
                    <td className="px-4 py-2 font-mono break-all">{record.name}</td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <code className="font-mono break-all">{record.value}</code>
                        <CopyButton text={record.value} label="" />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {domain.status === "dns" && domain.dnsRecord?.type === "CNAME" && (
            <p className="text-xs text-zinc-500">
              If you use Cloudflare, set this record to “DNS only” (grey cloud).
            </p>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </section>
  );
}

function RemoveModal({ domain, onClose, onRemoved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function close() {
    setError("");
    onClose();
  }

  async function handleRemove() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/domains/${domain.id}`, { method: "DELETE" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.error?.message ?? "Could not remove the domain.");
        return;
      }
      onRemoved();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={Boolean(domain)} onClose={close} labelledBy="remove-domain-title">
      {domain && (
        <>
          <h2 id="remove-domain-title" className="text-lg font-semibold">
            Remove {domain.hostname}?
          </h2>
          <p className="mt-2 text-sm text-zinc-500">
            Links on this domain stop opening there and go back to the main CometURL address. Links you already
            shared with <span className="font-mono">{domain.hostname}</span> will stop working.
          </p>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {error}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={close} className={smallButton}>
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRemove}
              disabled={busy}
              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              {busy ? "Removing…" : "Remove domain"}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function Message({ tone, children }) {
  return (
    <p
      className={`rounded-2xl border border-zinc-200 bg-white px-5 py-8 text-center text-sm ${
        tone === "error" ? "text-red-600" : "text-zinc-500"
      }`}
    >
      {children}
    </p>
  );
}
