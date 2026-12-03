import StatusPage from "@/components/StatusPage";

// The redirect sends visitors here when Safe Browsing flagged a link after it
// was created (PRD FR-13, rule 7.12). The destination is NOT shown or linked:
// the whole point is to keep people away from it.
export const metadata = { title: "Unsafe link blocked · Comets", robots: { index: false } };

export default function UnsafePage() {
  return (
    <StatusPage
      badge={
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-3xl" aria-hidden="true">
          ⚠️
        </span>
      }
      title="This link was blocked"
      message="Google Safe Browsing flagged where this link goes as dangerous (malware or phishing), so we stopped it to protect you. If you were sent this link, don't try to open the destination another way."
      actionLabel="Go to the Comets home page"
    />
  );
}
