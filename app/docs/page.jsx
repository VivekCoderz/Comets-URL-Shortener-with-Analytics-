import Link from "next/link";
import ApiConsole from "@/components/ApiConsole";
import BrandLogo from "@/components/BrandLogo";
import Breadcrumbs from "@/components/Breadcrumbs";
import { Footer } from "@/components/home/LandingSections";
import { getEnv } from "@/lib/env";
import { openApiSpec } from "@/lib/openapi";
import { pageMetadata } from "@/lib/site";

// /docs: public API reference (PRD FR-12), built from the same OpenAPI spec
// that GET /api/v1/openapi.json serves, so the docs can't drift from it.
export const metadata = pageMetadata({
  title: "URL Shortener API Docs (REST) · CometURL",
  description: "Create short links and read click analytics from your own app with the CometURL REST API.",
  path: "/docs",
});

const METHOD_COLORS = {
  get: "bg-emerald-500/15 text-emerald-300",
  post: "bg-orange-500/20 text-orange-200",
};

function curlFor(base, method, path, operation) {
  const example = operation.requestBody?.content?.["application/json"]?.example;
  const lines = [
    `curl${method === "get" ? "" : ` -X ${method.toUpperCase()}`} "${base}${path.replace("{code}", "geeta-fest")}"`,
    `  -H "Authorization: Bearer $KEY"`,
  ];
  if (example) {
    lines.push(`  -H "Content-Type: application/json"`);
    lines.push(`  -d '${JSON.stringify(example)}'`);
  }
  return lines.join(" \\\n");
}

export default function DocsPage() {
  const base = getEnv({ publicOnly: true }).NEXT_PUBLIC_BASE_URL.replace(
    /\/$/,
    "",
  );
  const spec = openApiSpec(base);
  const endpoints = Object.entries(spec.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, operation]) => ({
      path,
      method,
      operation,
    })),
  );

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#050B2B] text-white">
      <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-orange-600/25 blur-3xl" />
      <div className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />

      <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-8">
        <span className="flex items-center gap-3">
          <BrandLogo tone="dark" size="md" compact />
          <span className="rounded-md border border-white/15 px-2 py-0.5 text-xs font-medium text-zinc-300">
            API
          </span>
        </span>
        <nav className="flex gap-2 text-sm font-medium">
          <a
            href="/api/v1/openapi.json"
            className="rounded-lg px-3 py-2 text-zinc-300 hover:text-white"
          >
            openapi.json
          </a>
          <Link
            href="/dashboard/api-keys"
            className="rounded-lg border border-white/30 px-4 py-2 hover:bg-white/10"
          >
            Get a key
          </Link>
        </nav>
      </header>

      <main className="relative mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-8">
        <Breadcrumbs
          items={[
            { name: "Home", path: "/" },
            { name: "API docs", path: "/docs" },
          ]}
        />
        <section className="flex flex-col gap-3">
          <h1 className="text-4xl font-bold tracking-tight">
            {spec.info.title}
          </h1>
          <p className="max-w-2xl text-zinc-300">
            Create short links and read their analytics from your own app, e.g.
            SMS reminders, an e-commerce backend or a college fest website.
          </p>
          <ol className="mt-2 grid gap-3 text-sm sm:grid-cols-3">
            <li className="rounded-xl border border-white/10 bg-white/5 p-4">
              <b className="block">1. Create a key</b>
              <span className="text-zinc-400">
                Dashboard → API keys. Pick the scopes. The key is shown once.
              </span>
            </li>
            <li className="rounded-xl border border-white/10 bg-white/5 p-4">
              <b className="block">2. Send it</b>
              <span className="font-mono text-xs text-zinc-300">
                Authorization: Bearer sk_…
              </span>
            </li>
            <li className="rounded-xl border border-white/10 bg-white/5 p-4">
              <b className="block">3. Stay in limits</b>
              <span className="text-zinc-400">
                60 requests a minute per key (600 on Pro, 2,000 on Business). Watch X-RateLimit-*.
              </span>
            </li>
          </ol>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Try it</h2>
          <ApiConsole />
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">Endpoints</h2>
          {endpoints.map(({ path, method, operation }) => (
            <article
              key={`${method} ${path}`}
              id={operation.operationId}
              className="rounded-2xl border border-white/10 bg-white/5 p-5"
            >
              <h3 className="flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold uppercase ${METHOD_COLORS[method]}`}
                >
                  {method}
                </span>
                <code className="font-mono text-sm">{path}</code>
                <span className="text-sm text-zinc-400">
                  {operation.summary}
                </span>
              </h3>
              <p className="mt-2 text-sm text-zinc-300">
                {operation.description}
              </p>

              {operation.parameters?.length > 0 && (
                <table className="mt-3 w-full text-left text-sm">
                  <thead className="text-xs text-zinc-400">
                    <tr>
                      <th className="py-1 pr-4 font-medium">Parameter</th>
                      <th className="py-1 pr-4 font-medium">In</th>
                      <th className="py-1 font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {operation.parameters.map((param) => (
                      <tr key={param.name} className="border-t border-white/5">
                        <td className="py-1.5 pr-4 font-mono text-xs">
                          {param.name}
                        </td>
                        <td className="py-1.5 pr-4 text-zinc-400">
                          {param.in}
                        </td>
                        <td className="py-1.5 text-zinc-300">
                          {param.description ?? ""}{" "}
                          {param.schema?.enum
                            ? `(${param.schema.enum.join(" | ")})`
                            : ""}
                          {param.schema?.default !== undefined
                            ? ` default ${param.schema.default}`
                            : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <pre className="mt-3 overflow-x-auto rounded-lg bg-black/40 p-3 text-xs text-zinc-200">
                {curlFor(base, method, path, operation)}
              </pre>

              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {Object.entries(operation.responses).map(
                  ([status, response]) => (
                    <span
                      key={status}
                      title={response.description}
                      className={`rounded-md px-2 py-1 font-mono ${
                        Number(status) < 300
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-white/10 text-zinc-300"
                      }`}
                    >
                      {status} · {response.description}
                    </span>
                  ),
                )}
              </div>
            </article>
          ))}
        </section>

        <section className="flex flex-col gap-2 text-sm text-zinc-300">
          <h2 className="text-xl font-semibold text-white">Errors</h2>
          <p>
            Every error has the same shape:{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-xs">
              {`{ "error": { "code": "ALIAS_TAKEN", "message": "…" } }`}
            </code>
            . Someone else&apos;s link always answers <b>404</b>, never 403, so
            codes can&apos;t be probed.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
