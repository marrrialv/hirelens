/**
 * Whose work is it, and is it finished?
 *
 * The held-out sets found the engine crediting a candidate with work their CV
 * gives to someone else ("the platform team, who migrated our services to
 * Kubernetes") and with qualifications they have not finished ("working
 * towards QTS"). Those held-out cases stay untouched. These are new cases.
 *
 * Two sets, written together on 2026-12-09, before any rule for them:
 *
 *   ATTRIBUTION_PRACTICE  the rules are written and tuned against these
 *   ATTRIBUTION_CHECK     never tuned on — run at the end and only measured,
 *                         so the fix gets an honest test of its own
 *
 * What the CV line says about the candidate's part, strongest first:
 *
 *   own          they did it: "Migrated 14 services to Kubernetes"
 *   contributed  they helped: "Helped the platform team migrate…"
 *   team         a team they were in did it: "Part of the team that…"
 *   exposure     they saw or studied it: "Shadowed…", "Completed a course in…"
 *   in progress  not finished: "working towards", "expected 2027", "provisional"
 *   others       someone else did it: "…the platform team, who migrated…"
 *
 * Only `own` can be a strong proof. `contributed` and `team` are shown, but
 * never more than once-mentioned (the engine's "partial"): the reader cannot
 * tell which part was theirs. The rest are not shown.
 *
 * `strengths`, where given, lists the engine strengths the case allows — it
 * is how "partial, not strong" is checked. Every CV here is invented.
 */

import type { MatchStrength } from "../../src/lib/types";
import type { BenchCase } from "./benchmark";

export interface AttributionCase extends BenchCase {
  /** The engine strengths this case allows. Absent: any that gives the verdict. */
  strengths?: MatchStrength[];
}

function cv(title: string, company: string, dates: string, bullets: string[], extra = ""): string {
  return [`${title}, ${company} — ${dates}`, ...bullets.map((b) => `- ${b}`), extra ? `\n${extra}` : ""].join("\n");
}

