"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { firstIssue, longUrlSchema, UNSAFE_URL_MESSAGE, UNSAFE_URL_STATUS } from "@/lib/validators";

// "Where this QR code opens", inside the QR designer of a saved link.
// The QR holds the short link, so changing the destination here works for
// codes that are already printed. Same request as the Edit popup on My links
// (PATCH /api/links/[id]), so the new address gets the same safety check.
export default function QrDestination({ linkId, longUrl }) {
  const router = useRouter();
  const [value, setValue] = useState(longUrl);
  const [savedUrl, setSavedUrl] = useState(longUrl);
  const [status, setStatus] = useState({ type: "idle", message: "" }); // idle | saving | saved | error

  async function handleSubmit(event) {
    event.preventDefault();
    const parsed = longUrlSchema.safeParse(value);
    if (!parsed.success) {
      setStatus({ type: "error", message: firstIssue(parsed.error) });
      return;
    }
    setStatus({ type: "saving", message: "" });
    try {
      const response = await fetch(`/api/links/${linkId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ longUrl: parsed.data }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          response.status === UNSAFE_URL_STATUS
            ? UNSAFE_URL_MESSAGE
            : (body?.error?.message ?? "Could not save the new address");
        setStatus({ type: "error", message });
        return;
      }
      setValue(body.link.longUrl);
      setSavedUrl(body.link.longUrl);
      setStatus({ type: "saved", message: "Saved. Codes you already printed now open this address." });
      router.refresh(); // the page heading and safety score show the new address
    } catch {
      setStatus({ type: "error", message: "Network error. Please try again." });
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-1.5 text-sm">
      <label htmlFor="qr-destination" className="font-medium">
        Where this QR code opens
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="qr-destination"
          type="url"
          inputMode="url"
          autoComplete="off"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setStatus({ type: "idle", message: "" });
          }}
          className="min-w-40 flex-1 rounded-lg border border-zinc-300 px-3 py-2 outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100"
        />
        <button
          type="submit"
          disabled={value.trim() === savedUrl || status.type === "saving"}
          className="rounded-lg border border-zinc-200 bg-white px-4 py-2 font-medium hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {status.type === "saving" ? "Saving…" : "Change"}
        </button>
      </div>
      <p
        role={status.type === "error" ? "alert" : "status"}
        className={`text-xs ${
          status.type === "error" ? "text-red-600" : status.type === "saved" ? "text-emerald-700" : "text-zinc-500"
        }`}
      >
        {status.message || "Change it any time. You don't need to print the code again."}
      </p>
    </form>
  );
}
