// Fills a LOCAL or demo database with a demo account, links and 30 days of
// clicks, so the dashboard and charts have something to show.
// Run with:  npm run seed      (uses .env.local)
//
// Never run it against the production database: it refuses unless the URI
// points at localhost / 127.0.0.1 or SEED_ALLOW_REMOTE=yes is set.
// Running it again first deletes the old demo data.

import { createHash, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { getEnv } from "../lib/env.js";
import { ClickModel } from "../models/Click.js";
import { DailyStatModel } from "../models/DailyStat.js";
import { LinkModel } from "../models/Link.js";
import { UserModel } from "../models/User.js";
import { statsFromClicks } from "./statsFromClicks.js";

const DEMO_EMAIL = "demo@comets.local";
const DEMO_PASSWORD = "demo-password-123"; // local demo only
const DAYS = 30;
const DAY_MS = 86_400_000;

const LINKS = [
  { code: "geeta-fest", title: "Geeta fest registrations", longUrl: "https://example.com/fest-2026/register", weight: 9 },
  { code: "placement-drive", title: "Placement drive form", longUrl: "https://example.com/placements/form", weight: 6 },
  { code: "hackathon", title: "Hackathon rules", longUrl: "https://example.com/hackathon/rules", weight: 4 },
  { code: "menu-qr", title: "Canteen menu (QR)", longUrl: "https://example.com/canteen/menu", weight: 3, qr: true },
  { code: "notes-dsa", title: "DSA notes", longUrl: "https://example.com/notes/dsa", weight: 2 },
];
const COUNTRIES = [["IN", 70], ["US", 10], ["GB", 5], ["AE", 5], ["DE", 4], ["SG", 3], ["CA", 3]];
const DEVICES = [["mobile", 68], ["desktop", 27], ["tablet", 5]];
const BROWSERS = [["Chrome", 62], ["Safari", 18], ["Edge", 8], ["Firefox", 6], ["Samsung Internet", 6]];
const OSES = [["Android", 55], ["Windows", 22], ["iOS", 15], ["macOS", 6], ["Linux", 2]];
const REFERRERS = [["", 35], ["instagram.com", 22], ["whatsapp.com", 18], ["linkedin.com", 10], ["google.com", 8], ["t.co", 7]];

// Picks a value from [[value, weight], ...].
function pick(weighted) {
  const total = weighted.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [value, w] of weighted) if ((roll -= w) < 0) return value;
  return weighted[0][0];
}

async function main() {
  const { MONGODB_URI } = getEnv();
  if (!/\/\/(localhost|127\.0\.0\.1)[:/]/.test(MONGODB_URI) && process.env.SEED_ALLOW_REMOTE !== "yes") {
    throw new Error("Refusing to seed a non-local database. Set SEED_ALLOW_REMOTE=yes if you really mean it.");
  }
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  // Start clean.
  const old = await UserModel.findOne({ email: DEMO_EMAIL });
  if (old) {
    const linkIds = (await LinkModel.find({ userId: old._id }, { _id: 1 })).map((l) => l._id);
    await ClickModel.deleteMany({ linkId: { $in: linkIds } });
    await DailyStatModel.deleteMany({ linkId: { $in: linkIds } });
    await LinkModel.deleteMany({ userId: old._id });
    await old.deleteOne();
  }
  // Codes are unique across all users: free them if someone else took them.
  await LinkModel.deleteMany({ code: { $in: LINKS.map((l) => l.code) } });

  const user = await UserModel.create({
    email: DEMO_EMAIL,
    name: "Demo Comet",
    passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
    plan: "pro",
    dailyLinkLimit: 500,
  });

  const now = Date.now();
  const clicks = [];
  for (const spec of LINKS) {
    const link = await LinkModel.create({
      userId: user._id,
      code: spec.code,
      longUrl: spec.longUrl,
      title: spec.title,
      isCustomAlias: true,
      createdVia: "dashboard",
      safetyStatus: "safe",
    });

    // A pool of visitors per link, so unique < total like real traffic.
    const visitors = Array.from({ length: spec.weight * 25 }, () =>
      createHash("sha256").update(randomUUID()).digest("hex"),
    );
    for (let d = DAYS - 1; d >= 0; d--) {
      // Rising trend with a weekend bump and some noise.
      const weekend = [0, 6].includes(new Date(now - d * DAY_MS).getUTCDay()) ? 1.4 : 1;
      const count = Math.round(spec.weight * (2 + (DAYS - d) / 6) * weekend * (0.6 + Math.random() * 0.8));
      for (let i = 0; i < count; i++) {
        const clickedAt = new Date(now - d * DAY_MS - Math.floor(Math.random() * (d === 0 ? DAY_MS * 0.3 : DAY_MS)));
        clicks.push({
          linkId: link._id,
          userId: user._id,
          clickedAt,
          visitorHash: visitors[Math.floor(Math.random() * visitors.length)],
          country: pick(COUNTRIES),
          device: pick(DEVICES),
          browser: pick(BROWSERS),
          os: pick(OSES),
          referrer: spec.qr ? "" : pick(REFERRERS),
          source: spec.qr || Math.random() < 0.08 ? "qr" : "link",
          isBot: Math.random() < 0.03,
          isRefresh: Math.random() < 0.05,
          eventId: randomUUID(),
        });
      }
    }
  }

  await ClickModel.insertMany(clicks, { ordered: false });
  const stats = statsFromClicks(clicks);
  await DailyStatModel.insertMany(stats);

  // totalClicks per link and per user, as the click flush would have kept them.
  const perLink = new Map();
  for (const s of stats) perLink.set(String(s.linkId), (perLink.get(String(s.linkId)) ?? 0) + s.clicks);
  for (const [id, total] of perLink) await LinkModel.updateOne({ _id: id }, { totalClicks: total });
  const totalClicks = [...perLink.values()].reduce((a, b) => a + b, 0);
  await UserModel.updateOne(
    { _id: user._id },
    { "stats.totalLinks": LINKS.length, "stats.totalClicks": totalClicks },
  );

  console.log(`Seeded ${LINKS.length} links, ${clicks.length} clicks, ${stats.length} daily stats.`);
  console.log(`Log in as ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
