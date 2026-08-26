/**
 * CVs to analyse the listing corpus against.
 *
 * Chosen so the cross-product covers the cases where advice quality actually
 * breaks down, not just the happy path:
 *
 *   - a strong match, where most rows are evidenced and the engine has to find
 *     something useful to say about the few that are not
 *   - a partial match, the ordinary case
 *   - a career changer, where almost nothing matches and the engine is most
 *     tempted to fall back on platitudes
 *   - a sparse CV, where there is genuinely little evidence to reason from and
 *     the honest answer is to say so
 *   - non-technical CVs, so rules tuned on software are tested against nursing,
 *     teaching and finance
 */

export interface CvFixture {
  key: string;
  field: string;
  note: string;
  text: string;
}

export const CVS: CvFixture[] = [
  {
    key: "backend-strong",
    field: "Software",
    note: "Ten years, quantified bullets, most requirements evidenced.",
    text: `Dana Whitfield
Senior Backend Engineer | Berlin

EXPERIENCE

Senior Backend Engineer, Northwind Systems — Jan 2019 to Present
- Rebuilt the payments ledger service in Go, cutting p99 latency from 840ms to 120ms across 40M daily transactions.
- Led migration of 60 microservices from EC2 to Kubernetes, reducing infrastructure spend by 32%.
- Designed an event-driven reconciliation pipeline on Kafka handling 2TB per day.
- Owned the on-call rotation for the payments domain; cut Sev1 incidents from 11 to 2 per quarter.

Backend Engineer, Halcyon Data — Jun 2015 to Dec 2018
- Built PostgreSQL schemas and data models for a multi-tenant analytics product.
- Introduced contract testing across 12 services, reducing integration failures by 45%.

SKILLS
Go, Rust, Python, PostgreSQL, Kafka, Kubernetes, Docker, AWS, Terraform, gRPC, distributed systems

EDUCATION
BSc Computer Science, University of Manchester, 2015`,
  },
  {
    key: "backend-partial",
    field: "Software",
    note: "Four years, several skills claimed in a list but never demonstrated.",
    text: `Sam Oduya
Backend Developer | Remote

EXPERIENCE

Backend Developer, Tidepool Software — Mar 2021 to Present
- Worked on internal APIs for the billing team.
- Helped migrate services to containers.
- Responsible for fixing bugs reported by support.

Junior Developer, Greenfield Apps — Sep 2019 to Feb 2021
- Built features for a customer portal.

SKILLS
Java, Python, PostgreSQL, Kubernetes, Kafka, AWS, Terraform, gRPC

EDUCATION
BSc Software Engineering, University of Leeds, 2019`,
  },
  {
    key: "career-changer",
    field: "Marketing to tech",
    note: "Almost nothing matches a backend listing. The honest answer is mostly 'no evidence'.",
    text: `Priya Raman
Marketing Manager | London

EXPERIENCE

Marketing Manager, Kestrel Studio — Feb 2020 to Present
- Ran the content programme across owned and earned channels, growing organic traffic 140%.
- Managed a content calendar across five channels and a team of three.
- Led technical SEO audits that recovered 60% of lost rankings after a site migration.

Marketing Executive, Bright Co — Jan 2018 to Jan 2020
- Wrote newsletter copy and scheduled social media posts.

SKILLS
SEO, HubSpot, Google Analytics, copywriting, content strategy, Excel

EDUCATION
BA English Literature, University of Bristol, 2017`,
  },
  {
    key: "sparse",
    field: "Software",
    note: "Two thin roles, no numbers anywhere. Little to reason from.",
    text: `Alex Kim

EXPERIENCE

Developer, Small Studio — 2022 to Present
- Worked on the website.

Intern, Small Studio — 2021 to 2022
- Assisted the team.

SKILLS
JavaScript, HTML, CSS`,
  },
  {
    key: "nurse",
    field: "Healthcare",
    note: "Registration and ward experience stated inside dated roles.",
    text: `Grace Abara
Registered Nurse | Leeds

EXPERIENCE

Registered Nurse, St Aidan's Hospital — Sep 2019 to Present
- NMC registered since 2019, pin held in good standing.
- Delivered direct patient care on a 30-bed acute medical ward.
- Administered medication and monitored patient response under consultant supervision.
- Mentored four student nurses through their acute placements.

Healthcare Assistant, Brookvale Care — Jun 2017 to Aug 2019
- Supported personal care for residents with complex needs.

SKILLS
Acute care, medication administration, BLS certification, electronic patient records, mentorship

EDUCATION
BSc Adult Nursing, University of Leeds, 2019`,
  },
  {
    key: "teacher",
    field: "Education",
    note: "QTS and secondary maths stated plainly.",
    text: `Tom Ellery
Mathematics Teacher | Bristol

EXPERIENCE

Mathematics Teacher, Oakfield School — Sep 2017 to Present
- Achieved Qualified Teacher Status in 2017.
- Taught mathematics across Key Stage 3 and Key Stage 4, including top-set GCSE.
- Raised GCSE grade 5+ attainment in my classes from 58% to 74% over three years.
- Led behaviour management training for the mathematics department.

SKILLS
Secondary mathematics, GCSE, classroom behaviour management, curriculum planning

EDUCATION
BSc Mathematics, University of Exeter, 2016
PGCE Secondary Mathematics, University of Bristol, 2017`,
  },
  {
    key: "finance",
    field: "Finance",
    note: "Accounts payable and Excel, no software background at all.",
    text: `Marta Kowalski
Accounts Assistant | Nottingham

EXPERIENCE

Accounts Assistant, Fenwick Manufacturing — Apr 2021 to Present
- Processed 400 supplier invoices per month and reconciled statements.
- Managed the accounts payable inbox and resolved supplier queries.
- Supported month-end close, reducing close time from 9 to 6 days.

Finance Administrator, Halden Retail — Jan 2019 to Mar 2021
- Maintained purchase ledgers in Sage.

SKILLS
Accounts payable, Excel including lookups and pivot tables, Sage, reconciliations

EDUCATION
AAT Level 3, Nottingham College, 2019`,
  },
];
