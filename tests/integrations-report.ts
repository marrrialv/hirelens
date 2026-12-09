/**
 * The integration foundation, end to end against the real store.
 *
 *   npx tsx --conditions=react-server tests/integrations-report.ts
 *
 * Exercises the things a browser test cannot reach and a unit test would fake:
 * that a token survives a round trip through encryption, that a consent code is
 * genuinely single-use, that a revoked device really stops authenticating, that
 * the same job captured twice produces one lead, and that deleting an account
 * takes the credentials with it.
 *
 * It runs against whichever backend is configured — the JSON file locally, or
 * Postgres with DATABASE_URL set — because the whole point of keeping the two
 * at parity is that this file should pass either way.
 */

import { randomBytes } from "node:crypto";

/* A key, so the encryption path under test is the production one rather than
   the development fallback. */
process.env.TOKEN_ENCRYPTION_KEY ??= randomBytes(32).toString("hex");
/* Keep the test off the demo dataset. */
process.env.HIRELENS_DEMO ??= "0";

import {
  captureLead,
  claimJobs,
  completeJob,
  countWaitingLeads,
  deleteAccount,
  enqueueJob,
  exchangeDeviceCode,
  findConnection,
  insertUser,
  issueDeviceConsent,
  listConnections,
  listDevices,
  listLeads,
  releaseJob,
  revokeDevice,
  saveConnection,
  connectionSecrets,
  updateLead,
  userForDeviceToken,
} from "../src/lib/db/store";
import { decryptSecret, encryptSecret, encryptionConfigured, hashToken } from "../src/lib/crypto/secrets";
import { googleConfig } from "../src/lib/google/oauth";
import { redirectAllowed, deviceLabel } from "../src/lib/integrations/extension";
import type { User } from "../src/lib/types";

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

  /* --------------------------------------------------------- encryption --- */

  console.log("ENCRYPTION\n" + "=".repeat(70));

  const secret = "ya29." + randomBytes(48).toString("base64url");
  const sealed = encryptSecret(secret);

  check("a credential round-trips", decryptSecret(sealed) === secret);
  check(
    "the ciphertext does not contain the plaintext",
    !sealed.includes(secret.slice(0, 24)),
  );
  check(
    "encrypting twice gives different ciphertext",
    encryptSecret(secret) !== encryptSecret(secret),
    "a fixed IV would let equal tokens be spotted across rows",
  );

  const tampered = Buffer.from(sealed, "base64");
  tampered[tampered.length - 1] ^= 0xff;
  check(
    "a tampered record fails to decrypt rather than decrypting wrongly",
    decryptSecret(tampered.toString("base64")) === null,
  );
  check("garbage decrypts to null rather than throwing", decryptSecret("not-base64!") === null);

  /* ------------------------------------------------------------ fixture --- */

  const userId = `usr_test_${randomBytes(6).toString("hex")}`;
  const user: User = {
    id: userId,
    email: `${userId}@example.test`,
    name: "Integration Test",
    passwordHash: null,
    provider: "password",
    createdAt: new Date().toISOString(),
    onboarded: true,
    plan: "free",
    profile: null,
    cv: null,
    linkedin: null,
  };
  await insertUser(user);

  /* ------------------------------------------------------------ devices --- */

  console.log("\nDEVICE TOKENS\n" + "=".repeat(70));

  const consent = await issueDeviceConsent(userId, "Chrome on macOS");
  check("consent returns a code", consent.exchangeCode.length > 20);
  check(
    "an unexchanged consent is not yet a credential",
    (await userForDeviceToken(consent.exchangeCode)) === null,
    "the consent code must not work as a bearer token",
  );

  const exchanged = await exchangeDeviceCode(consent.exchangeCode);
  check("the code exchanges for a token", Boolean(exchanged?.token));

  const token = exchanged!.token;
  const authed = await userForDeviceToken(token);
  check("the token authenticates its owner", authed?.user.id === userId);

  check(
    "the code cannot be exchanged twice",
    (await exchangeDeviceCode(consent.exchangeCode)) === null,
    "a replayed consent would mint a second live token",
  );
  check(
    "an unknown code is refused",
    (await exchangeDeviceCode(randomBytes(32).toString("base64url"))) === null,
  );

  const devicesBefore = await listDevices(userId);
  check("the device is listed", devicesBefore.length === 1);
  check(
    "the listed device carries no digest",
    !Object.prototype.hasOwnProperty.call(devicesBefore[0], "tokenHash"),
    "a page must never receive the token hash",
  );
  check("last-used is recorded", devicesBefore[0].lastUsedAt !== null);

  await revokeDevice(userId, exchanged!.device.id);
  check(
    "a revoked token stops authenticating immediately",
    (await userForDeviceToken(token)) === null,
  );
  const devicesAfter = await listDevices(userId);
  check("the revoked device is kept as a record", devicesAfter.length === 1);
  check("it is marked revoked", devicesAfter[0].revokedAt !== null);
  check(
    "revoking twice is refused",
    (await revokeDevice(userId, exchanged!.device.id)) === false,
  );

  /* -------------------------------------------------------- redirect uri --- */

  console.log("\nREDIRECT VALIDATION\n" + "=".repeat(70));

  const fakeId = "a".repeat(32);
  process.env.EXTENSION_IDS = fakeId;

  check(
    "the extension's own redirect is allowed",
    redirectAllowed(`https://${fakeId}.chromiumapp.org/`),
  );
  check(
    "another extension's redirect is refused",
    !redirectAllowed(`https://${"b".repeat(32)}.chromiumapp.org/`),
  );
  check("an arbitrary https origin is refused", !redirectAllowed("https://evil.example/"));
  check(
    "a lookalike host is refused",
    !redirectAllowed(`https://${fakeId}.chromiumapp.org.evil.example/`),
  );
  check("http is refused", !redirectAllowed(`http://${fakeId}.chromiumapp.org/`));
  check("nonsense is refused", !redirectAllowed("not a url"));
  check("a device label is derived", deviceLabel("Mozilla/5.0 (Macintosh) Chrome/120") === "Chrome on macOS");

  /* -------------------------------------------------------------- leads --- */

  console.log("\nJOB LEADS\n" + "=".repeat(70));

  const description =
    "Senior Backend Engineer at Acme. ".repeat(4) +
    "Requirements: 5+ years of Python, production Kubernetes, distributed systems.";

  const first = await captureLead({
    userId,
    origin: "extension",
    source: "boards.example.com",
    externalId: "https://boards.example.com/jobs/1",
    url: "https://boards.example.com/jobs/1",
    company: "Acme",
    role: "Senior Backend Engineer",
    location: "Berlin",
    postedAt: null,
    text: description,
  });
  check("a capture creates a lead", !first.duplicate && first.lead.status === "new");

  const again = await captureLead({
    userId,
    origin: "extension",
    source: "boards.example.com",
    externalId: "https://boards.example.com/jobs/1",
    url: "https://boards.example.com/jobs/1",
    company: "Acme",
    role: "Senior Backend Engineer",
    location: "Berlin",
    postedAt: null,
    text: description,
  });
  check(
    "the same URL captured twice is one lead",
    again.duplicate && again.lead.id === first.lead.id,
  );

  const elsewhere = await captureLead({
    userId,
    origin: "extension",
    source: "other-board.example.org",
    externalId: "https://other-board.example.org/p/99",
    url: "https://other-board.example.org/p/99",
    company: "Acme",
    role: "Senior Backend Engineer",
    location: "Berlin",
    postedAt: null,
    /* Same posting, different whitespace — as a second board would serve it. */
    text: `\n\n  ${description.replace(/ /g, "  ")}  \n`,
  });
  check(
    "the same posting on a second board is still one lead",
    elsewhere.duplicate && elsewhere.lead.id === first.lead.id,
    "the fingerprint is taken over normalised text, not the URL",
  );

  check("one job is waiting", (await countWaitingLeads(userId)) === 1);

  await updateLead(first.lead.id, userId, { status: "dismissed" });
  check("a dismissed lead leaves the inbox", (await countWaitingLeads(userId)) === 0);
  check(
    "it is still listed under dismissed",
    (await listLeads(userId, ["dismissed"])).length === 1,
  );

  const revived = await captureLead({
    userId,
    origin: "extension",
    source: "boards.example.com",
    externalId: "https://boards.example.com/jobs/1",
    url: "https://boards.example.com/jobs/1",
    company: "Acme",
    role: "Senior Backend Engineer",
    location: "Berlin",
    postedAt: null,
    text: description,
  });
  check(
    "capturing a dismissed job again brings it back",
    revived.duplicate && revived.lead.status === "new",
  );

  const otherUser = `usr_test_${randomBytes(6).toString("hex")}`;
  await insertUser({ ...user, id: otherUser, email: `${otherUser}@example.test` });
  check(
    "leads are scoped to their owner",
    (await listLeads(otherUser, ["new", "dismissed"])).length === 0,
  );

  /* ---------------------------------------------------------- connections --- */

  console.log("\nCONNECTIONS\n" + "=".repeat(70));

  await saveConnection({
    userId,
    provider: "google",
    providerAccountId: "sub-123",
    scopes: ["https://www.googleapis.com/auth/calendar.events.readonly"],
    accessToken: "access-abc",
    refreshToken: "refresh-xyz",
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  });

  const listed = await listConnections(userId);
  check("the connection is listed", listed.length === 1);
  check(
    "a listed connection carries no ciphertext",
    !Object.prototype.hasOwnProperty.call(listed[0], "accessTokenEnc"),
    "a page must never receive an encrypted credential either",
  );

  const secrets = await connectionSecrets(userId, "google");
  check("the access token comes back", secrets?.secrets.accessToken === "access-abc");
  check("the refresh token comes back", secrets?.secrets.refreshToken === "refresh-xyz");

  /* Re-consent without a refresh token — what Google actually sends. */
  await saveConnection({
    userId,
    provider: "google",
    providerAccountId: "sub-123",
    scopes: ["https://www.googleapis.com/auth/calendar.events.readonly"],
    accessToken: "access-second",
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  });
  const after = await connectionSecrets(userId, "google");
  check(
    "re-consenting keeps the stored refresh token",
    after?.secrets.refreshToken === "refresh-xyz",
    "Google omits it on re-consent; losing it would silently break every later sync",
  );
  check("the access token was replaced", after?.secrets.accessToken === "access-second");
  check(
    "re-consenting does not create a second row",
    (await listConnections(userId)).length === 1,
  );

  /* ---------------------------------------------------------------- queue --- */

  console.log("\nQUEUE\n" + "=".repeat(70));

  await enqueueJob("test.kind", userId, { n: 1 });
  const claimed = await claimJobs(5, 60_000);
  check("a job can be claimed", claimed.some((job) => job.kind === "test.kind"));

  const mine = claimed.find((job) => job.kind === "test.kind")!;
  check("claiming counts an attempt", mine.attempts === 1);

  const secondClaim = await claimJobs(5, 60_000);
  check(
    "a claimed job is not handed out twice",
    !secondClaim.some((job) => job.id === mine.id),
  );

  await releaseJob(mine.id, new Date(Date.now() - 1000), "transient failure");
  const reclaimed = await claimJobs(5, 60_000);
  check(
    "a released job comes back for another attempt",
    reclaimed.some((job) => job.id === mine.id && job.attempts === 2),
  );

  await completeJob(mine.id, "done", null);
  const afterDone = await claimJobs(5, 60_000);
  check("a finished job is not reclaimed", !afterDone.some((job) => job.id === mine.id));

  /* --------------------------------------------------------------- delete --- */

  console.log("\nACCOUNT DELETION\n" + "=".repeat(70));

  await deleteAccount(userId);

  check("connections are gone", (await findConnection(userId, "google")) === null);
  check("devices are gone", (await listDevices(userId)).length === 0);
  check("leads are gone", (await listLeads(userId, ["new", "dismissed", "analysed"])).length === 0);
  check(
    "the revoked token still does not authenticate",
    (await userForDeviceToken(token)) === null,
  );

  await deleteAccount(otherUser);

  /* ------------------------------------------------- calendar config --- */

  console.log("\nCALENDAR IS ONLY OFFERED WITH A USABLE KEY\n" + "=".repeat(70));
  {
    const env = process.env as Record<string, string | undefined>;
    const saved = {
      NODE_ENV: env.NODE_ENV,
      key: env.TOKEN_ENCRYPTION_KEY,
      id: env.GOOGLE_CLIENT_ID,
      secret: env.GOOGLE_CLIENT_SECRET,
      site: env.NEXT_PUBLIC_SITE_URL,
    };
    env.NEXT_PUBLIC_SITE_URL = "https://hirelens.example";
    env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
    env.GOOGLE_CLIENT_SECRET = "test-client-secret";
    env.NODE_ENV = "production";

    delete env.TOKEN_ENCRYPTION_KEY;
    check("production, no key: calendar not offered", googleConfig() === null);
    check("production, no key: no token can be written", !encryptionConfigured());

    env.TOKEN_ENCRYPTION_KEY = "a-short-passphrase";
    check("production, a passphrase instead of a key: calendar not offered", googleConfig() === null);

    env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("hex");
    check("production, a 32-byte hex key: calendar offered", googleConfig() !== null);
    env.TOKEN_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    check("production, a 32-byte base64 key: calendar offered", googleConfig() !== null);

    delete env.GOOGLE_CLIENT_SECRET;
    check("production, a key but no Google secret: calendar not offered", googleConfig() === null);

    for (const [name, value] of [
      ["NODE_ENV", saved.NODE_ENV],
      ["TOKEN_ENCRYPTION_KEY", saved.key],
      ["GOOGLE_CLIENT_ID", saved.id],
      ["GOOGLE_CLIENT_SECRET", saved.secret],
      ["NEXT_PUBLIC_SITE_URL", saved.site],
    ] as const) {
      if (value === undefined) delete env[name];
      else env[name] = value;
    }
  }

  /* -------------------------------------------------------------- summary --- */

  console.log("\n" + "=".repeat(70));
  console.log(`${pass} passed, ${fail} failed`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log("All integration checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