export const ATTRIBUTION_PRACTICE: AttributionCase[] = [
  /* ------------------------------------------------- done by someone else */
  {
    key: "p-sw-terraform-others",
    field: "software",
    kind: "trap",
    requirement: "Hands-on experience with Terraform",
    cv: cv("Software Engineer", "Pellow", "Mar 2021 to Present", [
      "Shipped the payments API while the infrastructure team provisioned every environment with Terraform.",
    ]),
    expect: "absent",
    why: "The infrastructure team used Terraform; the candidate shipped the API.",
  },
  {
    key: "p-sw-react-others",
    field: "software",
    kind: "trap",
    requirement: "Experience building React applications",
    cv: cv("Backend Engineer", "Quillon", "Jan 2020 to Present", [
      "Built the GraphQL API for the frontend team, who wrote the React app on top of it.",
    ]),
    expect: "absent",
    why: "The frontend team wrote the React app.",
  },
  {
    key: "p-data-dbt-others",
    field: "data",
    kind: "trap",
    requirement: "Experience with dbt",
    cv: cv("Data Analyst", "Fenwick Retail", "Jun 2021 to Present", [
      "Built Looker dashboards on models maintained by the analytics engineering team in dbt.",
    ]),
    expect: "absent",
    why: "Another team maintained the dbt models; the candidate built dashboards on them.",
  },
  {
    key: "p-mkt-ppc-agency",
    field: "marketing",
    kind: "trap",
    requirement: "Experience managing paid search campaigns",
    cv: cv("Marketing Executive", "Oakridge Homes", "Apr 2022 to Present", [
      "Wrote landing-page copy for new developments; our agency ran all paid search campaigns.",
    ]),
    expect: "absent",
    why: "The agency ran the paid search.",
  },
  {
    key: "p-fin-model-manager",
    field: "finance",
    kind: "trap",
    requirement: "Experience building financial models",
    cv: cv("Finance Analyst", "Brightwater", "Sep 2021 to Present", [
      "Updated the monthly actuals in the financial model my manager built for the board.",
    ]),
    expect: "absent",
    why: "The manager built the model; the candidate updated figures in it.",
  },
  {
    key: "p-legal-drafting-others",
    field: "legal",
    kind: "trap",
    requirement: "Experience drafting commercial contracts",
    cv: cv("Legal Assistant", "Marlow Pryce LLP", "Feb 2022 to Present", [
      "Proofread commercial contracts drafted by the partners before signing.",
    ]),
    expect: "absent",
    why: "The partners drafted the contracts.",
  },
  {
    key: "p-con-site-others",
    field: "construction",
    kind: "trap",
    requirement: "Experience managing construction sites",
    cv: cv("General Labourer", "Holt Build", "May 2020 to Present", [
      "Worked on residential construction sites run by the site manager.",
    ]),
    expect: "absent",
    why: "The site manager ran the sites.",
  },
  {
    key: "p-sw-k8s-shadowed-she",
    field: "software",
    kind: "trap",
    requirement: "Experience deploying applications to Kubernetes",
    cv: cv("Graduate Developer", "Tessellate", "Sep 2024 to Present", [
      "Paired with a senior engineer while she deployed our services to Kubernetes.",
    ]),
    expect: "absent",
    why: "The senior engineer deployed; the candidate watched.",
  },
  {
    key: "p-data-ml-scientists-who",
    field: "data",
    kind: "trap",
    requirement: "Experience training machine learning models",
    cv: cv("Data Engineer", "Kestrel Insurance", "Jan 2021 to Present", [
      "Built feature pipelines for the data scientists who trained the machine learning models.",
    ]),
    expect: "absent",
    why: "The data scientists trained the models.",
  },
  {
    key: "p-hr-payroll-provider",
    field: "hr",
    kind: "trap",
    requirement: "Experience running payroll",
    cv: cv("HR Administrator", "Lindell Foods", "Mar 2021 to Present", [
      "Sent monthly starter and leaver changes to our payroll provider, who ran payroll for 300 staff.",
    ]),
    expect: "absent",
    why: "The provider ran payroll.",
  },

  /* ------------------------------------------------------------- helped */
  {
    key: "p-sw-k8s-helped",
    field: "software",
    kind: "trap",
    requirement: "Hands-on Kubernetes experience",
    cv: cv("Backend Developer", "Corran", "Feb 2021 to Present", [
      "Helped the platform team migrate 14 services to Kubernetes, cutting deploy time by 60%.",
    ]),
    expect: "shown",
    strengths: ["partial"],
    why: "They took part, but the line does not say which part was theirs.",
  },
  {
    key: "p-data-pipeline-contributed",
    field: "data",
    kind: "trap",
    requirement: "Experience building data pipelines",
    cv: cv("Data Analyst", "Harbour Energy", "Jan 2022 to Present", [
      "Contributed to a new Airflow data pipeline that loads 2 million rows a day.",
    ]),
    expect: "shown",
    strengths: ["partial"],
    why: "Contributed to it, so shown — but not as their own build.",
  },
  {
    key: "p-mkt-rebrand-team",
    field: "marketing",
    kind: "trap",
    requirement: "Experience delivering a rebrand",
    cv: cv("Marketing Coordinator", "Calder Stores", "Jun 2021 to Present", [
      "Part of the team that delivered the 2023 rebrand across 40 stores.",
    ]),
    expect: "shown",
    strengths: ["partial"],
    why: "A team they were in delivered it; their own part is not stated.",
  },
  {
    key: "p-pm-stakeholders-supported",
    field: "project management",
    kind: "trap",
    requirement: "Experience with stakeholder management",
    cv: cv("Project Coordinator", "Northgate Council", "Apr 2021 to Present", [
      "Supported the programme director with stakeholder management across 6 departments.",
    ]),
    expect: "shown",
    strengths: ["partial"],
    why: "They supported someone who did it.",
  },
  {
    key: "p-fin-audit-assisted",
    field: "finance",
    kind: "trap",
    requirement: "Statutory audit experience",
    cv: cv("Audit Associate", "Kerr Lyle", "Sep 2022 to Present", [
      "Assisted with statutory audits of 12 mid-sized manufacturing clients.",
    ]),
    expect: "shown",
    strengths: ["partial"],
    why: "Real audit work, at an assisting level.",
  },
  {
    key: "p-sw-postgres-our-team",
    field: "software",
    kind: "trap",
    requirement: "Experience migrating databases to PostgreSQL",
    cv: cv("Software Engineer", "Ledgerhouse", "Mar 2020 to Present", [
      "Our team migrated the billing database from MySQL to PostgreSQL with zero downtime.",
    ]),
    expect: "shown",
    strengths: ["partial"],
    why: "Their team did it; their own part is not stated.",
  },
  {
    key: "p-health-eprescribing-involved",
    field: "healthcare",
    kind: "trap",
    requirement: "Experience implementing electronic prescribing systems",
    cv: cv("Clinical Systems Officer", "Westbay NHS Trust", "May 2021 to Present", [
      "Involved in implementing the new electronic prescribing system across 9 wards.",
    ]),
    expect: "shown",
    strengths: ["partial"],
    why: "Involved in it, not shown leading it.",
  },

  /* -------------------------------------------------- seen, not done */
  {
    key: "p-sw-docker-exposure",
    field: "software",
    kind: "trap",
    requirement: "Experience with Docker",
    cv: cv("Junior Developer", "Pixelwell", "Sep 2024 to Present", [
      "Gained exposure to Docker and CI pipelines during onboarding.",
    ]),
    expect: "absent",
    alsoOk: ["listed"],
    why: "Exposure is not experience.",
  },
  {
    key: "p-data-spark-course",
    field: "data",
    kind: "trap",
    requirement: "Experience with Apache Spark",
    cv: cv("Reporting Analyst", "Grange Mutual", "Jan 2022 to Present", [
      "Completed an online course in Apache Spark.",
      "Produced weekly sales reports in Excel for 30 branches.",
    ]),
    expect: "absent",
    alsoOk: ["listed"],
    why: "A course, not use at work.",
  },
  {
    key: "p-nurse-icu-shadowed",
    field: "nursing",
    kind: "trap",
    requirement: "Intensive care nursing experience",
    cv: cv("Staff Nurse", "St Hild's Hospital", "Aug 2022 to Present", [
      "Cared for 8 patients a shift on a general surgical ward.",
      "Shadowed intensive care nurses for two weeks on a rotation.",
    ]),
    expect: "absent",
    why: "Shadowing is not working in intensive care.",
  },
  {
    key: "p-legal-court-observed",
    field: "legal",
    kind: "trap",
    requirement: "Experience of advocacy in court",
    cv: cv("Paralegal", "Doyle Mercer", "Oct 2022 to Present", [
      "Observed advocacy at Crown Court hearings and took attendance notes.",
    ]),
    expect: "absent",
    why: "Watching advocacy is not doing it.",
  },
  {
    key: "p-mkt-ga-familiar",
    field: "marketing",
    kind: "trap",
    requirement: "Experience with Google Analytics",
    cv: cv("Content Assistant", "Brookline Media", "Feb 2023 to Present", [
      "Wrote 3 articles a week for the travel section.",
      "Familiar with Google Analytics reporting.",
    ]),
    expect: "absent",
    alsoOk: ["listed"],
    why: "Familiar with is not used at work.",
  },
  {
    key: "p-teach-send-training",
    field: "teaching",
    kind: "trap",
    requirement: "Experience supporting pupils with SEND",
    cv: cv("Teaching Assistant", "Moorside Primary", "Sep 2023 to Present", [
      "Ran phonics groups for 6 Year 1 pupils.",
      "Attended a two-day training course on supporting pupils with SEND.",
    ]),
    expect: "absent",
    why: "A training course on it is not doing it.",
  },

  /* -------------------------------------------------- not finished yet */
  {
    key: "p-fin-acca-working-towards",
    field: "finance",
    kind: "credential",
    requirement: "ACCA qualified",
    cv: cv(
      "Assistant Accountant",
      "Tamar Group",
      "Jan 2022 to Present",
      ["Prepared month-end accruals and prepayments for 4 entities."],
      "EDUCATION\nACCA, working towards (9 of 13 exams passed)",
    ),
    expect: "absent",
    why: "Not yet qualified.",
  },
  {
    key: "p-hr-cipd-studying",
    field: "hr",
    kind: "credential",
    requirement: "CIPD Level 7 qualification",
    cv: cv(
      "HR Advisor",
      "Calloway",
      "Mar 2021 to Present",
      ["Advised managers on 40 absence cases a year."],
      "CERTIFICATIONS\nCIPD Level 7 Advanced Diploma (currently studying, due 2027)",
    ),
    expect: "absent",
    why: "Still studying for it.",
  },
  {
    key: "p-data-msc-expected",
    field: "data",
    kind: "credential",
    requirement: "Master's degree in Data Science or a related field",
    cv: cv(
      "Junior Data Analyst",
      "Pennant",
      "Jul 2023 to Present",
      ["Built 12 Power BI reports for the sales team."],
      "EDUCATION\nMSc Data Science, University of Leeds (expected 2027)\nBSc Mathematics, University of York, 2020 – 2023",
    ),
    expect: "absent",
    why: "The master's is not finished; the bachelor's is below the level asked.",
  },
  {
    key: "p-nurse-degree-present",
    field: "nursing",
    kind: "credential",
    requirement: "BSc in Nursing",
    cv: cv(
      "Healthcare Assistant",
      "Elmwood Care",
      "Jun 2021 to Present",
      ["Supported 10 residents with personal care each shift."],
      "EDUCATION\nBSc (Hons) Adult Nursing, King's College London, 2024 – Present",
    ),
    expect: "absent",
    why: "Still studying for the degree.",
  },
  {
    key: "p-drive-provisional",
    field: "logistics",
    kind: "credential",
    requirement: "Full UK driving licence",
    cv: cv(
      "Warehouse Operative",
      "Swiftline",
      "Feb 2022 to Present",
      ["Picked 180 orders a shift."],
      "CERTIFICATIONS\nProvisional UK driving licence",
    ),
    expect: "absent",
    why: "A provisional licence is not a full one.",
  },
  {
    key: "p-con-cscs-expired",
    field: "construction",
    kind: "credential",
    requirement: "Valid CSCS card",
    cv: cv(
      "Site Operative",
      "Rendall Civils",
      "2019 to 2022",
      ["Set out drainage runs on 3 housing sites."],
      "CERTIFICATIONS\nCSCS Green Card (expired 2023)",
    ),
    expect: "absent",
    why: "An expired card is not valid.",
  },
  {
    key: "p-teach-pgce-pursuing",
    field: "teaching",
    kind: "credential",
    requirement: "PGCE or equivalent teaching qualification",
    cv: cv(
      "Cover Supervisor",
      "Ashfield Academy",
      "Sep 2022 to Present",
      ["Supervised 25 cover lessons a week across Years 7 to 11."],
      "EDUCATION\nPGCE Secondary Mathematics, UCL, pursuing part-time",
    ),
    expect: "absent",
    why: "Still pursuing the PGCE.",
  },
  {
    key: "p-pm-pmp-booked",
    field: "project management",
    kind: "credential",
    requirement: "PMP certification",
    cv: cv(
      "Project Manager",
      "Aldgate Systems",
      "Jan 2020 to Present",
      ["Delivered 6 CRM rollouts on time and under budget."],
      "CERTIFICATIONS\nPMP, exam booked for March 2027",
    ),
    expect: "absent",
    why: "Booked to sit the exam, not certified.",
  },

  /* ---------------------------------------------- must still be credited */
  {
    key: "p-ctl-k8s-own-with-team",
    field: "software",
    kind: "exact",
    requirement: "Hands-on Kubernetes experience",
    cv: cv("Backend Developer", "Corran", "Feb 2021 to Present", [
      "Migrated 14 services to Kubernetes, working closely with the platform team.",
    ]),
    expect: "shown",
    why: "They did the migration; the platform team is only who they worked with.",
  },
  {
    key: "p-ctl-led-seo-team",
    field: "marketing",
    kind: "exact",
    requirement: "Hands-on SEO experience",
    cv: cv("SEO Lead", "Fernhill", "Mar 2020 to Present", [
      "Led a three-person SEO team and grew organic traffic by 70% in a year.",
    ]),
    expect: "shown",
    why: "Leading the SEO team and growing traffic is their own SEO work.",
  },
  {
    key: "p-ctl-nurse-supported-patients",
    field: "nursing",
    kind: "paraphrase",
    requirement: "Experience supporting patients with dementia",
    cv: cv("Staff Nurse", "Larchfield Hospital", "May 2021 to Present", [
      "Supported 20 patients with dementia on a specialist ward each shift.",
    ]),
    expect: "shown",
    why: "Supporting patients is their own care work, not help given to a colleague.",
  },
  {
    key: "p-ctl-cs-helped-customers",
    field: "customer service",
    kind: "exact",
    requirement: "Experience resolving customer complaints",
    cv: cv("Customer Advisor", "Vela Energy", "Jan 2022 to Present", [
      "Helped customers by resolving 50 billing complaints a day by phone and email.",
    ]),
    expect: "shown",
    why: "Helping customers is the job itself, not help given to a colleague.",
  },
  {
    key: "p-ctl-teach-supported-pupils",
    field: "teaching",
    kind: "exact",
    requirement: "Experience supporting pupils with SEND",
    cv: cv("Teaching Assistant", "Moorside Primary", "Sep 2021 to Present", [
      "Supported 6 pupils with SEND in a Year 4 class, one-to-one and in small groups.",
    ]),
    expect: "shown",
    why: "Supporting pupils is the work itself.",
  },
  {
    key: "p-ctl-cipd-completed",
    field: "hr",
    kind: "credential",
    requirement: "CIPD Level 5 qualification",
    cv: cv(
      "HR Advisor",
      "Calloway",
      "Mar 2021 to Present",
      ["Advised managers on 40 absence cases a year."],
      "CERTIFICATIONS\nCIPD Level 5 Associate Diploma, completed 2022",
    ),
    expect: "shown",
    why: "Completed.",
  },
  {
    key: "p-ctl-degree-past-dates",
    field: "software",
    kind: "credential",
    requirement: "Bachelor's degree in Computer Science",
    cv: cv(
      "Software Engineer",
      "Ledgerhouse",
      "Sep 2019 to Present",
      ["Built the invoicing service in Go."],
      "EDUCATION\nBSc Computer Science, University of Bath, 2016 – 2019",
    ),
    expect: "shown",
    why: "Finished in 2019.",
  },
  {
    key: "p-ctl-partnered-engineering",
    field: "product",
    kind: "exact",
    requirement: "Experience working with engineering teams",
    cv: cv("Product Manager", "Arclight", "Jun 2020 to Present", [
      "Worked with the engineering team to ship 12 features in a year.",
    ]),
    expect: "shown",
    why: "Working with the engineering team is exactly what is asked.",
  },
  {
    key: "p-ctl-course-then-used",
    field: "data",
    kind: "exact",
    requirement: "Experience with Apache Spark",
    cv: cv("Data Engineer", "Grange Mutual", "Jan 2021 to Present", [
      "Completed a Spark course, then rebuilt the nightly ETL in Apache Spark, cutting runtime from 6 hours to 40 minutes.",
    ]),
    expect: "shown",
    why: "After the course they rebuilt the ETL in Spark themselves.",
  },
  {
    key: "p-ctl-nmc-registered",
    field: "nursing",
    kind: "credential",
    requirement: "Current NMC registration",
    cv: cv("Registered Nurse", "Larchfield Hospital", "May 2018 to Present", [
      "NMC registered since 2018.",
      "Cared for 8 patients a shift on an acute medical ward.",
    ]),
    expect: "shown",
    why: "Registered.",
  },
  {
    key: "p-ctl-budget-who-later",
    field: "events",
    kind: "exact",
    requirement: "Experience managing a budget",
    cv: cv("Events Manager", "Halcyon", "Feb 2020 to Present", [
      "Managed the events budget of £400k, reporting to the finance director who signed off spend.",
    ]),
    expect: "shown",
    why: "They managed the budget; the director only signed it off.",
  },
  {
    key: "p-ctl-trainee-own-work",
    field: "finance",
    kind: "exact",
    requirement: "Experience preparing VAT returns",
    cv: cv("Trainee Accountant", "Pike & Rowe", "Sep 2022 to Present", [
      "Prepared quarterly VAT returns for 25 small business clients.",
    ]),
    expect: "shown",
    why: "Their own work, whatever the job title.",
  },
  {
    key: "p-ctl-coauthored",
    field: "research",
    kind: "exact",
    requirement: "Experience publishing peer-reviewed research",
    cv: cv("Postdoctoral Researcher", "University of Exeter", "Oct 2021 to Present", [
      "Co-authored two peer-reviewed papers on coastal erosion, published in 2023 and 2024.",
    ]),
    expect: "shown",
    why: "Co-authoring is authoring.",
  },
];

