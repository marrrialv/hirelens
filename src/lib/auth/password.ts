import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const KEY_LENGTH = 64;

/**
 * Password hashing with scrypt from the Node standard library.
 *
 * Format: `scrypt$<salt-hex>$<hash-hex>`. Verification is constant-time, and
 * comparison against a non-existent user still performs the same work so the
 * sign-in endpoint does not leak which addresses are registered.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  stored: string | null,
): Promise<boolean> {
  // Always do the work, even with no stored hash, to keep timing uniform.
  const [scheme, saltHex, hashHex] = (stored ?? "").split("$");
  const salt = saltHex ? Buffer.from(saltHex, "hex") : randomBytes(16);
  const expected = hashHex ? Buffer.from(hashHex, "hex") : randomBytes(KEY_LENGTH);

  const derived = await scryptAsync(password, salt, KEY_LENGTH);

  if (scheme !== "scrypt" || expected.length !== derived.length) return false;
  return timingSafeEqual(derived, expected);
}

export interface PasswordIssue {
  ok: boolean;
  message: string | null;
}

export function checkPasswordStrength(password: string): PasswordIssue {
  if (password.length < 10) {
    return { ok: false, message: "Use at least 10 characters." };
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return { ok: false, message: "Include at least one letter and one number." };
  }
  return { ok: true, message: null };
}
