/**
 * The Postgres connection string, from whichever variable the host set.
 *
 * `DATABASE_URL` is the one this project documents. `POSTGRES_URL` is the
 * one Supabase's Vercel integration writes (its pooled, port-6543 address),
 * so connecting the two with that integration works without anyone copying
 * a password into a form.
 *
 * `sslmode` is removed from the string. node-postgres lets a connection
 * string's `sslmode=require` override the pool's own `ssl` option and turn
 * it into full certificate verification, which Supabase's pooler fails
 * ("self-signed certificate in certificate chain"). The pool sets TLS itself
 * (see pg-backend.ts), so the parameter only ever did harm here.
 */
export function databaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim();
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    url.searchParams.delete("sslmode");
    return url.toString();
  } catch {
    return raw;
  }
}
