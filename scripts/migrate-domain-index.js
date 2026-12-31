// One-time migration: replace global unique index `code_1` with `{ domain: 1, code: 1 }`.
//
// Dry run (default — reads only, changes nothing):
//   node --env-file=.env.local scripts/migrate-domain-index.js
//
// Apply changes:
//   node --env-file=.env.local scripts/migrate-domain-index.js --apply

import { connectDB } from "../lib/db.js";
import { LinkModel } from "../models/Link.js";

const apply = process.argv.includes("--apply");

async function main() {
  await connectDB();
  const collection = LinkModel.collection;
  const indexes = await collection.indexes();

  console.log("Current indexes on links:", indexes.map((i) => ({ name: i.name, key: i.key, unique: Boolean(i.unique) })));

  const legacy = indexes.find((i) => i.name === "code_1" && i.unique);
  const compound = indexes.find((i) => i.key?.domain === 1 && i.key?.code === 1 && i.unique);

  if (!apply) {
    console.log("\nDRY RUN (pass --apply to modify indexes):");
    if (legacy) console.log("  - Would drop legacy unique index `code_1`");
    else console.log("  - Legacy unique index `code_1` not found (nothing to drop)");
    if (compound) console.log("  - Compound unique index `{ domain: 1, code: 1 }` already exists");
    else console.log("  - Would create unique index `{ domain: 1, code: 1 }`");
    process.exit(0);
  }

  if (legacy) {
    await collection.dropIndex("code_1");
    console.log("Dropped legacy unique index `code_1`.");
  }
  if (!compound) {
    await collection.createIndex({ domain: 1, code: 1 }, { unique: true });
    console.log("Created unique index `{ domain: 1, code: 1 }`.");
  }

  console.log("Migration complete.");
  process.exit(0);
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
