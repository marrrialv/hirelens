/**
 * Mint a real reset link for a local account, for manual/e2e verification.
 *
 *   npx tsx --conditions=react-server tests/make-reset-link.ts <email>
 *
 * Uses the product's own token code, so what it prints is exactly what the
 * email would contain. Development only: it reads the local JSON store.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { createResetToken } from "../src/lib/auth/reset";
import type { User } from "../src/lib/types";

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!email) {
  console.error("Usage: tsx tests/make-reset-link.ts <email>");
  process.exit(1);
}

const file = path.join(process.cwd(), ".data", "hirelens.json");
const db = JSON.parse(readFileSync(file, "utf8")) as { users: User[] };
const user = db.users.find((u) => u.email.toLowerCase() === email);

if (!user) {
  console.error(`No local account for ${email}.`);
  process.exit(1);
}

const token = createResetToken(user);
console.log(token);
