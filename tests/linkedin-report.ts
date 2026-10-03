/**
 * The LinkedIn archive import.
 *
 *   npx tsx --conditions=react-server tests/linkedin-report.ts
 *
 * Builds real ZIPs with fflate and reads them back through the real parser, so
 * the things that actually break in production are what is under test: quoted
 * multi-line descriptions, a BOM on the header row, files the import must never
 * open, and a merge that has to survive going back through `parseCv`.
 *
 * The privacy claim gets the most attention. "We do not read your messages" is
 * the kind of promise that is easy to make in a comment and easy to break in a
 * refactor, so it is asserted here against the returned object rather than
 * trusted.
 */

import { randomBytes } from "node:crypto";
import { strToU8, zipSync } from "fflate";
import { ArchiveError, parseArchive } from "../src/lib/linkedin/archive";
import { diffProfile, mergeIntoCv, positionMonths } from "../src/lib/linkedin/merge";
import { parseCv } from "../src/lib/parsing/cv-parser";

/* Something unmistakable, so a leak is impossible to miss. */
const SECRET = `PRIVATE-${randomBytes(8).toString("hex")}`;

function archive(files: Record<string, string>): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const [name, body] of Object.entries(files)) entries[name] = strToU8(body);
  return zipSync(entries);
}

/** A realistic export: the four files we read, plus the ones we must not. */
function fullArchive(): Uint8Array {
  return archive({
    "Profile.csv":
      "First Name,Last Name,Headline,Summary,Industry,Geo Location\n" +
      'Alex,Rivera,"Backend engineer, payments","Ten years on transactional systems.",Financial Services,"Berlin, Germany"\n',

    /* The description below is the hard case: quoted, multi-line, with commas
       and an embedded quote. A naive split on "," destroys it. */
    "Positions.csv":
      "Company Name,Title,Description,Location,Started On,Finished On\n" +
      'Acme Payments,Staff Engineer,"Owned the ledger read path.\n' +
      "- Cut p99 from 840ms to 120ms, and held it through Black Friday\n" +
      '- Ran the ""paved road"" migration for 40 services",Berlin,Jan 2021,\n' +
      "Northgate,Backend Engineer,Built event pipelines in Go.,Munich,Mar 2018,Dec 2020\n" +
      "Kestrel Labs,Junior Developer,,Remote,2016,2018\n",

    "Skills.csv": "Name\nKubernetes\nGo\nPostgreSQL\nTerraform\nKubernetes\n",

    "Education.csv":
      "School Name,Start Date,End Date,Degree Name\nTU Berlin,2012,2016,BSc Computer Science\n",

    /* Everything below must never be opened. */
    "Connections.csv": `First Name,Last Name,Company\n${SECRET},Contact,Acme\n`,
    "messages.csv": `CONVERSATION ID,CONTENT\n1,${SECRET}\n`,
    "Ad_Targeting.csv": `Attribute,Value\ninterest,${SECRET}\n`,
    "Logins.csv": `Login Date,IP Address\n2026-01-01,${SECRET}\n`,
  });
}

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

  /* ------------------------------------------------------------- reading --- */

  console.log("READING THE ARCHIVE\n" + "=".repeat(70));

  const profile = parseArchive(fullArchive(), "Basic_LinkedInDataExport.zip");

  check("the profile is read", profile.firstName === "Alex" && profile.lastName === "Rivera");
  check("the headline survives its comma", profile.headline === "Backend engineer, payments");
  check("the location is read", profile.location === "Berlin, Germany");
  check("three positions are read", profile.positions.length === 3);
  check("duplicate skills collapse", profile.skills.length === 4);
  check("education is read", profile.education[0]?.school === "TU Berlin");

  const staff = profile.positions[0];
  check("a current role has no end date", staff.finishedOn === null);
  check(
    "a multi-line quoted description survives whole",
    Boolean(staff.description?.includes("840ms to 120ms")) &&
      Boolean(staff.description?.includes("paved road")),
    "this is the case a split(',') destroys",
  );
  check(
    "the description keeps its line breaks",
    (staff.description ?? "").split("\n").length === 3,
  );

  /* ------------------------------------------------------------- privacy --- */

  console.log("\nPRIVACY\n" + "=".repeat(70));

  const serialised = JSON.stringify(profile);
  check(
    "no content from the files we skip appears anywhere in the result",
    !serialised.includes(SECRET),
    "connections, messages, ad targeting and login history must never be read",
  );
  check(
    "the skipped files are reported by name",
    profile.skipped.includes("Connections.csv") && profile.skipped.includes("messages.csv"),
    "so the claim can be checked rather than believed",
  );
  check(
    "the four files we do read are not listed as skipped",
    !profile.skipped.includes("Positions.csv") && !profile.skipped.includes("Skills.csv"),
  );

  /* -------------------------------------------------------------- oddities --- */

  console.log("\nAWKWARD ARCHIVES\n" + "=".repeat(70));

  const bom = parseArchive(
    archive({
      "Profile.csv": "﻿First Name,Last Name\nJo,Kim\n",
      "Positions.csv": "﻿Company Name,Title,Started On\nAcme,Engineer,Jan 2020\n",
      "Skills.csv": "Name\nPython\n",
    }),
    "x.zip",
  );
  check("a UTF-8 BOM on the header does not break the columns", bom.firstName === "Jo");
  check("and the positions still parse", bom.positions[0]?.company === "Acme");

  const nested = parseArchive(
    archive({
      "Basic_LinkedInDataExport_01-01-2026/Positions.csv":
        "Company Name,Title,Started On\nAcme,Engineer,Jan 2020\n",
      "Basic_LinkedInDataExport_01-01-2026/Skills.csv": "Name\nGo\n",
    }),
    "x.zip",
  );
  check("files inside a folder are found", nested.positions.length === 1);

  let refusedEmpty = false;
  try {
    parseArchive(archive({ "Education.csv": "School Name\nTU Berlin\n" }), "x.zip");
  } catch (error) {
    refusedEmpty = error instanceof ArchiveError;
  }
  check(
    "an archive with no roles or skills is refused with a hint",
    refusedEmpty,
    "LinkedIn sends a small archive first; the message has to say so",
  );

  let refusedGarbage = false;
  try {
    parseArchive(strToU8("this is not a zip file at all"), "notes.txt");
  } catch (error) {
    refusedGarbage = error instanceof ArchiveError;
  }
  check("a file that is not a ZIP is refused", refusedGarbage);

  /* ----------------------------------------------------------------- dates --- */

  console.log("\nDATES\n" + "=".repeat(70));

  check(
    "a closed role's months are counted",
    positionMonths({
      company: "x",
      title: "y",
      description: null,
      location: null,
      startedOn: "Mar 2018",
      finishedOn: "Dec 2020",
    }) === 33,
  );
  check(
    "a bare year is read as January",
    positionMonths({
      company: "x",
      title: "y",
      description: null,
      location: null,
      startedOn: "2016",
      finishedOn: "2018",
    }) === 24,
  );
  check(
    "a current role counts up to today",
    positionMonths({
      company: "x",
      title: "y",
      description: null,
      location: null,
      startedOn: "Jan 2021",
      finishedOn: null,
    }) > 40,
  );

  /* ------------------------------------------------------------------ diff --- */

  console.log("\nCOMPARISON\n" + "=".repeat(70));

  /* A CV that knows about one of the three roles, and one extra skill. */
  const cvText = [
    "Alex Rivera",
    "Staff Engineer",
    "",
    "EXPERIENCE",
    "",
    "Staff Engineer, Acme Payments — Jan 2021 to present",
    "- Owned the payments ledger read path and cut p99 latency by 85%",
    "- Led the migration of 40 services onto a shared deployment platform",
    "",
    "SKILLS",
    "Kubernetes, Go, Rust",
  ].join("\n");
  const cv = parseCv(cvText, "alex.txt");

  const diff = diffProfile(profile, cv);

  check(
    "the role the CV already has is matched, not offered again",
    !diff.newRoles.some((role) => role.company === "Acme Payments"),
  );
  check("it is reported as matched", diff.matched.some((m) => m.company === "Acme Payments"));
  check(
    "the two roles the CV is missing are offered",
    diff.newRoles.length === 2 &&
      diff.newRoles.some((role) => role.company === "Northgate") &&
      diff.newRoles.some((role) => role.company === "Kestrel Labs"),
    "this is the find the whole feature exists for",
  );
  check(
    "skills the CV already claims are not offered",
    !diff.newSkills.includes("Kubernetes") && !diff.newSkills.includes("Go"),
  );
  check(
    "skills only on LinkedIn are offered",
    diff.newSkills.includes("PostgreSQL") && diff.newSkills.includes("Terraform"),
  );
  check(
    "a skill only in the CV is reported, not deleted",
    diff.cvOnlySkills.some((skill) => /rust/i.test(skill)),
  );
  check(
    "LinkedIn shows more total experience than the CV",
    diff.linkedInYears > diff.cvYears,
    `${diff.linkedInYears} vs ${diff.cvYears}`,
  );

  /* ----------------------------------------------------------------- merge --- */

  console.log("\nMERGE\n" + "=".repeat(70));

  const nothing = mergeIntoCv(cvText, profile, diff, { roles: [], skills: [] });
  check("merging nothing changes nothing", nothing.text.trimEnd() === cvText.trimEnd());

  const merged = mergeIntoCv(cvText, profile, diff, {
    roles: [0, 1],
    skills: ["PostgreSQL", "Terraform"],
  });

  check("the merge reports what it added", merged.addedRoles === 2 && merged.addedSkills === 2);
  check(
    "the CV now has more roles than before",
    merged.parsed.roles.length > cv.roles.length,
    `${cv.roles.length} → ${merged.parsed.roles.length}`,
  );
  check(
    "the added company appears in the re-parsed CV",
    merged.parsed.roles.some((role) => /northgate/i.test(role.company)),
  );
  check(
    "the added skills are canonicalised by the normal parser",
    merged.parsed.skills.some((skill) => skill.canonical === "postgresql"),
    "going through parseCv is what buys this",
  );
  check(
    "total experience goes up",
    merged.parsed.totalMonths > cv.totalMonths,
    `${cv.totalMonths} → ${merged.parsed.totalMonths} months`,
  );
  check(
    "the original CV text is still in there",
    merged.text.includes("cut p99 latency by 85%"),
    "merging must add, never rewrite what someone wrote",
  );
  check(
    "a description becomes bullets the parser can read as evidence",
    merged.text.includes("- Built event pipelines in Go."),
  );

  const tampered = mergeIntoCv(cvText, profile, diff, {
    roles: [99, -1],
    skills: ["Something Nobody Offered"],
  });
  check(
    "out-of-range selections are ignored rather than trusted",
    tampered.addedRoles === 0 && tampered.addedSkills === 0,
  );

  /* --------------------------------------------------------------- summary --- */

  console.log("\n" + "=".repeat(70));
  console.log(`${pass} passed, ${fail} failed`);
  if (failures.length) {
    console.log("\nFailures:");
    for (const f of failures) console.log(`  - ${f}`);
    process.exit(1);
  }
  console.log("All LinkedIn import checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
