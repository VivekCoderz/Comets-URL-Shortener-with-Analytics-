import { z } from "zod";
import { getEnv } from "@/lib/env";
import { isReserved } from "@/lib/reserved";
import { dayCount, isCalendarDay } from "@/lib/time";
import { hasCredentials, isOwnHost, isPrivateHost } from "@/lib/urlRules";

// Input rules shared by the pages (browser) and the route handlers (server).
// This file must stay free of server-only code so forms can import it too.

// " Riya@Mail.com " and "riya@mail.com" are the same account:
// trim spaces, lower-case, then check it looks like an email.
const email = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address" }));

const password = z
  .string({ error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters"); // bcrypt only uses the first 72 bytes

export const signupSchema = z.object({
  email,
  password,
  name: z.string().trim().max(60, "Name must be at most 60 characters").optional(),
});

export const loginSchema = z.object({
  email,
  // On login we don't repeat the length rule: a wrong password is just "invalid".
  password: z.string({ error: "Password is required" }).min(1, "Password is required"),
});

export const linkPasswordSchema = z
  .string({ error: "Password is required" })
  .trim()
  .min(6, "Password must be at least 6 characters")
  .max(128, "Password must be at most 128 characters")
  .optional();

export const longUrlSchema = z
  .string({ error: "URL is required" })
  .trim()
  .max(2048, "URL must be at most 2,048 characters")
  .superRefine((value, context) => {
    let url;
    try {
      url = new URL(value);
    } catch {
      context.addIssue({ code: "custom", message: "Enter a valid URL" });
      return;
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      context.addIssue({ code: "custom", message: "URL must use http or https" });
      return;
    }

    // Compared by hostname, so "OUR-DOMAIN.", ":443" or another port can't
    // sneak a link to ourselves through (redirect loop, security review CMT-69).
    if (isOwnHost(url, getEnv({ publicOnly: true }).NEXT_PUBLIC_BASE_URL)) {
      context.addIssue({ code: "custom", message: "URL cannot point to this shortener" });
      return;
    }

    // "https://paypal.com@evil.example" opens evil.example: a phishing trick.
    if (hasCredentials(url)) {
      context.addIssue({ code: "custom", message: "URL cannot contain a username or password" });
      return;
    }

    // localhost, 127.0.0.1, 192.168.x.x … would open the VISITOR's own network.
    if (isPrivateHost(url.hostname)) {
      context.addIssue({ code: "custom", message: "URL cannot point to a private or local address" });
    }
  });

// Custom alias, e.g. "geeta-fest" (PRD FR-04): 3–30 characters, only a-z 0-9
// and "-", must start and end with a letter or digit, no "--".
// /^[a-z0-9]+(-[a-z0-9]+)*$/ means: letters/digits, then any number of
// "-letters/digits" groups. That rules out a hyphen at either end and "--".
const ALIAS_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/i;

export const aliasSchema = z
  .string({ error: "Alias must be text" })
  .superRefine((value, context) => {
    // `params.apiCode` tells the route which error code to send back.
    if (isReserved(value)) {
      context.addIssue({
        code: "custom",
        message: `"${value.toLowerCase()}" is a reserved word. Please choose another alias.`,
        params: { apiCode: "RESERVED_ALIAS" },
      });
    } else if (value.length < 3 || value.length > 30) {
      context.addIssue({
        code: "custom",
        message: "Alias must be 3–30 characters",
        params: { apiCode: "INVALID_ALIAS" },
      });
    } else if (!ALIAS_PATTERN.test(value)) {
      context.addIssue({
        code: "custom",
        message:
          "Alias can use only a-z, 0-9 and single hyphens, and must start and end with a letter or digit",
        params: { apiCode: "INVALID_ALIAS" },
      });
    }
  })
  // Lower-case only AFTER the checks: some Unicode letters turn into plain
  // ASCII when lower-cased (the Kelvin sign "K" becomes "k"), and we want
  // those rejected, not quietly accepted.
  .transform((value) => value.toLowerCase());

// Link tags, e.g. ["fest", "instagram-ads"], to organise links on My links.
// Lower-case like aliases, 1–30 characters of a-z, 0-9 and "-".
// "Fest" and "fest" are the same tag, so the list is lower-cased and then
// de-duplicated before we count it (at most 10 per link).
export const MAX_TAGS = 10;

export const tagSchema = z
  .string({ error: "Each tag must be text" })
  .trim()
  .toLowerCase()
  .min(1, "Tags can't be empty")
  .max(30, "Each tag can be at most 30 characters")
  .regex(/^[a-z0-9-]+$/, "Tags can use only a-z, 0-9 and hyphens");

export const tagsSchema = z
  .array(tagSchema, { error: "tags must be a list of tags" })
  .transform((tags) => [...new Set(tags)]) // a Set keeps each tag only once
  .refine((tags) => tags.length <= MAX_TAGS, `A link can have at most ${MAX_TAGS} tags`);

// Query string for GET /api/links: ?page=1&limit=20
// Values in a URL are always text, so z.coerce turns "2" into the number 2.
export const listLinksQuerySchema = z.object({
  page: z.coerce.number().int("page must be a whole number").min(1, "page must be 1 or more").default(1),
  limit: z.coerce
    .number()
    .int("limit must be a whole number")
    .min(1, "limit must be 1 or more")
    .max(100, "limit must be 100 or less")
    .default(20),
  // Free-text search in code, title and destination (PRD section 9: ?search).
  search: z.string().trim().max(100, "search must be at most 100 characters").optional(),
  // ?status= what a visitor would see when opening the link (see listLinks()).
  status: z
    .enum(["active", "paused", "expired", "unsafe"], {
      error: "status must be active, paused, expired or unsafe",
    })
    .optional(),
  // ?tag=fest shows only links with that tag.
  tag: tagSchema.optional(),
  // ?sort= newest (default) | oldest | clicks (most clicks first).
  sort: z
    .enum(["newest", "oldest", "clicks"], { error: "sort must be newest, oldest or clicks" })
    .default("newest"),
});

// Link expiry (PRD FR-08, CMT-32).
//
// expiresAt: an ISO date-time WITH a timezone, e.g. "2026-12-01T18:00:00+05:30"
// or "2026-12-01T12:30:00Z". Without a timezone we would have to guess which
// country's 6 pm is meant, so that is an error. Must be in the future.
// Becomes a Date object after parsing.
export const expiresAtSchema = z
  .iso.datetime({
    offset: true,
    error: "Expiry date must be a date and time with a timezone, e.g. 2026-12-01T18:00:00+05:30",
  })
  .transform((value) => new Date(value))
  .refine((date) => date.getTime() > Date.now(), "Expiry date must be in the future");

// maxClicks: the link stops working after this many clicks. Whole number, 1 or more.
// (Zod's .int() also refuses numbers too big for JavaScript to count exactly.)
export const maxClicksSchema = z
  .number({ error: "Click limit must be a number" })
  .int("Click limit must be a whole number")
  .min(1, "Click limit must be 1 or more");

// Body for PATCH /api/links/[id] (CMT-15). Every field is optional, but at least
// one must be sent. The short code itself can never be changed (PRD rule 7.11).
export const editLinkSchema = z
  .object({
    longUrl: longUrlSchema.optional(),
    // "" or null removes the title.
    title: z
      .string()
      .trim()
      .max(100, "Title must be at most 100 characters")
      .nullable()
      .optional()
      .transform((value) => (value === "" ? null : value)),
    isActive: z.boolean({ error: "isActive must be true or false" }).optional(),
    // null removes the expiry date / click limit (CMT-32).
    expiresAt: expiresAtSchema.nullable().optional(),
    maxClicks: maxClicksSchema.nullable().optional(),
    // Link password (CMT-44): a new password sets or replaces it, null removes it.
    password: linkPasswordSchema.nullable(),
    // The full new list of tags; [] removes them all.
    tags: tagsSchema.optional(),
    // Custom domain (lib/domains.js): one of the user's active domains, or
    // null for the main site. The route checks that the domain is theirs.
    domain: z.string().trim().toLowerCase().min(1).max(253).nullable().optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: "Send at least one of: longUrl, title, isActive, expiresAt, maxClicks, password, tags, domain",
  });

// PATCH /api/email/preferences: { firstClick?: boolean, weekly?: boolean }.
const emailSwitch = z.boolean({ error: "Each email setting must be true or false" }).optional();
export const emailPrefsSchema = z
  .strictObject({ firstClick: emailSwitch, weekly: emailSwitch })
  .refine((prefs) => Object.keys(prefs).length > 0, "Send at least one email setting");

// Turns a Zod error into one short message for the user.
export function firstIssue(error) {
  return error.issues[0]?.message ?? "Invalid input";
}

// PRD FR-13 + section 9: the server answers 422 when Safe Browsing flags the
// URL (CMT-52). The forms show this text under the URL box (CMT-50), on
// create and on edit.
export const UNSAFE_URL_STATUS = 422;
export const UNSAFE_URL_MESSAGE = "This URL is flagged as unsafe";

// ?range= for GET /api/links/[id]/analytics (CMT-26): the 7d / 30d / 90d buttons.
// No range = 7 days. Anything else is an error, not silently 7.
export const analyticsRangeSchema = z
  .enum(["7", "30", "90"], { error: "range must be 7, 30 or 90" })
  .default("7")
  .transform(Number);

// Query string of the dashboard analytics routes (link analytics, its CSV
// export, and the overview). Builds on the 7d / 30d / 90d buttons above:
//   ?range=7|30|90                  the last 7 / 30 / 90 Indian days
//   ?from=2026-11-01&to=2026-11-30  a custom range of Indian days, both days
//                                   included, at most 365 days; wins over range
//   ?group=day|week|month           how the clicks chart adds days up (default day)
export const MAX_CUSTOM_RANGE_DAYS = 365;

const dayParam = z.string().refine(isCalendarDay, "Dates must be real days written as YYYY-MM-DD");

export const analyticsQuerySchema = z
  .object({
    range: z.enum(["7", "30", "90"], { error: "range must be 7, 30 or 90" }).optional(),
    from: dayParam.optional(),
    to: dayParam.optional(),
    group: z.enum(["day", "week", "month"], { error: "group must be day, week or month" }).default("day"),
  })
  .superRefine(({ from, to }, context) => {
    if ((from === undefined) !== (to === undefined)) {
      context.addIssue({ code: "custom", message: "Send both from and to for a custom range" });
    } else if (from && from > to) {
      // "YYYY-MM-DD" text sorts the same way as the dates, so > works.
      context.addIssue({ code: "custom", message: "The start date must be on or before the end date" });
    } else if (from && dayCount(from, to) > MAX_CUSTOM_RANGE_DAYS) {
      context.addIssue({ code: "custom", message: `A custom range can be at most ${MAX_CUSTOM_RANGE_DAYS} days` });
    }
  });
