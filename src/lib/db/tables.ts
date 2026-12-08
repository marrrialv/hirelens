/**
 * Every table schema.sql creates. The health check asks the database for each
 * one, so a deploy whose code expects a table nobody has migrated shows up as
 * "schema: behind" instead of as a broken page. A test keeps this list equal
 * to schema.sql.
 */
export const SCHEMA_TABLES = [
  "users",
  "analyses",
  "applications",
  "simulations",
  "connections",
  "device_tokens",
  "job_leads",
  "jobs",
  "job_searches",
  "calendar_events",
  "rate_limits",
] as const;
