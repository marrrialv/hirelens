import "server-only";
import { parse } from "csv-parse/sync";
import { unzipSync, strFromU8 } from "fflate";
import type {
  LinkedInEducation,
  LinkedInPosition,
  LinkedInProfile,
} from "@/lib/types";

/**
 * Reading a member's own LinkedIn data export.
 *
 * ## Why an archive and not the API
 *
 * LinkedIn's API cannot do this. Positions, skills and education sit behind
 * approved developer status and a paid tier — and even with that access, the
 * terms cap storage of most member profile data at 24 hours. HireLens needs a
 * profile that persists so it can strengthen every later analysis, so there is
 * no amount of budget or paperwork that makes the API route compliant.
 *
 * The export is different in kind. LinkedIn hands the member a ZIP of their own
 * data, and the member hands it to us. It is also richer than the API would be.
 *
 * ## Only four files are ever opened
 *
 * The archive contains a great deal that is none of this product's business:
 * `Connections.csv` is every professional relationship the person has,
 * `messages.csv` is their private correspondence, and there are files for
 * ad targeting, saved searches and login history.
 *
 * So this reads from an allowlist rather than skipping a denylist. A file that
 * is not one of the four named below is never decompressed, never parsed and
 * never seen — and the ones that were passed over are reported back so the
 * claim can be checked rather than believed.
 */

/** The only files this will open. Everything else is ignored by construction. */
const WANTED = {
  profile: "profile.csv",
  positions: "positions.csv",
  skills: "skills.csv",
  education: "education.csv",
} as const;

/** Archives run well under this; a larger one is not a profile export. */
export const MAX_ARCHIVE_BYTES = 40 * 1024 * 1024;
/** A single CSV inside it. `messages.csv` can be enormous — but it is skipped. */
const MAX_MEMBER_BYTES = 8 * 1024 * 1024;

export class ArchiveError extends Error {
  constructor(
    message: string,
    readonly hint: string,
  ) {
    super(message);
    this.name = "ArchiveError";
  }
}

type Row = Record<string, string>;

/**
 * LinkedIn's CSVs are not quite CSVs.
 *
 * Job descriptions contain newlines, commas and quotes, so the quoting matters
 * and a `split(",")` would corrupt every long position. Some exports also carry
 * a UTF-8 BOM and a preamble line above the header. `bom` and `relax_*` cover
 * those without hiding a genuinely malformed file.
 */
function rows(csv: string): Row[] {
  try {
    return parse(csv, {
      columns: (header: string[]) => header.map((name) => name.trim()),
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      relax_quotes: true,
      trim: true,
    }) as Row[];
  } catch {
    return [];
  }
}

/** Case- and whitespace-tolerant column read, because headers drift. */
function field(row: Row, ...names: string[]): string | null {
  for (const name of names) {
    const found = Object.keys(row).find(
      (key) => key.toLowerCase() === name.toLowerCase(),
    );
    const value = found ? row[found]?.trim() : "";
    if (value) return value;
  }
  return null;
}

export function parseArchive(buffer: Uint8Array, fileName: string): LinkedInProfile {
  if (buffer.byteLength > MAX_ARCHIVE_BYTES) {
    throw new ArchiveError(
      "That archive is larger than we can read.",
      "Make sure you picked the LinkedIn export and not another file.",
    );
  }

  let entries: Record<string, Uint8Array>;
  try {
    /*
     * `filter` runs before decompression, which is the whole point: the files
     * this does not want are never inflated, so their contents never exist in
     * this process's memory at all. Skipping them after unzipping would be a
     * policy; skipping them here is a property.
     */
    entries = unzipSync(buffer, {
      filter: (file) => {
        const base = file.name.split("/").pop()?.toLowerCase() ?? "";
        return (
          Object.values(WANTED).includes(base as (typeof WANTED)[keyof typeof WANTED]) &&
          file.originalSize <= MAX_MEMBER_BYTES
        );
      },
    });
  } catch {
    throw new ArchiveError(
      "We couldn't open that file as a ZIP archive.",
      "Upload the archive LinkedIn emailed you, without unzipping it first.",
    );
  }

  /* What was in there that we chose not to read. Listed for the receipt. */
  const skipped: string[] = [];
  try {
    unzipSync(buffer, {
      filter: (file) => {
        const base = file.name.split("/").pop() ?? "";
        const lower = base.toLowerCase();
        if (
          base &&
          !lower.endsWith("/") &&
          !Object.values(WANTED).includes(lower as (typeof WANTED)[keyof typeof WANTED])
        ) {
          skipped.push(base);
        }
        /* Never actually inflate anything on this pass. */
        return false;
      },
    });
  } catch {
    /* The listing is a courtesy; failing to produce it is not an error. */
  }

  const read = (want: string): Row[] => {
    const key = Object.keys(entries).find(
      (name) => (name.split("/").pop() ?? "").toLowerCase() === want,
    );
    if (!key) return [];
    try {
      return rows(strFromU8(entries[key]));
    } catch {
      return [];
    }
  };

  const warnings: string[] = [];

  /* ------------------------------------------------------------ profile --- */

  const profileRow = read(WANTED.profile)[0] ?? {};
  const firstName = field(profileRow, "First Name");
  const lastName = field(profileRow, "Last Name");
  const headline = field(profileRow, "Headline");
  const summary = field(profileRow, "Summary");
  const industry = field(profileRow, "Industry");
  const location = field(profileRow, "Geo Location", "Location");

  /* ---------------------------------------------------------- positions --- */

  const positions: LinkedInPosition[] = [];
  for (const row of read(WANTED.positions)) {
    const company = field(row, "Company Name", "Company");
    const title = field(row, "Title", "Position");
    if (!company && !title) continue;

    positions.push({
      company: company ?? "Unknown company",
      title: title ?? "Unknown title",
      description: field(row, "Description"),
      location: field(row, "Location"),
      startedOn: field(row, "Started On", "Start Date"),
      /* Empty means current — LinkedIn's own convention, not an omission. */
      finishedOn: field(row, "Finished On", "End Date"),
    });
  }

  /* ------------------------------------------------------------- skills --- */

  const seen = new Set<string>();
  const skills: string[] = [];
  for (const row of read(WANTED.skills)) {
    const name = field(row, "Name", "Skill");
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    skills.push(name);
  }

  /* ---------------------------------------------------------- education --- */

  const education: LinkedInEducation[] = [];
  for (const row of read(WANTED.education)) {
    const school = field(row, "School Name", "School");
    if (!school) continue;
    education.push({
      school,
      degree: field(row, "Degree Name", "Degree"),
      startYear: field(row, "Start Date"),
      endYear: field(row, "End Date"),
    });
  }

  /* ------------------------------------------------------------ verdict --- */

  if (!positions.length && !skills.length) {
    throw new ArchiveError(
      "We couldn't find any roles or skills in that archive.",
      "LinkedIn sends a small archive first and the full one later — the full one is the one with Positions.csv in it. Check the email for a second download.",
    );
  }
  if (!positions.length) {
    warnings.push("No positions were listed in the archive, so only skills were read.");
  }
  if (!skills.length) {
    warnings.push("No skills were listed in the archive.");
  }

  return {
    importedAt: new Date().toISOString(),
    fileName,
    firstName,
    lastName,
    headline,
    summary,
    industry,
    location,
    positions,
    skills,
    education,
    skipped: [...new Set(skipped)].sort(),
    warnings,
  };
}
