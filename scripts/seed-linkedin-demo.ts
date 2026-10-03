/**
 * Give the demo account a LinkedIn import to look at.
 *
 *   npx tsx --conditions=react-server scripts/seed-linkedin-demo.ts
 *
 * Local development only. Builds an archive in memory and runs it through the
 * real parser, so what the demo account shows is what a real upload produces.
 */
import { strToU8, zipSync } from "fflate";
import { findUserByEmail, updateUser } from "../src/lib/db/store";
import { parseArchive } from "../src/lib/linkedin/archive";

async function main() {
  const user = await findUserByEmail("demo@hirelens.app");
  if (!user) throw new Error("demo user not found — run the app once first");

  const zip = zipSync({
    "Profile.csv": strToU8(
      "First Name,Last Name,Headline,Industry,Geo Location\n" +
        'Alex,Morgan,"Backend engineer — payments and platform",Financial Services,"London, United Kingdom"\n',
    ),
    "Positions.csv": strToU8(
      "Company Name,Title,Description,Location,Started On,Finished On\n" +
        'Halden Systems,Principal Engineer,"Led the platform group of nine engineers.\n' +
        "- Cut deploy time from 34 minutes to 6 across 120 services\n" +
        '- Introduced error budgets, ending a two-year run of weekly incidents",Oslo,Feb 2016,Aug 2019\n' +
        "Kestrel Labs,Backend Developer,Built the billing service in Python.,Remote,Jun 2014,Jan 2016\n",
    ),
    "Skills.csv": strToU8("Name\nTerraform\nGraphQL\nGo\nIncident response\n"),
    "Education.csv": strToU8(
      "School Name,Start Date,End Date,Degree Name\nUniversity of Bristol,2010,2014,MEng Computer Science\n",
    ),
    "Connections.csv": strToU8("First Name,Last Name\nDo,NotRead\n"),
    "messages.csv": strToU8("CONVERSATION ID,CONTENT\n1,Do not read this\n"),
  });

  const profile = parseArchive(zip, "Basic_LinkedInDataExport.zip");
  await updateUser(user.id, { linkedin: profile });

  console.log(
    `imported ${profile.positions.length} positions, ${profile.skills.length} skills; ` +
      `skipped ${profile.skipped.join(", ")}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