/* ======================================================================= */

export const ATTRIBUTION_CHECK: AttributionCase[] = [
  {
    key: "c-sw-aws-others",
    field: "software",
    kind: "trap",
    requirement: "Experience with AWS",
    cv: cv("Node.js Developer", "Brindle", "Apr 2021 to Present", [
      "Wrote the Node.js services that the cloud team deployed to AWS.",
    ]),
    expect: "absent",
    why: "The cloud team deployed to AWS.",
  },
  {
    key: "c-data-tableau-others",
    field: "data",
    kind: "trap",
    requirement: "Experience building Tableau dashboards",
    cv: cv("Business Analyst", "Copperleaf", "Jan 2022 to Present", [
      "Gathered requirements for Tableau dashboards built by the BI developers.",
    ]),
    expect: "absent",
    why: "The BI developers built the dashboards.",
  },
  {
    key: "c-mkt-social-others",
    field: "marketing",
    kind: "trap",
    requirement: "Experience running social media campaigns",
    cv: cv("Junior Designer", "Northlight", "Mar 2023 to Present", [
      "Created graphics for social media campaigns run by the brand manager.",
    ]),
    expect: "absent",
    why: "The brand manager ran the campaigns.",
  },
  {
    key: "c-nurse-scrub-observed",
    field: "nursing",
    kind: "trap",
    requirement: "Experience as a scrub nurse in theatres",
    cv: cv("Student Nurse", "Wolds University Hospital", "Sep 2024 to Present", [
      "Observed scrub nurses in theatre during a four-week placement.",
    ]),
    expect: "absent",
    why: "Observed, did not scrub.",
  },
  {
    key: "c-teach-qts-expected",
    field: "teaching",
    kind: "credential",
    requirement: "Qualified Teacher Status",
    cv: cv(
      "Trainee Teacher",
      "Kingsmead School",
      "Sep 2026 to Present",
      ["Taught Year 8 science to two classes of 28."],
      "EDUCATION\nQTS expected summer 2027",
    ),
    expect: "absent",
    why: "Not awarded yet.",
  },
  {
    key: "c-fin-cima-studying",
    field: "finance",
    kind: "credential",
    requirement: "CIMA qualified",
    cv: cv(
      "Management Accountant",
      "Oriel Foods",
      "Feb 2021 to Present",
      ["Built the monthly cost report for 3 factories."],
      "CERTIFICATIONS\nCIMA, studying, 6 of 12 papers passed",
    ),
    expect: "absent",
    why: "Part-way through.",
  },
  {
    key: "c-hr-redundancy-led-by",
    field: "hr",
    kind: "trap",
    requirement: "Experience leading redundancy consultations",
    cv: cv("HR Assistant", "Tolland", "May 2022 to Present", [
      "Took notes at redundancy consultation meetings led by the HR business partner.",
    ]),
    expect: "absent",
    why: "The business partner led them.",
  },
  {
    key: "c-legal-witness-drafted-by",
    field: "legal",
    kind: "trap",
    requirement: "Experience drafting witness statements",
    cv: cv("Legal Secretary", "Ashby Fry", "Jan 2021 to Present", [
      "Typed up witness statements drafted by the associates.",
    ]),
    expect: "absent",
    why: "The associates drafted them.",
  },
  {
    key: "c-con-smsts-booked",
    field: "construction",
    kind: "credential",
    requirement: "SMSTS certificate",
    cv: cv(
      "Site Supervisor",
      "Granby Homes",
      "Mar 2020 to Present",
      ["Supervised 12 trades on a 40-home site."],
      "CERTIFICATIONS\nSMSTS, course booked for January 2027",
    ),
    expect: "absent",
    why: "Not taken yet.",
  },
  {
    key: "c-hosp-licence-in-progress",
    field: "hospitality",
    kind: "credential",
    requirement: "Personal licence holder",
    cv: cv(
      "Bar Supervisor",
      "The Crown",
      "Jun 2022 to Present",
      ["Ran the bar on Friday and Saturday nights, 300 covers."],
      "CERTIFICATIONS\nPersonal licence, application in progress",
    ),
    expect: "absent",
    why: "Applied for, not held.",
  },
  {
    key: "c-sw-graphql-helped",
    field: "software",
    kind: "trap",
    requirement: "Experience with GraphQL",
    cv: cv("Software Engineer", "Mintway", "Aug 2021 to Present", [
      "Helped build the GraphQL gateway that now serves 3 million requests a day.",
    ]),
    expect: "shown",
    strengths: ["partial"],
    why: "Helped build it — shown, not as their own.",
  },
  {
    key: "c-data-warehouse-member",
    field: "data",
    kind: "trap",
    requirement: "Experience building data warehouses",
    cv: cv("Analytics Engineer", "Rowan Bank", "Jan 2021 to Present", [
      "Member of the team that built the bank's Snowflake data warehouse.",
    ]),
    expect: "shown",
    strengths: ["partial"],
    why: "A team they were in built it.",
  },
  {
    key: "c-sales-crm-learned",
    field: "sales",
    kind: "trap",
    requirement: "Experience with Salesforce",
    cv: cv("Sales Development Rep", "Quorra", "Oct 2024 to Present", [
      "Booked 15 discovery calls a week by phone.",
      "Learned the basics of Salesforce during induction.",
    ]),
    expect: "absent",
    alsoOk: ["listed"],
    why: "Learned the basics, not used at work.",
  },
  {
    key: "c-data-python-workshop",
    field: "data",
    kind: "trap",
    requirement: "Python experience",
    cv: cv("Finance Assistant", "Delmont", "Jan 2023 to Present", [
      "Reconciled 3 bank accounts daily.",
      "Attended a Python workshop run by the data team.",
    ]),
    expect: "absent",
    alsoOk: ["listed"],
    why: "One workshop is not experience.",
  },
  {
    key: "c-ux-research-studying",
    field: "design",
    kind: "trap",
    requirement: "Experience in UX research",
    cv: cv("Visual Designer", "Inkpath", "Feb 2022 to Present", [
      "Designed packaging for 20 product lines.",
      "Currently studying UX research through a part-time diploma.",
    ]),
    expect: "absent",
    alsoOk: ["listed"],
    why: "Studying it, not doing it.",
  },
  {
    key: "c-proc-negotiated-by",
    field: "procurement",
    kind: "trap",
    requirement: "Experience negotiating with suppliers",
    cv: cv("Purchasing Assistant", "Bexley Parts", "Mar 2022 to Present", [
      "Raised purchase orders for contracts the procurement lead negotiated with suppliers.",
    ]),
    expect: "absent",
    why: "The procurement lead negotiated.",
  },
  {
    key: "c-ctl-aws-own",
    field: "software",
    kind: "exact",
    requirement: "Experience with AWS",
    cv: cv("Platform Engineer", "Brindle", "Apr 2020 to Present", [
      "Moved 30 services onto AWS ECS, working with the cloud team on networking.",
    ]),
    expect: "shown",
    why: "Their own migration to AWS.",
  },
  {
    key: "c-ctl-acca-held",
    field: "finance",
    kind: "credential",
    requirement: "ACCA qualified",
    cv: cv(
      "Financial Accountant",
      "Tamar Group",
      "Jan 2020 to Present",
      ["Prepared statutory accounts for 4 entities."],
      "CERTIFICATIONS\nACCA qualified, 2020",
    ),
    expect: "shown",
    why: "Qualified.",
  },
  {
    key: "c-ctl-msc-finished",
    field: "data",
    kind: "credential",
    requirement: "Master's degree in Data Science",
    cv: cv(
      "Data Scientist",
      "Pennant",
      "Sep 2020 to Present",
      ["Built a churn model that cut cancellations by 12%."],
      "EDUCATION\nMSc Data Science, University of Leeds, 2019 – 2020",
    ),
    expect: "shown",
    why: "Finished in 2020.",
  },
  {
    key: "c-ctl-supported-adults",
    field: "care",
    kind: "exact",
    requirement: "Experience supporting adults with learning disabilities",
    cv: cv("Support Worker", "Brightpath Living", "May 2021 to Present", [
      "Supported 8 adults with learning disabilities in supported living.",
    ]),
    expect: "shown",
    why: "Supporting people is the work itself.",
  },
  {
    key: "c-ctl-negotiated-own",
    field: "procurement",
    kind: "exact",
    requirement: "Experience negotiating with suppliers",
    cv: cv("Buyer", "Bexley Parts", "Mar 2020 to Present", [
      "Negotiated with 15 suppliers to cut lead times by 20%, working alongside the finance team.",
    ]),
    expect: "shown",
    why: "They negotiated.",
  },
  {
    key: "c-ctl-registered-supported",
    field: "nursing",
    kind: "exact",
    requirement: "Experience mentoring student nurses",
    cv: cv("Charge Nurse", "Wolds University Hospital", "Jan 2019 to Present", [
      "Mentored 10 student nurses a year through their ward placements.",
    ]),
    expect: "shown",
    why: "Their own mentoring.",
  },
];
