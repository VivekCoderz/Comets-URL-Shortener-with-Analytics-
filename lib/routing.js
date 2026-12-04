import { z } from "zod";
import { parseUserAgent } from "@/lib/enrich";
import { DEVICE_VALUES, MAX_RULES, OS_VALUES, RULE_TYPES, VARIANT_LABELS } from "@/lib/routingOptions";
import { longUrlSchema } from "@/lib/validators";

// Smart routing: one short link, different destinations.
//
//   rules       "iPhone users → App Store", "visitors from IN → Hindi page".
//               Checked in order; the first rule that matches wins.
//   variants    A/B test: split visitors between 2–4 URLs by weight
//               (e.g. 50/50). The chosen variant (A, B, C, D) is saved with
//               the click, so analytics can compare them.
//   activatesAt the link only starts working at this time (a launch).
//   fallbackUrl where visitors go instead of the "expired" page once the link
//               has expired (date or click limit) or before activatesAt.
//
// Order in the redirect: rules → variants → the link's main URL.
// Only reads the request (user-agent, Vercel's country header); nothing is
// stored apart from the variant label on the click.

const ruleSchema = z
  .object({
    type: z.enum(RULE_TYPES, { error: "Rule type must be device, os or country" }),
    values: z.array(z.string().trim().min(1)).min(1, "Pick at least one value for each rule").max(30),
    url: longUrlSchema,
  })
  .superRefine((rule, context) => {
    const allowed = rule.type === "device" ? DEVICE_VALUES : rule.type === "os" ? OS_VALUES : null;
    for (const value of rule.values) {
      const ok = allowed ? allowed.includes(value) : /^[A-Z]{2}$/.test(value);
      if (!ok) {
        context.addIssue({
          code: "custom",
          message: allowed
            ? `"${value}" isn't a ${rule.type} we know (use ${allowed.join(", ")})`
            : `"${value}" isn't a 2-letter country code like IN or US`,
        });
      }
    }
  });

const variantSchema = z.object({
  url: longUrlSchema,
  weight: z.number({ error: "Weight must be a number" }).int("Weight must be a whole number").min(1).max(100),
});

// PUT /api/links/[id]/routing body. Every part is optional; empty = off.
export const routingSchema = z.object({
  rules: z
    .array(
      z.preprocess(
        // Country codes are case-insensitive for the user: "in" → "IN".
        (rule) =>
          rule && rule.type === "country" && Array.isArray(rule.values)
            ? { ...rule, values: rule.values.map((v) => String(v).trim().toUpperCase()) }
            : rule,
        ruleSchema,
      ),
    )
    .max(MAX_RULES, `At most ${MAX_RULES} rules`)
    .default([]),
  variants: z
    .array(variantSchema)
    .max(VARIANT_LABELS.length, "At most 4 variants")
    .refine((list) => list.length !== 1, "An A/B test needs at least 2 variants")
    .default([]),
  fallbackUrl: longUrlSchema.nullable().default(null),
  activatesAt: z.iso
    .datetime({ offset: true, error: "Start time must be a date and time with a timezone" })
    .transform((value) => new Date(value))
    .nullable()
    .default(null),
});

// Every URL in a routing setup, without duplicates (for the Safe Browsing check).
export function routingUrls(routing) {
  return [
    ...new Set([...routing.rules.map((r) => r.url), ...routing.variants.map((v) => v.url), routing.fallbackUrl].filter(Boolean)),
  ];
}

// The small copy kept in the Redis link cache. null when routing is off,
// so ordinary links stay as small as before.
export function compactRouting(routing) {
  if (!routing) return null;
  const rules = routing.rules ?? [];
  const variants = routing.variants ?? [];
  const fallbackUrl = routing.fallbackUrl ?? null;
  const activatesAt = routing.activatesAt ? new Date(routing.activatesAt).toISOString() : null;
  if (!rules.length && !variants.length && !fallbackUrl && !activatesAt) return null;
  return {
    rules: rules.map(({ type, values, url }) => ({ type, values: [...values], url })),
    variants: variants.map(({ url, weight }) => ({ url, weight })),
    fallbackUrl,
    activatesAt,
  };
}

function ruleMatches(rule, visitor) {
  if (rule.type === "country") return rule.values.includes(visitor.country);
  if (rule.type === "device") return rule.values.includes(visitor.device);
  return rule.values.some((os) => os.toLowerCase() === String(visitor.os ?? "").toLowerCase());
}

// Who is clicking, from the request headers only.
export function visitorFrom(request) {
  const { device, os } = parseUserAgent(request.headers.get("user-agent"));
  return { device, os, country: (request.headers.get("x-vercel-ip-country") || "").toUpperCase() };
}

// → { url, variant: "A" | … | null, rule: index | null }
// `random` is a number in [0, 1); tests pass a fixed one.
export function pickDestination(link, visitor, random = Math.random()) {
  const routing = link.routing;
  if (!routing) return { url: link.url, variant: null, rule: null };

  const ruleIndex = (routing.rules ?? []).findIndex((rule) => ruleMatches(rule, visitor));
  if (ruleIndex !== -1) return { url: routing.rules[ruleIndex].url, variant: null, rule: ruleIndex };

  const variants = routing.variants ?? [];
  if (variants.length >= 2) {
    const total = variants.reduce((sum, v) => sum + v.weight, 0);
    let point = random * total;
    for (const [index, variant] of variants.entries()) {
      point -= variant.weight;
      if (point < 0) return { url: variant.url, variant: VARIANT_LABELS[index], rule: null };
    }
    return { url: variants.at(-1).url, variant: VARIANT_LABELS[variants.length - 1], rule: null };
  }
  return { url: link.url, variant: null, rule: null };
}

// Has the link's start time not come yet?
export function notLiveYet(link, now = Date.now()) {
  const at = link.routing?.activatesAt;
  return Boolean(at && Date.parse(at) > now);
}
