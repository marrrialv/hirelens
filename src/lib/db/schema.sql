-- HireLens schema.
--
-- Run once against a fresh database:
--   psql "$DATABASE_URL" -f src/lib/db/schema.sql
-- or paste it into the Supabase SQL editor. It is idempotent, so re-running it
-- is safe.
--
-- ## Why records are jsonb rather than thirty tables
--
-- An AnalysisResult is a deep, evolving document — seven dimensions, a
-- requirement row per listing line with its quoted evidence, interview
-- questions, company claims with their basis. Normalising it would mean a dozen
-- join tables and a migration every time the engine learns something, and
-- nothing in the product ever queries *into* an analysis: it is written whole
-- and read whole.
--
-- So each row keeps its full record in `data`, and promotes to real columns
-- only the fields something actually filters, sorts or joins on. Those columns
-- are the query surface; `data` is the payload.
--
-- The cost of this choice is that a promoted column can drift from the copy
-- inside `data`. Every write goes through one code path that sets both from the
-- same object, which is what keeps them honest.

create table if not exists users (
  id             text primary key,
  -- Lower-cased on write. Sign-in looks addresses up case-insensitively, and a
  -- unique index on the raw string would happily allow Ada@x.com and ada@x.com
  -- to be two accounts.
  email          text        not null unique,
  name           text        not null,
  password_hash  text,
  provider       text        not null default 'password',
  created_at     timestamptz not null,
  onboarded      boolean     not null default false,
  plan           text        not null default 'free',
  profile        jsonb,
  -- { fileName, uploadedAt, text, parsed } — the raw text is kept so a parser
  -- improvement can be re-applied to people who uploaded before it landed.
  cv             jsonb
);

create table if not exists analyses (
  id             text primary key,
  user_id        text        not null references users(id) on delete cascade,
  created_at     timestamptz not null,
  -- Per-record, so a schema bump can be applied lazily to the analyses someone
  -- actually opens rather than to every analysis in the database at boot.
  schema_version integer     not null default 1,
  data           jsonb       not null
);

create index if not exists analyses_user_created_idx
  on analyses (user_id, created_at desc);

create table if not exists applications (
  id             text primary key,
  user_id        text        not null references users(id) on delete cascade,
  -- Nulled rather than cascaded: losing an analysis should not silently delete
  -- the stage, notes and timeline the user maintained by hand.
  analysis_id    text        references analyses(id) on delete set null,
  stage          text        not null default 'saved',
  updated_at     timestamptz not null,
  data           jsonb       not null
);

create index if not exists applications_user_updated_idx
  on applications (user_id, updated_at desc);

create table if not exists simulations (
  id             text primary key,
  user_id        text        not null references users(id) on delete cascade,
  analysis_id    text,
  started_at     timestamptz not null,
  data           jsonb       not null
);

create index if not exists simulations_user_started_idx
  on simulations (user_id, started_at desc);
