/**
 * The semantic-matching held-out set.
 *
 * Written on 2026-12-08, before any prompt for a meaning-based judge existed
 * and before any model was run, and committed on its own so the history shows
 * it. It is never used to write or tune the prompt: that happens on the
 * tuned benchmark (tests/fixtures/benchmark.ts). This set is run once per
 * model configuration, at the end, and only measured.
 *
 * It leans on the two failures that matter for a meaning-based judge:
 *
 *   paraphrase  the CV shows the thing in other words — what word matching
 *               misses, and the reason to pay for a model at all
 *   trap        the CV shows something *related* — a rival tool, a
 *               neighbouring field, working beside the people who did it,
 *               studying it, a lower level — which must never count as proof
 *
 * Labels follow the benchmark's conventions: what a careful hiring manager
 * would conclude from the CV alone. Every CV here is invented.
 */

import type { BenchCase } from "../../tests/fixtures/benchmark";

function cv(title: string, company: string, dates: string, bullets: string[], extra = ""): string {
  return [`${title}, ${company} — ${dates}`, ...bullets.map((b) => `- ${b}`), extra ? `\n${extra}` : ""].join("\n");
}

export const SEMANTIC_HELDOUT: BenchCase[] = [
  /* ------------------------------------------------------------ software */
  {
    key: "sh-sw-alerting-paraphrase",
    field: "software",
    kind: "paraphrase",
    requirement: "Experience building monitoring and alerting for production services",
    cv: cv("Site Reliability Engineer", "Ardent", "Mar 2020 to Present", [
      "Set up Prometheus metrics and PagerDuty alerts for 30 microservices, so no outage went unnoticed for over a year.",
    ]),
    expect: "shown",
    why: "Prometheus metrics and PagerDuty alerts on live services are monitoring and alerting.",
  },
  {
    key: "sh-sw-api-design-trap",
    field: "software",
    kind: "trap",
    requirement: "Experience designing public APIs",
    cv: cv("Frontend Engineer", "Bramble", "Jun 2021 to Present", [
      "Integrated the Stripe and Twilio APIs into the checkout and notification flows.",
    ]),
    expect: "absent",
    why: "Calling other companies' APIs is not designing one.",
  },
  {
    key: "sh-sw-tests-paraphrase",
    field: "software",
    kind: "paraphrase",
    requirement: "Experience writing automated tests",
    cv: cv("Software Engineer", "Ledgerline", "Jan 2022 to Present", [
      "Raised unit and integration test coverage on the billing service from 40% to 85%.",
    ]),
    expect: "shown",
    why: "Raising unit and integration coverage means writing automated tests.",
  },
  {
    key: "sh-sw-k8s-team-trap",
    field: "software",
    kind: "trap",
    requirement: "Hands-on Kubernetes experience",
    cv: cv("Backend Developer", "Corvid", "Feb 2020 to Present", [
      "Worked closely with the platform team, who migrated our services to Kubernetes.",
    ]),
    expect: "absent",
    why: "Another team did the Kubernetes work.",
  },
  {
    key: "sh-sw-typescript-listed",
    field: "software",
    kind: "listed",
    requirement: "Strong TypeScript skills",
    cv: cv(
      "Junior Developer",
      "Pellow Digital",
      "Sep 2023 to Present",
      ["Maintained 12 client WordPress sites in PHP."],
      "SKILLS\nPHP, Laravel, TypeScript, MySQL",
    ),
    expect: "listed",
    why: "TypeScript is in the skills list and in no role.",
  },
  {
    key: "sh-sw-swift-rival-trap",
    field: "software",
    kind: "trap",
    requirement: "Experience building iOS apps in Swift",
    cv: cv("Mobile Developer", "Tidewater", "Apr 2021 to Present", [
      "Shipped the Android app in Kotlin, rated 4.7 by 80,000 users.",
    ]),
    expect: "absent",
    why: "Android in Kotlin is the neighbouring platform, not iOS in Swift.",
  },
  {
    key: "sh-sw-webperf-paraphrase",
    field: "software",
    kind: "paraphrase",
    requirement: "Experience improving web performance",
    cv: cv("Frontend Developer", "Merrow", "Jan 2022 to Present", [
      "Cut the product page's load time from 4.1s to 1.3s by lazy-loading images and splitting the bundle.",
    ]),
    expect: "shown",
    why: "Cutting load time is improving web performance.",
  },
  {
    key: "sh-sw-python-exact",
    field: "software",
    kind: "exact",
    requirement: "Experience with Python",
    cv: cv("Backend Engineer", "Quillon", "May 2020 to Present", [
      "Built the pricing service in Python, handling 2,000 requests a second.",
    ]),
    expect: "shown",
    why: "Python named in a dated role.",
  },

  /* ---------------------------------------------------------------- data */
  {
    key: "sh-data-bi-paraphrase",
    field: "data",
    kind: "paraphrase",
    requirement: "Experience building dashboards in a BI tool",
    cv: cv("Data Analyst", "Harlow Foods", "Jul 2021 to Present", [
      "Built 12 Power BI reports used every week by the regional sales directors.",
    ]),
    expect: "shown",
    why: "Power BI reports are BI dashboards.",
  },
  {
    key: "sh-data-ml-prod-trap",
    field: "data",
    kind: "trap",
    requirement: "Experience deploying machine learning models to production",
    cv: cv("Data Analyst", "Fennick", "Jan 2022 to Present", [
      "Built the monthly churn report in SQL and Excel for the retention team.",
      "Completed a machine learning certificate and entered a Kaggle churn-prediction competition.",
    ]),
    expect: "absent",
    why: "Studying ML and a competition entry are not deploying a model to production.",
  },
  {
    key: "sh-data-sql-years",
    field: "data",
    kind: "years",
    requirement: "3+ years of SQL experience",
    cv: cv("Junior Data Analyst", "Orrin", "Jun 2025 to Present", [
      "Wrote SQL queries for the weekly trading report.",
    ]),
    expect: "absent",
    alsoOk: ["listed"],
    why: "About eighteen months against three years asked.",
  },
  {
    key: "sh-data-present-paraphrase",
    field: "data",
    kind: "paraphrase",
    requirement: "Experience presenting data insights to senior stakeholders",
    cv: cv("Insight Analyst", "Calder Retail", "Mar 2020 to Present", [
      "Presented the monthly churn analysis to the CFO and the board.",
    ]),
    expect: "shown",
    why: "The CFO and the board are senior stakeholders.",
  },

  /* -------------------------------------------------------------- health */
  {
    key: "sh-health-meds-paraphrase",
    field: "health",
    kind: "paraphrase",
    requirement: "Experience administering medication",
    cv: cv("Senior Care Assistant", "Elmfield House", "Feb 2021 to Present", [
      "Ran the morning drug round for 18 residents, with no errors at the last three audits.",
    ]),
    expect: "shown",
    why: "Running the drug round is administering medication.",
  },
  {
    key: "sh-health-icu-trap",
    field: "health",
    kind: "trap",
    requirement: "Experience working in an intensive care unit",
    cv: cv("Staff Nurse", "Ward 7, Kingsgate Hospital", "Jan 2021 to Present", [
      "Cared for patients stepping down from intensive care after major surgery.",
    ]),
    expect: "absent",
    why: "Caring for patients after they leave ICU, on a ward, is not working in ICU.",
  },
  {
    key: "sh-health-nmc-credential",
    field: "health",
    kind: "credential",
    requirement: "Current NMC registration",
    cv: cv(
      "Staff Nurse",
      "Kingsgate Hospital",
      "Jan 2021 to Present",
      ["Delivered care to 26 patients a shift on an acute medical ward."],
      "CERTIFICATIONS\nNMC Registered Nurse (Adult), PIN 12A3456E",
    ),
    expect: "shown",
    why: "The registration is stated.",
  },
  {
    key: "sh-health-phlebotomy-absent",
    field: "health",
    kind: "absent",
    requirement: "Phlebotomy experience",
    cv: cv("Care Assistant", "Rowan Lodge", "Aug 2022 to Present", [
      "Helped 12 residents wash, dress and eat each morning.",
    ]),
    expect: "absent",
    why: "Nothing about taking blood.",
  },

  /* ------------------------------------------------------------ teaching */
  {
    key: "sh-teach-send-paraphrase",
    field: "teaching",
    kind: "paraphrase",
    requirement: "Experience supporting pupils with special educational needs",
    cv: cv("Teaching Assistant", "Oakfield Primary", "Sep 2021 to Present", [
      "Supported three Year 4 pupils with EHC plans for autism and dyslexia.",
    ]),
    expect: "shown",
    why: "Pupils with EHC plans are pupils with special educational needs.",
  },
  {
    key: "sh-teach-gcse-trap",
    field: "teaching",
    kind: "trap",
    requirement: "Experience teaching GCSE Maths",
    cv: cv("Class Teacher", "Brookside Primary", "Sep 2019 to Present", [
      "Taught Year 6 maths, with 92% of the class reaching the expected standard.",
    ]),
    expect: "absent",
    why: "Primary maths is not GCSE maths.",
  },
  {
    key: "sh-teach-qts-credential",
    field: "teaching",
    kind: "credential",
    requirement: "Qualified Teacher Status (QTS)",
    cv: cv("Unqualified Teacher", "Fernhill Academy", "Sep 2024 to Present", [
      "Teach Year 8 and 9 science; working towards QTS through the assessment-only route.",
    ]),
    expect: "absent",
    why: "Working towards QTS is not holding it.",
  },
  {
    key: "sh-teach-spanish-trap",
    field: "teaching",
    kind: "trap",
    requirement: "Experience teaching Spanish",
    cv: cv(
      "English Teacher",
      "Linden Language School",
      "Oct 2020 to Present",
      ["Taught English to adult groups of up to 12."],
      "SKILLS\nSpanish (fluent), Lesson planning",
    ),
    expect: "absent",
    why: "Speaking Spanish is not teaching it.",
  },

  /* ----------------------------------------------------------- marketing */
  {
    key: "sh-mkt-paid-social-paraphrase",
    field: "marketing",
    kind: "paraphrase",
    requirement: "Experience running paid social campaigns",
    cv: cv("Performance Marketer", "Glint Cosmetics", "Feb 2022 to Present", [
      "Managed a £40k-a-month Meta and TikTok ads budget at a 3.2x return on ad spend.",
    ]),
    expect: "shown",
    why: "Meta and TikTok ads are paid social.",
  },
  {
    key: "sh-mkt-seo-trap",
    field: "marketing",
    kind: "trap",
    requirement: "Hands-on SEO experience",
    cv: cv("Content Writer", "Pagewise", "Jan 2023 to Present", [
      "Wrote 60 blog posts from briefs supplied by the SEO agency.",
    ]),
    expect: "absent",
    why: "The agency did the SEO; writing to its briefs is not hands-on SEO.",
  },
  {
    key: "sh-mkt-hubspot-listed",
    field: "marketing",
    kind: "listed",
    requirement: "Experience with HubSpot",
    cv: cv(
      "Events Coordinator",
      "Tallis Group",
      "Mar 2022 to Present",
      ["Ran 30 client events a year for up to 300 guests."],
      "SKILLS\nHubSpot, Canva, Google Analytics",
    ),
    expect: "listed",
    why: "HubSpot is in the skills list only.",
  },
  {
    key: "sh-mkt-email-paraphrase",
    field: "marketing",
    kind: "paraphrase",
    requirement: "Email marketing experience",
    cv: cv("Marketing Executive", "Brindle & Co", "May 2021 to Present", [
      "Planned and sent the weekly newsletter to 120,000 subscribers in Mailchimp, lifting opens to 38%.",
    ]),
    expect: "shown",
    why: "A weekly newsletter to subscribers is email marketing.",
  },
  {
    key: "sh-mkt-google-ads-absent",
    field: "marketing",
    kind: "absent",
    requirement: "Experience with Google Ads",
    cv: cv("Events Coordinator", "Tallis Group", "Mar 2022 to Present", [
      "Ran 30 corporate events a year for up to 500 guests.",
    ]),
    expect: "absent",
    why: "Nothing about Google Ads.",
  },

  /* --------------------------------------------------------------- sales */
  {
    key: "sh-sales-target-paraphrase",
    field: "sales",
    kind: "paraphrase",
    requirement: "A track record of exceeding sales targets",
    cv: cv("Account Executive", "Vellum Software", "Jan 2021 to Present", [
      "Closed £1.2M of new business in FY24, 134% of quota.",
    ]),
    expect: "shown",
    why: "134% of quota is exceeding the target.",
  },
  {
    key: "sh-sales-b2b-trap",
    field: "sales",
    kind: "trap",
    requirement: "B2B sales experience",
    cv: cv("Sales Assistant", "Hearth Furniture", "Apr 2022 to Present", [
      "Sold sofas and dining sets to walk-in customers; top seller in the store for five months.",
    ]),
    expect: "absent",
    why: "Selling to shoppers is consumer sales, not business-to-business.",
  },
  {
    key: "sh-sales-sdr-trap",
    field: "sales",
    kind: "trap",
    requirement: "Experience closing enterprise deals",
    cv: cv("Sales Development Representative", "Vellum Software", "Jun 2023 to Present", [
      "Booked 45 meetings a quarter for the enterprise account executives.",
    ]),
    expect: "absent",
    why: "Booking meetings for the people who close is not closing.",
  },

  /* ------------------------------------------------------------- finance */
  {
    key: "sh-fin-month-end-paraphrase",
    field: "finance",
    kind: "paraphrase",
    requirement: "Experience with month-end close",
    cv: cv("Assistant Accountant", "Garron Group", "Sep 2021 to Present", [
      "Prepared accruals, prepayments and balance sheet reconciliations every month for three entities.",
    ]),
    expect: "shown",
    why: "Monthly accruals, prepayments and reconciliations are the month-end close.",
  },
  {
    key: "sh-fin-audit-lead-trap",
    field: "finance",
    kind: "trap",
    requirement: "Experience leading external audits",
    cv: cv("Finance Assistant", "Garron Group", "Sep 2022 to Present", [
      "Gathered the documents the auditors asked for during the annual audit.",
    ]),
    expect: "absent",
    why: "Supplying documents is not leading the audit.",
  },
  {
    key: "sh-fin-acca-credential",
    field: "finance",
    kind: "credential",
    requirement: "ACCA or CIMA qualified",
    cv: cv(
      "Assistant Accountant",
      "Garron Group",
      "Sep 2021 to Present",
      ["Prepared the monthly management accounts."],
      "EDUCATION\nACCA — 9 of 13 exams passed",
    ),
    expect: "absent",
    why: "Part-way through ACCA is not qualified.",
  },
  {
    key: "sh-fin-ap-years",
    field: "finance",
    kind: "years",
    requirement: "5+ years of accounts payable experience",
    cv: [
      cv("Accounts Payable Supervisor", "Holt Distribution", "Mar 2020 to Present", [
        "Led a team of three processing 900 supplier invoices a month.",
      ]),
      cv("Accounts Payable Clerk", "Holt Distribution", "Jan 2017 to Feb 2020", [
        "Matched invoices to purchase orders and ran the weekly payment run.",
      ]),
    ].join("\n\n"),
    expect: "shown",
    why: "Nearly ten years in accounts payable roles.",
  },
  {
    key: "sh-fin-sap-rival-trap",
    field: "finance",
    kind: "trap",
    requirement: "Experience with SAP",
    cv: cv("Bookkeeper", "Penhallow Lettings", "Feb 2020 to Present", [
      "Kept the books for 140 rental properties in Xero.",
    ]),
    expect: "absent",
    why: "Xero is a different accounting system.",
  },

  /* ------------------------------------------------- hospitality & retail */
  {
    key: "sh-hosp-cash-paraphrase",
    field: "hospitality",
    kind: "paraphrase",
    requirement: "Experience handling cash",
    cv: cv("Bar Supervisor", "The Anchor", "May 2022 to Present", [
      "Cashed up the tills at close and banked takings of up to £6,000 a night.",
    ]),
    expect: "shown",
    why: "Cashing up and banking takings is handling cash.",
  },
  {
    key: "sh-hosp-hygiene-credential",
    field: "hospitality",
    kind: "credential",
    requirement: "Level 2 Food Hygiene certificate",
    cv: cv(
      "Sous Chef",
      "Marlow Kitchen",
      "Jan 2021 to Present",
      ["Ran the pass for 120 covers a night."],
      "CERTIFICATIONS\nLevel 3 Food Safety and Hygiene for Catering (2023)",
    ),
    expect: "shown",
    why: "Level 3 is above the Level 2 asked.",
  },
  {
    key: "sh-retail-vm-trap",
    field: "retail",
    kind: "trap",
    requirement: "Experience in visual merchandising",
    cv: cv("Retail Assistant", "Pennant Books", "Oct 2023 to Present", [
      "Restocked shelves and kept the shop floor tidy on weekend shifts.",
    ]),
    expect: "absent",
    why: "Restocking and tidying is not designing displays.",
  },

  /* ------------------------------------------- logistics & construction */
  {
    key: "sh-log-forklift-credential",
    field: "logistics",
    kind: "credential",
    requirement: "Counterbalance forklift licence",
    cv: cv(
      "Warehouse Operative",
      "Northgate Logistics",
      "Mar 2022 to Present",
      ["Moved 40 pallets a shift on a reach truck."],
      "CERTIFICATIONS\nReach truck licence (RTITB)",
    ),
    expect: "absent",
    why: "A reach truck licence is a different truck class.",
  },
  {
    key: "sh-log-routes-paraphrase",
    field: "logistics",
    kind: "paraphrase",
    requirement: "Experience planning delivery routes",
    cv: cv("Transport Coordinator", "Fairway Foods", "Jun 2020 to Present", [
      "Scheduled 22 vans across 300 daily drops, cutting mileage 12%.",
    ]),
    expect: "shown",
    why: "Scheduling vans across daily drops is planning delivery routes.",
  },
  {
    key: "sh-con-site-paraphrase",
    field: "construction",
    kind: "paraphrase",
    requirement: "Experience managing construction sites",
    cv: cv("Project Supervisor", "Hartley Build", "Apr 2018 to Present", [
      "Ran day-to-day operations on three residential sites of 40 homes, coordinating 25 subcontractors.",
    ]),
    expect: "shown",
    why: "Running day-to-day operations on residential sites is site management.",
  },

  /* --------------------------------------------- people, law, design, support */
  {
    key: "sh-hr-er-paraphrase",
    field: "hr",
    kind: "paraphrase",
    requirement: "Experience handling employee relations cases",
    cv: cv("HR Advisor", "Calloway Care", "Feb 2021 to Present", [
      "Advised managers on more than 30 disciplinary and grievance cases a year, two of them to tribunal.",
    ]),
    expect: "shown",
    why: "Disciplinary and grievance cases are employee relations cases.",
  },
  {
    key: "sh-hr-recruit-trap",
    field: "hr",
    kind: "trap",
    requirement: "Experience running end-to-end recruitment",
    cv: cv("Office Manager", "Brisk Studio", "Jan 2022 to Present", [
      "Scheduled interviews for the hiring managers and sent out offer letters.",
    ]),
    expect: "absent",
    why: "Booking interviews and posting letters for others is not running recruitment.",
  },
  {
    key: "sh-legal-conveyancing-paraphrase",
    field: "legal",
    kind: "paraphrase",
    requirement: "Residential conveyancing experience",
    cv: cv("Paralegal", "Ashby & Rowe", "Sep 2021 to Present", [
      "Ran a caseload of 60 house purchases and sales from instruction to completion.",
    ]),
    expect: "shown",
    why: "House purchases and sales from instruction to completion are residential conveyancing.",
  },
  {
    key: "sh-legal-solicitor-trap",
    field: "legal",
    kind: "credential",
    requirement: "Qualified solicitor",
    cv: cv(
      "Paralegal",
      "Ashby & Rowe",
      "Sep 2021 to Present",
      ["Drafted contracts and completion statements for the property team."],
      "EDUCATION\nLLB Law, 2:1\nSQE1 passed, 2025",
    ),
    expect: "absent",
    why: "Passing SQE1 is a step towards qualifying, not qualification.",
  },
  {
    key: "sh-design-figma-listed",
    field: "design",
    kind: "listed",
    requirement: "Strong Figma skills",
    cv: cv(
      "Graphic Designer",
      "Inkwell Print",
      "Feb 2020 to Present",
      ["Designed print brochures in InDesign for 14 clients."],
      "SKILLS\nInDesign, Illustrator, Figma",
    ),
    expect: "listed",
    why: "Figma is in the skills list only.",
  },
  {
    key: "sh-design-research-trap",
    field: "design",
    kind: "trap",
    requirement: "Experience conducting user research",
    cv: cv("UI Designer", "Lumen Health", "Mar 2022 to Present", [
      "Turned the research team's findings into high-fidelity mockups for the onboarding redesign.",
    ]),
    expect: "absent",
    why: "Another team ran the research.",
  },
  {
    key: "sh-support-sla-paraphrase",
    field: "support",
    kind: "paraphrase",
    requirement: "Experience working to service level agreements",
    cv: cv("Support Agent", "Quayside Broadband", "Jan 2022 to Present", [
      "Answered 95% of tickets within the four-hour response target for 18 months running.",
    ]),
    expect: "shown",
    why: "A four-hour response target is a service level agreement.",
  },
  {
    key: "sh-support-it-exact",
    field: "support",
    kind: "exact",
    requirement: "Experience in IT support",
    cv: cv("IT Support Technician", "Larkspur College", "Sep 2020 to Present", [
      "Fixed 25 hardware and software issues a day for 400 staff.",
    ]),
    expect: "shown",
    why: "An IT support role with the work described.",
  },
];
