/**
 * Authentication and abuse controls.
 *
 *   npx tsx tests/auth-report.ts
 *
 * Exercises the pieces that can be tested without a browser: the rate limiter's
 * arithmetic and isolation, and the reset token's expiry, single-use and
 * tamper-resistance. The end-to-end flows are driven through the running app
 * separately.
 */

import { createHmac } from "node:crypto";
import { consume, peek, reset, LIMITS, retryMessage } from "../src/lib/auth/rate-limit";
import { createResetToken, verifyResetToken, userIdFromToken } from "../src/lib/auth/reset";
import { issueSessionToken, readSessionToken, sessionMatches } from "../src/lib/auth/session-token";
import { hashPassword } from "../src/lib/auth/password";
import type { User } from "../src/lib/types";

// tsx emits CommonJS here, which has no top-level await, so the async half runs
// inside main().
async function main() {

let pass = 0;
let fail = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail = "") {
  if (condition) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

/* ------------------------------------------------------ rate limiting --- */

console.log("RATE LIMITING\n" + "=".repeat(70));

const KEY = "test-subject";
await reset("signIn", KEY);

const limit = LIMITS.signIn.max;
let lastOk = true;
for (let i = 0; i < limit; i++) lastOk = (await consume("signIn", KEY)).ok;
check(`the first ${limit} sign-in attempts are allowed`, lastOk);

const overflow = await consume("signIn", KEY);
check("attempt beyond the limit is refused", !overflow.ok);
check("refusal carries a retry-after", overflow.retryAfter > 0, `got ${overflow.retryAfter}`);
check(
  "the refusal message is human",
  /try again in \d+ (seconds|minutes?)\./i.test(retryMessage(overflow.retryAfter)),
  retryMessage(overflow.retryAfter),
);

// Buckets must not bleed into one another.
await reset("signIn", "other-subject");
check("a different identifier is unaffected", (await consume("signIn", "other-subject")).ok);
check("a different bucket is unaffected", (await consume("analyze", KEY)).ok);
check("the exhausted bucket is still exhausted", !(await peek("signIn", KEY)).ok);

await reset("signIn", KEY);
check("reset clears the bucket", (await peek("signIn", KEY)).ok);

// The expensive endpoints must actually be capped.
await reset("analyze", KEY);
let analyzeOk = true;
for (let i = 0; i < LIMITS.analyze.max; i++) analyzeOk = (await consume("analyze", KEY)).ok;
check(`analysis allows ${LIMITS.analyze.max} per window`, analyzeOk);
check("analysis is refused beyond the cap", !(await consume("analyze", KEY)).ok);
await reset("analyze", KEY);

/* --------------------------------------------------------- reset token --- */

/* ------------------------------------------------------------ sessions --- */

console.log("\nSESSIONS\n" + "=".repeat(70));
{
  const secret = "session-test-secret-0123456789abcdef0123";
  const account = { id: "usr_session_subject", passwordHash: "scrypt$old" };
  const token = issueSessionToken(account, secret);
  const claims = readSessionToken(token, secret);
  check("a fresh session reads back as its user", claims?.userId === account.id);
  check("…and matches the account as it is", Boolean(claims && sessionMatches(claims, account, secret)));
  check(
    "a password change ends every session issued before it",
    Boolean(claims) && !sessionMatches(claims!, { passwordHash: "scrypt$new" }, secret),
  );
  const [encoded, signature] = token.split(".");
  const forged = `${Buffer.from(Buffer.from(encoded, "base64url").toString().replace(account.id, "usr_someone_else")).toString("base64url")}.${signature}`;
  check("a session edited to another user is refused", readSessionToken(forged, secret) === null);
  check("a session signed with another secret is refused", readSessionToken(token, "another-secret-0123456789abcdef01234") === null);
  check("an expired session is refused", readSessionToken(issueSessionToken(account, secret, Date.now() - 2000, 1), secret) === null);
  const legacyPayload = `${account.id}.${Date.now() + 60_000}`;
  const legacy = `${Buffer.from(legacyPayload).toString("base64url")}.${createHmac("sha256", secret).update(legacyPayload).digest("base64url")}`;
  check("a session from before the password stamp is refused", readSessionToken(legacy, secret) === null);
}

console.log("\nPASSWORD RESET TOKENS\n" + "=".repeat(70));

const baseUser: User = {
  id: "usr_test_subject",
  email: "subject@example.test",
  name: "Test Subject",
  passwordHash: await hashPassword("original-password-1"),
  provider: "password",
  createdAt: new Date().toISOString(),
  onboarded: true,
  plan: "free",
  profile: null,
  cv: null,
  linkedin: null,
};

const token = createResetToken(baseUser);

check("a fresh token verifies", verifyResetToken(token, baseUser) === "valid");
check("the token carries the user id", userIdFromToken(token) === baseUser.id);
check(
  "the token does not leak the password hash",
  !token.includes(baseUser.passwordHash!.slice(0, 16)),
);

/* Single use: changing the password must invalidate every outstanding token. */
const afterReset: User = { ...baseUser, passwordHash: await hashPassword("a-new-password-2") };
check(
  "the token stops verifying once the password changes (single use)",
  verifyResetToken(token, afterReset) === "invalid",
);

/* Tampering. */
const tampered = `${token.slice(0, -3)}aaa`;
check("a tampered signature is rejected", verifyResetToken(tampered, baseUser) !== "valid");

const otherUser: User = { ...baseUser, id: "usr_someone_else" };
check("a token is not valid for another account", verifyResetToken(token, otherUser) !== "valid");

check("garbage is rejected", verifyResetToken("not-a-token", baseUser) === "invalid");
check("an empty token is rejected", verifyResetToken("", baseUser) === "invalid");

/* Expiry: forge a payload that is already past its deadline. */
const expiredPayload = `${baseUser.id}.${Date.now() - 1000}`;
const key = `${process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32 ? process.env.SESSION_SECRET : "hirelens-development-secret-do-not-use-in-production"}:${baseUser.id}:${baseUser.passwordHash}`;
const expiredToken = `${Buffer.from(expiredPayload).toString("base64url")}.${createHmac("sha256", key).update(expiredPayload).digest("base64url")}`;
check(
  "an expired token is reported as expired, not invalid",
  verifyResetToken(expiredToken, baseUser) === "expired",
  verifyResetToken(expiredToken, baseUser),
);

/* ------------------------------------------------------------- summary --- */

console.log("\n" + "=".repeat(70));
console.log(`${pass} passed, ${fail} failed`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
console.log("All authentication checks passed.");

}

main();
