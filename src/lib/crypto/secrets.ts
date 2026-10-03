import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

/**
 * Encryption for third-party credentials at rest.
 *
 * ## What this is for, and what it is not for
 *
 * A Google refresh token is a long-lived key to somebody's calendar. It lives
 * in our database, so a database disclosure — a leaked backup, an over-broad
 * read replica, a support engineer with a psql prompt — must not be the same
 * thing as a disclosure of every connected account. Encrypting with a key held
 * outside the database is what separates those two failures.
 *
 * It does **not** protect against an attacker who has the application's
 * environment, because that is where the key lives. Nothing that runs inside
 * this process can. The threat this closes is the far more common one: the
 * data getting out without the runtime.
 *
 * ## Format
 *
 *   version(1) || iv(12) || tag(16) || ciphertext
 *
 * AES-256-GCM, a fresh random IV per record, and the authentication tag stored
 * alongside so a tampered record fails to decrypt rather than decrypting to
 * something else. The leading version byte exists so a future key rotation can
 * be told apart from the current format without guessing — rotation is not
 * implemented, but the door is left open at the cost of one byte.
 *
 * ## Where this sits
 *
 * Above the storage backends, not inside them. `store.ts` encrypts on the way
 * down and decrypts on the way up, so both the Postgres and JSON backends hold
 * an opaque string and neither needs its own copy of this logic. That is the
 * same reasoning `backend.ts` uses for keeping derived calculations out of the
 * backends.
 */

const ALGORITHM = "aes-256-gcm";
const VERSION = 1;
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * The key, as 32 bytes.
 *
 * Accepts hex (64 chars) or base64 (44 chars). Anything else is rejected rather
 * than hashed into shape: silently accepting a short passphrase would hand the
 * operator a key with a fraction of the entropy the algorithm assumes, and they
 * would have no way to notice.
 *
 * Generate one with:  openssl rand -hex 32
 *
 * In development an unset key falls back to a value derived from the session
 * secret, which keeps `git clone && npm run dev` working. In production an
 * unset key is a hard failure — the same shape as `session.ts`, deliberately,
 * because a silent downgrade to a known key is worse than a boot failure.
 */
function key(): Buffer {
  const configured = process.env.TOKEN_ENCRYPTION_KEY?.trim();

  if (configured) {
    if (/^[0-9a-f]{64}$/i.test(configured)) return Buffer.from(configured, "hex");
    const decoded = Buffer.from(configured, "base64");
    if (decoded.length === 32) return decoded;
    throw new Error(
      "TOKEN_ENCRYPTION_KEY must be 32 bytes — 64 hex characters or 44 base64 " +
        "characters. Generate one with: openssl rand -hex 32",
    );
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "TOKEN_ENCRYPTION_KEY must be set in production. Third-party tokens are " +
        "not written without it.",
    );
  }

  return createHash("sha256")
    .update(process.env.SESSION_SECRET ?? "hirelens-development-secret-do-not-use-in-production")
    .update("token-encryption-v1")
    .digest();
}

/** True when a real key is configured, so callers can refuse to connect early. */
export function encryptionConfigured(): boolean {
  try {
    key();
    return true;
  } catch {
    return false;
  }
}

/** Encrypt a credential. Returns base64 — storable as text in either backend. */
export function encryptSecret(plaintext: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key(), iv);
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([Buffer.from([VERSION]), iv, tag, body]).toString("base64");
}

/**
 * Decrypt a credential.
 *
 * Returns `null` rather than throwing when the record cannot be read — a key
 * rotation, a corrupted row, a record written before the key was set. The
 * caller's correct response is to mark the connection as needing re-auth and
 * ask the user to reconnect, which is recoverable; an exception here would take
 * down whatever page happened to be listing connections.
 */
export function decryptSecret(payload: string): string | null {
  try {
    const raw = Buffer.from(payload, "base64");
    if (raw.length < 1 + IV_BYTES + TAG_BYTES) return null;
    if (raw[0] !== VERSION) return null;

    const iv = raw.subarray(1, 1 + IV_BYTES);
    const tag = raw.subarray(1 + IV_BYTES, 1 + IV_BYTES + TAG_BYTES);
    const body = raw.subarray(1 + IV_BYTES + TAG_BYTES);

    const decipher = createDecipheriv(ALGORITHM, key(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------- Tokens --- */

/**
 * A bearer token for a device.
 *
 * 32 bytes from the CSPRNG. Base64url so it survives a URL, a header and a
 * JSON body without escaping.
 */
export function newOpaqueToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * The stored form of a token.
 *
 * SHA-256 with no salt and no stretching, and that is correct here rather than
 * lazy: this is a 256-bit random value, not a password. There is no dictionary
 * to attack and nothing to slow down — the only thing a work factor would buy
 * is latency on every authenticated request.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Constant-time comparison for two hex digests of equal length. */
export function digestsMatch(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * A stable fingerprint for a captured job description.
 *
 * Whitespace-collapsed and lower-cased before hashing, so the same posting
 * reached through two different boards — which wrap the same text in different
 * markup — produces one hash and therefore one lead.
 */
export function contentFingerprint(text: string): string {
  return createHash("sha256")
    .update(text.replace(/\s+/g, " ").trim().toLowerCase())
    .digest("hex");
}
