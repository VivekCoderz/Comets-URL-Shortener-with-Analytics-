import { z } from "zod";

// Shape of a Google Analytics 4 measurement id, e.g. "G-AB12CD34EF".
export const GA_ID_PATTERN = /^G-[A-Z0-9]{4,}$/;

// Every environment variable the server needs, in one place.
// Add new variables here (and in .env.example) when a feature needs them.
const envSchema = z.object({
  MONGODB_URI: z.string({ error: "is missing" }).min(1, "is empty"),
  UPSTASH_REDIS_REST_URL: z.url({ error: "is missing or is not a valid URL" }),
  UPSTASH_REDIS_REST_TOKEN: z.string({ error: "is missing" }).min(1, "is empty"),
  NEXT_PUBLIC_BASE_URL: z.url().default("http://localhost:3000"),
  // Signs the login cookie (JWT). Must be long so nobody can guess it.
  JWT_SECRET: z.string({ error: "is missing" }).min(32, "must be at least 32 characters"),
  // Shared secret the scheduler sends to POST /api/cron/flush-clicks (CMT-23).
  // Optional so the rest of the app still runs without it; the flush route
  // refuses every call until it is set.
  CRON_SECRET: z.string().min(16, "must be at least 16 characters").optional(),
  // Salt for the visitor hash, SHA-256(IP + user-agent + salt + IST date) (CMT-24).
  // Secret, so nobody can rebuild a visitor's IP from the hash.
  VISITOR_HASH_SALT: z.string({ error: "is missing" }).min(32, "must be at least 32 characters"),
  // Public contact address shown in the footer and on the privacy, terms and
  // abuse pages. Optional: without it they show TEAM_EMAIL from lib/site.js.
  NEXT_PUBLIC_CONTACT_EMAIL: z.preprocess((v) => v || undefined, z.email("must be an email address").optional()),
  // Google Search Console "HTML tag" verification code (only the content="…" value).
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: z.preprocess((v) => v || undefined, z.string().optional()),
  // "Continue with Google" (lib/googleAuth.js). Both optional: the button is
  // hidden and the route refuses until both are set. The client id is public
  // (it is in Google's sign-in URL); the secret must never reach the browser.
  NEXT_PUBLIC_GOOGLE_CLIENT_ID: z.preprocess((v) => v || undefined, z.string().optional()),
  GOOGLE_CLIENT_SECRET: z.preprocess((v) => v || undefined, z.string().optional()),
  // Google Analytics 4 measurement id (public: it is in the page anyway).
  // Optional: without it no cookie banner shows and no Google script loads.
  NEXT_PUBLIC_GA_ID: z.preprocess(
    (v) => v || undefined,
    z.string().regex(GA_ID_PATTERN, 'must look like "G-XXXXXXXXXX"').optional(),
  ),
  // Custom domains (lib/vercelDomains.js). All three optional: without them
  // the Domains page says the feature is off and the API answers 503.
  // The token is a Vercel access token scoped to the team that owns the
  // project; it must never reach the browser.
  VERCEL_API_TOKEN: z.preprocess((v) => v || undefined, z.string().optional()),
  VERCEL_PROJECT_ID: z.preprocess((v) => v || undefined, z.string().optional()),
  VERCEL_TEAM_ID: z.preprocess((v) => v || undefined, z.string().optional()),
  // Who may open the admin page (/dashboard/admin, lib/admin.js): emails,
  // separated by commas. Optional: without it nobody is an admin.
  ADMIN_EMAILS: z.preprocess((v) => v || undefined, z.string().optional()),
  // The Gmail account our emails are sent from (lib/mailer.js). Both optional:
  // without them the site sends no email. Not checked any further here, so a
  // typing mistake can only stop the emails, never the whole site.
  GMAIL_USER: z.preprocess((v) => v || undefined, z.string().optional()),
  GMAIL_APP_PASSWORD: z.preprocess((v) => v || undefined, z.string().optional()),
  // Optional transactional email provider (lib/mailer.js). Preferred over
  // Gmail when both are set, removing Gmail's 240/day cap.
  RESEND_API_KEY: z.preprocess((v) => v || undefined, z.string().optional()),
  RESEND_FROM_EMAIL: z.preprocess((v) => v || undefined, z.string().optional()),
  // Optional Razorpay subscription billing (lib/razorpay.js). Feature stays
  // safely off (503 NOT_CONFIGURED) until these are configured.
  RAZORPAY_KEY_ID: z.preprocess((v) => v || undefined, z.string().optional()),
  RAZORPAY_KEY_SECRET: z.preprocess((v) => v || undefined, z.string().optional()),
  RAZORPAY_WEBHOOK_SECRET: z.preprocess((v) => v || undefined, z.string().optional()),
  RAZORPAY_PLAN_PRO_MONTHLY: z.preprocess((v) => v || undefined, z.string().optional()),
  RAZORPAY_PLAN_PRO_ANNUAL: z.preprocess((v) => v || undefined, z.string().optional()),
  RAZORPAY_PLAN_BUSINESS_MONTHLY: z.preprocess((v) => v || undefined, z.string().optional()),
  RAZORPAY_PLAN_BUSINESS_ANNUAL: z.preprocess((v) => v || undefined, z.string().optional()),
});
const publicEnvSchema = envSchema.pick({
  NEXT_PUBLIC_BASE_URL: true,
  NEXT_PUBLIC_CONTACT_EMAIL: true,
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: true,
  NEXT_PUBLIC_GA_ID: true,
});

// Reads and checks environment variables only when requested, so builds work without secrets.
// Public-only access lets shared validators run without requiring server credentials.
// We intentionally re-read `process.env` on each call so tests and runtime config changes
// cannot get stuck behind stale cached values.
export function getEnv({ publicOnly = false } = {}) {
  if (publicOnly) {
    const result = publicEnvSchema.safeParse({
      NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
      // Empty strings (an unset Vercel variable) count as "not set".
      NEXT_PUBLIC_CONTACT_EMAIL: process.env.NEXT_PUBLIC_CONTACT_EMAIL || undefined,
      NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
      // Written out in full so Next.js copies the value into browser code.
      NEXT_PUBLIC_GA_ID: process.env.NEXT_PUBLIC_GA_ID || undefined,
    });
    if (!result.success) {
      const problems = result.error.issues
        .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
        .join("\n");
      throw new Error(`Invalid public environment variables:\n${problems}`);
    }

    return result.data;
  }

  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid environment variables. Check your .env.local file:\n${problems}`,
    );
  }

  return result.data;
}
