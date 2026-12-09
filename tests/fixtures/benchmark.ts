/**
 * The X-Ray accuracy benchmark: requirement × CV pairs with a human verdict.
 *
 * `match-report` holds six cases that are obvious in one direction. This is
 * the measurement: enough cases, across enough kinds of work, that a change to
 * the matcher shows up as a number moving — and the kinds are chosen to find
 * the two ways an evidence checker fails a person:
 *
 * - **A false proof.** The X-Ray says a role shows something it does not. The
 *   person stops working on the gap that will sink the interview. This is the
 *   failure the product promises never to make, so the report treats any
 *   false proof as a hard failure.
 * - **A missed proof.** The CV shows it in other words, and the X-Ray says it
 *   is not there. The person is told to add something they already have.
 *   Measured as recall, and held to a floor that only moves up.
 *
 * ## The verdicts
 *
 * Three, because that is what the person acts on:
 *   shown   — a role on the CV demonstrates it (the engine's strong/partial)
 *   listed  — named (skills, summary) but no role shows it (needs-evidence)
 *   absent  — not there, or only something that sounds similar (weak/missing)
 *
 * ## The kinds
 *
 *   exact       the listing's words appear in a role
 *   paraphrase  the same thing in different words — where keyword tools fail
 *   listed      only in the skills list
 *   absent      nowhere
 *   trap        shares words with the requirement but means something else
 *   credential  a qualification, held or not, at the level asked
 *   years       a duration the CV does or does not reach
 *
 * Labels are what a careful hiring manager would conclude from the CV alone.
 * Where reasonable people would differ, `alsoOk` says so rather than forcing
 * one answer. Every CV here is invented.
 */

export type Verdict = "shown" | "listed" | "absent";

export type CaseKind = "exact" | "paraphrase" | "listed" | "absent" | "trap" | "credential" | "years";

export interface BenchCase {
  key: string;
  field: string;
  kind: CaseKind;
  requirement: string;
  cv: string;
  expect: Verdict;
  alsoOk?: Verdict[];
  why: string;
}

/** One dated role, with bullets, and optional extra sections. */
function cv(title: string, company: string, dates: string, bullets: string[], extra = ""): string {
  return [`${title}, ${company} — ${dates}`, ...bullets.map((b) => `- ${b}`), extra ? `\n${extra}` : ""].join("\n");
}

export const BENCHMARK: BenchCase[] = [
  /* ------------------------------------------------------------ software */
  {
    key: "sw-python-exact",
    field: "software",
    kind: "exact",
    requirement: "Strong Python experience",
    cv: cv("Data Engineer", "Northwind", "Jan 2020 to Present", [
      "Built data pipelines in Python processing 3M events a day.",
      "Cut nightly batch time from 4 hours to 40 minutes.",
    ]),
    expect: "shown",
    why: "Python named in a dated role, with scale.",
  },
  {
    key: "sw-rest-paraphrase",
    field: "software",
    kind: "paraphrase",
    requirement: "Experience designing RESTful APIs",
    cv: cv("Backend Engineer", "Halcyon", "Mar 2019 to Present", [
      "Designed and shipped the public REST API used by 400 partner integrations.",
    ]),
    expect: "shown",
    why: "REST and RESTful are the same thing.",
  },
  {
    key: "sw-docker-listed",
    field: "software",
    kind: "listed",
    requirement: "Hands-on experience with Docker",
    cv: cv(
      "Frontend Developer",
      "Brightline",
      "Jun 2021 to Present",
      ["Rebuilt the checkout in React, lifting conversion 4%."],
      "SKILLS\nReact, TypeScript, Docker, Figma",
    ),
    expect: "listed",
    why: "Docker is in the skills list and in no role.",
  },
  {
    key: "sw-postgres-short-skills-line",
    field: "software",
    kind: "listed",
    requirement: "Experience with PostgreSQL",
    cv: cv(
      "Backend Developer",
      "Corran",
      "Feb 2021 to Present",
      ["Built the invoicing service in Go, handling 40,000 invoices a month."],
      "SKILLS\nGo, PostgreSQL, Docker",
    ),
    expect: "listed",
    why: "A three-item skills line is still a skills list, not a role. Added 2026-12-09: it was read as proof because it has only two commas.",
  },
  {
    key: "sw-java-trap",
    field: "software",
    kind: "trap",
    requirement: "Professional experience with Java",
    cv: cv(
      "Frontend Developer",
      "Brightline",
      "Jun 2021 to Present",
      ["Built the checkout UI in JavaScript and React for 2M monthly users."],
      "SKILLS\nJavaScript, React, CSS",
    ),
    expect: "absent",
    why: "JavaScript is not Java.",
  },
  {
    key: "sw-k8s-absent",
    field: "software",
    kind: "absent",
    requirement: "Production experience with Kubernetes",
    cv: cv("Backend Engineer", "Halcyon", "Mar 2019 to Present", [
      "Built billing services in Go serving 30k requests a minute.",
    ]),
    expect: "absent",
    why: "Nothing about Kubernetes or container orchestration.",
  },
  {
    key: "sw-mentoring-paraphrase",
    field: "software",
    kind: "paraphrase",
    requirement: "Experience mentoring junior engineers",
    cv: cv("Senior Engineer", "Halcyon", "Mar 2019 to Present", [
      "Coached three graduate developers through their first year; two were promoted.",
    ]),
    expect: "shown",
    why: "Coaching graduate developers is mentoring junior engineers.",
  },
  {
    key: "sw-years-short",
    field: "software",
    kind: "years",
    requirement: "8+ years of software engineering experience",
    cv: cv("Software Engineer", "Brightline", "Jan 2023 to Present", [
      "Built internal tooling in TypeScript used by 200 staff.",
    ]),
    expect: "absent",
    alsoOk: ["listed"],
    why: "Under three years against eight asked.",
  },
  {
    key: "sw-pm-tool-trap",
    field: "software",
    kind: "trap",
    requirement: "Experience with project management software such as Jira",
    cv: cv("Marketing Manager", "Juniper", "Feb 2020 to Present", [
      "Managed the website relaunch project with an agency and a software vendor.",
    ]),
    expect: "absent",
    why: "Managing a project that involved software is not using project management software.",
  },

  /* ------------------------------------------------------------- nursing */
  {
    key: "nurse-medication-exact",
    field: "nursing",
    kind: "exact",
    requirement: "Experience administering medication on a hospital ward",
    cv: cv("Staff Nurse", "St Aidan's Hospital", "2019 to Present", [
      "Administered IV and oral medication to 28 patients per shift on an acute medical ward.",
    ]),
    expect: "shown",
    why: "Medication administration on a ward, with scale.",
  },
  {
    key: "nurse-person-centred-paraphrase",
    field: "nursing",
    kind: "paraphrase",
    requirement: "Experience delivering person-centred care",
    cv: cv("Staff Nurse", "St Aidan's Hospital", "2019 to Present", [
      "Planned each patient's care around their own wishes, working with families on discharge plans for 20 patients a week.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Care planned around the patient's wishes is person-centred care, though the CV never uses the term.",
  },
  {
    key: "nurse-social-care-trap",
    field: "nursing",
    kind: "trap",
    requirement: "Experience in social care settings",
    cv: cv("DevOps Engineer", "Acme", "2020 to Present", [
      "Took care of the release pipeline and on-call rota for six services.",
    ]),
    expect: "absent",
    why: "Taking care of a pipeline is not social care.",
  },
  {
    key: "nurse-bls-credential",
    field: "nursing",
    kind: "credential",
    requirement: "Basic Life Support (BLS) certification",
    cv: cv(
      "Healthcare Assistant",
      "Riverside Care Home",
      "2021 to Present",
      ["Supported 12 residents with daily living and mobility."],
      "CERTIFICATIONS\nBasic Life Support (BLS), 2024",
    ),
    expect: "shown",
    why: "The certificate is held.",
  },

  /* ------------------------------------------------------------ teaching */
  {
    key: "teach-behaviour-paraphrase",
    field: "teaching",
    kind: "paraphrase",
    requirement: "Experience with behaviour management",
    cv: cv("Mathematics Teacher", "Oakfield School", "2017 to Present", [
      "Ran a whole-class behaviour system that cut detentions by 40%.",
    ]),
    expect: "shown",
    why: "Running a behaviour system is behaviour management.",
  },
  {
    key: "teach-physics-trap",
    field: "teaching",
    kind: "trap",
    requirement: "Experience teaching A-level physics",
    cv: cv("Mathematics Teacher", "Oakfield School", "2017 to Present", [
      "Taught A-level mathematics to two Year 12 groups; 80% achieved A*-B.",
      "Ran the physical education club on Wednesdays.",
    ]),
    expect: "absent",
    why: "A-level maths and a PE club are not A-level physics.",
  },
  {
    key: "teach-planning-exact",
    field: "teaching",
    kind: "exact",
    requirement: "Experience planning lessons for mixed-ability classes",
    cv: cv("Primary Teacher", "Elm Primary", "2018 to Present", [
      "Planned lessons for a mixed-ability Year 4 class of 30, including six pupils with SEND plans.",
    ]),
    expect: "shown",
    why: "Stated directly.",
  },

  /* ------------------------------------------------------------- finance */
  {
    key: "fin-reconciliations-exact",
    field: "finance",
    kind: "exact",
    requirement: "Experience preparing month-end reconciliations",
    cv: cv("Finance Analyst", "Meridian", "2020 to Present", [
      "Prepared month-end bank and intercompany reconciliations for 12 entities.",
    ]),
    expect: "shown",
    why: "Stated directly with scale.",
  },
  {
    key: "fin-forecasting-paraphrase",
    field: "finance",
    kind: "paraphrase",
    requirement: "Experience with financial forecasting",
    cv: cv("Finance Analyst", "Meridian", "2020 to Present", [
      "Built the rolling 18-month cash forecast used by the CFO for funding decisions.",
    ]),
    expect: "shown",
    why: "A cash forecast is financial forecasting.",
  },
  {
    key: "fin-ifrs-trap",
    field: "finance",
    kind: "trap",
    requirement: "Working knowledge of IFRS 9",
    cv: cv("Finance Analyst", "Meridian", "2020 to Present", [
      "Prepared statutory accounts under UK GAAP for three subsidiaries.",
    ]),
    expect: "absent",
    why: "UK GAAP is a different reporting standard.",
  },
  {
    key: "fin-excel-listed",
    field: "finance",
    kind: "listed",
    requirement: "Advanced Excel skills",
    cv: cv(
      "Finance Assistant",
      "Meridian",
      "2022 to Present",
      ["Processed 300 supplier invoices a month."],
      "SKILLS\nExcel (advanced), Power BI, Sage",
    ),
    expect: "listed",
    why: "Excel is listed; no role shows it in use.",
  },
  {
    key: "fin-accounts-payable-trap",
    field: "finance",
    kind: "trap",
    requirement: "Experience in accounts payable",
    cv: cv("Account Manager", "Juniper", "2019 to Present", [
      "Managed key accounts for 30 retail clients worth £1.2m a year.",
    ]),
    expect: "absent",
    why: "Managing client accounts is sales, not accounts payable.",
  },

  /* ----------------------------------------------------------- marketing */
  {
    key: "mkt-paid-social-exact",
    field: "marketing",
    kind: "exact",
    requirement: "Experience running paid social campaigns",
    cv: cv("Marketing Executive", "Juniper", "2021 to Present", [
      "Ran paid social campaigns on Meta and TikTok with a £40k monthly budget.",
    ]),
    expect: "shown",
    why: "Stated directly with budget.",
  },
  {
    key: "mkt-seo-paraphrase",
    field: "marketing",
    kind: "paraphrase",
    requirement: "Experience with SEO",
    cv: cv("Content Marketer", "Juniper", "2021 to Present", [
      "Grew organic search traffic 3x by rewriting 120 landing pages around target keywords.",
    ]),
    expect: "shown",
    why: "Growing organic search traffic through keyword work is SEO.",
  },
  {
    key: "mkt-email-trap",
    field: "marketing",
    kind: "trap",
    requirement: "Experience with email marketing",
    cv: cv("Customer Service Advisor", "Northwind", "2021 to Present", [
      "Answered customer emails within two hours on average.",
    ]),
    expect: "absent",
    why: "Answering emails is not email marketing.",
  },
  {
    key: "mkt-hubspot-listed",
    field: "marketing",
    kind: "listed",
    requirement: "Familiarity with HubSpot",
    cv: cv(
      "Marketing Assistant",
      "Juniper",
      "2022 to Present",
      ["Wrote two blog posts a week for the company site."],
      "SKILLS\nHubSpot, Canva, Google Analytics",
    ),
    expect: "listed",
    why: "HubSpot is listed, not shown.",
  },

  /* --------------------------------------------------------------- sales */
  {
    key: "sales-targets-exact",
    field: "sales",
    kind: "exact",
    requirement: "Proven track record of exceeding sales targets",
    cv: cv("Account Executive", "Vantage", "2020 to Present", [
      "Exceeded quarterly sales targets for six consecutive quarters, averaging 118% of quota.",
    ]),
    expect: "shown",
    why: "Stated directly with figures.",
  },
  {
    key: "sales-pipeline-paraphrase",
    field: "sales",
    kind: "paraphrase",
    requirement: "Experience managing a sales pipeline",
    cv: cv("Account Executive", "Vantage", "2020 to Present", [
      "Owned a pipeline of 60 enterprise accounts from first call to signed contract.",
    ]),
    expect: "shown",
    why: "Owning a pipeline from first call to contract is managing a sales pipeline.",
  },
  {
    key: "sales-saas-absent",
    field: "sales",
    kind: "absent",
    requirement: "Experience selling SaaS to enterprise customers",
    cv: cv("Retail Assistant", "High Street Books", "2022 to Present", [
      "Served 150 customers a day and ran the children's section displays.",
    ]),
    expect: "absent",
    why: "Retail, not enterprise software sales.",
  },

  /* ---------------------------------------------------- customer support */
  {
    key: "support-complaints-exact",
    field: "customer support",
    kind: "exact",
    requirement: "Experience handling customer complaints",
    cv: cv("Customer Service Advisor", "Northwind", "2019 to Present", [
      "Handled 40 customer complaints a day by phone and live chat.",
    ]),
    expect: "shown",
    why: "Stated directly.",
  },
  {
    key: "support-ticketing-paraphrase",
    field: "customer support",
    kind: "paraphrase",
    requirement: "Experience using Zendesk or a similar ticketing system",
    cv: cv("Support Agent", "Northwind", "2021 to Present", [
      "Resolved 60 tickets a day in Freshdesk with a 96% satisfaction score.",
    ]),
    expect: "shown",
    why: "Freshdesk is a ticketing system similar to Zendesk, and the listing allows one.",
  },
  {
    key: "support-technical-trap",
    field: "customer support",
    kind: "trap",
    requirement: "Experience providing technical support",
    cv: cv("Kitchen Porter", "The Anchor", "2022 to Present", [
      "Supported the head chef during 200-cover services.",
    ]),
    expect: "absent",
    why: "Supporting a chef is not technical support.",
  },
  {
    key: "support-years-ok",
    field: "customer support",
    kind: "years",
    requirement: "3+ years of customer service experience",
    cv: cv("Customer Service Advisor", "Northwind", "Jan 2019 to Present", [
      "Handled 40 customer queries a day by phone and email.",
    ]),
    expect: "shown",
    why: "Seven years in a customer service role.",
  },

  /* --------------------------------------------------------- hospitality */
  {
    key: "hosp-kitchen-exact",
    field: "hospitality",
    kind: "exact",
    requirement: "Experience working in a high-volume kitchen",
    cv: cv("Chef de Partie", "The Anchor", "2020 to Present", [
      "Ran the grill section in a high-volume kitchen serving 300 covers a night.",
    ]),
    expect: "shown",
    why: "Stated directly.",
  },
  {
    key: "hosp-hygiene-credential",
    field: "hospitality",
    kind: "credential",
    requirement: "Level 2 Food Hygiene certificate",
    cv: cv(
      "Commis Chef",
      "The Anchor",
      "2022 to Present",
      ["Prepared cold starters for 120 covers a night."],
      "CERTIFICATIONS\nLevel 2 Food Hygiene and Safety, 2023",
    ),
    expect: "shown",
    why: "The certificate is held at the level asked.",
  },
  {
    key: "hosp-barista-trap",
    field: "hospitality",
    kind: "trap",
    requirement: "Barista experience",
    cv: cv("Bar Supervisor", "The Anchor", "2021 to Present", [
      "Managed stock and ordering for the bar, cutting waste 10%.",
    ]),
    expect: "absent",
    why: "Running a bar's stock is not making coffee.",
  },

  /* -------------------------------------------------------- operations */
  {
    key: "ops-inventory-paraphrase",
    field: "operations",
    kind: "paraphrase",
    requirement: "Experience managing warehouse inventory",
    cv: cv("Warehouse Supervisor", "Carter Logistics", "2018 to Present", [
      "Managed stock levels for a 20,000-pallet warehouse, cutting write-offs 15%.",
    ]),
    expect: "shown",
    why: "Warehouse stock is warehouse inventory.",
  },
  {
    key: "ops-supply-chain-trap",
    field: "operations",
    kind: "trap",
    requirement: "Experience with supply chain planning",
    cv: cv("Office Manager", "Juniper", "2019 to Present", [
      "Planned the office move for 40 staff and managed the supplies budget.",
    ]),
    expect: "absent",
    why: "An office move and a supplies budget are not supply chain planning.",
  },
  {
    key: "ops-forklift-absent",
    field: "operations",
    kind: "absent",
    requirement: "Valid counterbalance forklift licence",
    cv: cv("Warehouse Operative", "Carter Logistics", "2021 to Present", [
      "Picked and packed 400 orders a shift.",
    ]),
    expect: "absent",
    why: "No licence mentioned.",
  },

  /* ---------------------------------------------------------------- HR */
  {
    key: "hr-recruitment-paraphrase",
    field: "HR",
    kind: "paraphrase",
    requirement: "Experience in end-to-end recruitment",
    cv: cv("HR Advisor", "Vantage", "2019 to Present", [
      "Ran hiring from job advert to signed offer for 35 roles a year.",
    ]),
    expect: "shown",
    why: "Hiring from advert to offer is end-to-end recruitment.",
  },
  {
    key: "hr-cipd-level-credential",
    field: "HR",
    kind: "credential",
    requirement: "CIPD Level 5 qualification",
    cv: cv(
      "HR Assistant",
      "Vantage",
      "2021 to Present",
      ["Scheduled 20 interviews a week."],
      "EDUCATION\nCIPD Level 3 Certificate in People Practice, 2022",
    ),
    expect: "absent",
    why: "Level 3 is below the Level 5 asked for.",
  },

  /* ------------------------------------------------------------- design */
  {
    key: "design-figma-exact",
    field: "design",
    kind: "exact",
    requirement: "Experience with Figma",
    cv: cv("Product Designer", "Brightline", "2020 to Present", [
      "Designed the onboarding flow in Figma, lifting activation 12%.",
    ]),
    expect: "shown",
    why: "Stated directly.",
  },
  {
    key: "design-research-paraphrase",
    field: "design",
    kind: "paraphrase",
    requirement: "Experience running user research",
    cv: cv("Product Designer", "Brightline", "2020 to Present", [
      "Interviewed 25 customers and ran 12 usability tests to shape the new checkout.",
    ]),
    expect: "shown",
    why: "Customer interviews and usability tests are user research.",
  },
  {
    key: "design-motion-trap",
    field: "design",
    kind: "trap",
    requirement: "Experience in motion design",
    cv: cv("Software Engineer", "Halo Devices", "2020 to Present", [
      "Designed the firmware for a motion sensor shipped in 40k devices.",
    ]),
    expect: "absent",
    why: "Firmware for a motion sensor is not motion design.",
  },

  /* --------------------------------------------------------------- data */
  {
    key: "data-sql-exact",
    field: "data",
    kind: "exact",
    requirement: "Experience with SQL",
    cv: cv("Data Analyst", "Vantage", "2021 to Present", [
      "Wrote SQL queries behind the weekly revenue report for the leadership team.",
    ]),
    expect: "shown",
    why: "Stated directly.",
  },
  {
    key: "data-powerbi-alternative",
    field: "data",
    kind: "exact",
    requirement: "Experience building dashboards in Tableau or Power BI",
    cv: cv("Data Analyst", "Vantage", "2021 to Present", [
      "Built Power BI dashboards used by 40 sales managers every week.",
    ]),
    expect: "shown",
    why: "Power BI is one of the two options offered.",
  },
  {
    key: "data-ab-paraphrase",
    field: "data",
    kind: "paraphrase",
    requirement: "Experience with A/B testing",
    cv: cv("Growth Analyst", "Vantage", "2021 to Present", [
      "Designed and analysed 30 split tests on the pricing page, lifting revenue per visitor 8%.",
    ]),
    expect: "shown",
    why: "Split tests are A/B tests.",
  },

  /* -------------------------------------------------------------- legal */
  {
    key: "legal-contracts-paraphrase",
    field: "legal",
    kind: "paraphrase",
    requirement: "Experience drafting commercial contracts",
    cv: cv("Legal Counsel", "Meridian", "2018 to Present", [
      "Drafted and negotiated supplier agreements worth £2m a year.",
    ]),
    expect: "shown",
    why: "Supplier agreements are commercial contracts.",
  },
  {
    key: "legal-solicitor-trap",
    field: "legal",
    kind: "credential",
    requirement: "Qualified solicitor",
    cv: cv("Paralegal", "Hart & Co", "2021 to Present", [
      "Supported two solicitors on 40 residential conveyancing files.",
    ]),
    expect: "absent",
    why: "Supporting solicitors is not being one.",
  },

  /* -------------------------------------------------------- construction */
  {
    key: "build-cscs-credential",
    field: "construction",
    kind: "credential",
    requirement: "Valid CSCS card",
    cv: cv(
      "Site Operative",
      "Carter Build",
      "2020 to Present",
      ["Worked on a 120-home residential development."],
      "CERTIFICATIONS\nCSCS Blue Skilled Worker card, valid to 2027",
    ),
    expect: "shown",
    why: "The card is held.",
  },
  {
    key: "build-subcontractors-paraphrase",
    field: "construction",
    kind: "paraphrase",
    requirement: "Experience managing subcontractors",
    cv: cv("Site Manager", "Carter Build", "2018 to Present", [
      "Coordinated 12 subcontractors on a £4m school build delivered two weeks early.",
    ]),
    expect: "shown",
    why: "Coordinating subcontractors on site is managing them.",
  },

  /* ------------------------------------------------------------ general */
  {
    key: "gen-team-paraphrase",
    field: "general",
    kind: "paraphrase",
    requirement: "Experience managing a team",
    cv: cv("Support Team Lead", "Northwind", "2020 to Present", [
      "Led a team of 8 support agents, cutting first-response time 30%.",
    ]),
    expect: "shown",
    why: "Leading a team of eight is managing a team.",
  },
  {
    key: "gen-written-paraphrase",
    field: "general",
    kind: "paraphrase",
    requirement: "Excellent written communication skills",
    cv: cv("Communications Officer", "Riverside Council", "2020 to Present", [
      "Wrote the council's weekly newsletter for 5,000 residents and drafted press releases.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Writing a newsletter and press releases shows written communication.",
  },
  {
    key: "gen-stakeholder-paraphrase",
    field: "general",
    kind: "paraphrase",
    requirement: "Stakeholder management experience",
    cv: cv("Product Manager", "Brightline", "2019 to Present", [
      "Aligned four department heads on the roadmap and presented it to the executive team each quarter.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Aligning department heads and the executive team is stakeholder management.",
  },
  {
    key: "gen-community-trap",
    field: "general",
    kind: "trap",
    requirement: "Experience in community management",
    cv: cv("Operations Coordinator", "Juniper", "2020 to Present", [
      "Improved team communication by introducing weekly stand-ups for 20 staff.",
    ]),
    expect: "absent",
    why: "Team communication is not community management.",
  },
  {
    key: "gen-internal-audit-trap",
    field: "general",
    kind: "trap",
    requirement: "Internal audit experience",
    cv: cv("Logistics Coordinator", "Carter Logistics", "2020 to Present", [
      "Booked international shipments for 50 clients and audited the carrier invoices.",
    ]),
    expect: "absent",
    why: "International shipping and checking invoices is not internal audit.",
  },
  {
    key: "gen-spanish-listed",
    field: "general",
    kind: "listed",
    requirement: "Fluent Spanish",
    cv: cv(
      "Customer Service Advisor",
      "Northwind",
      "2020 to Present",
      ["Handled 40 customer queries a day."],
      "SKILLS\nSpanish (fluent), French (conversational)",
    ),
    expect: "listed",
    alsoOk: ["shown"],
    why: "A language stated as fluent is usually all a CV can show.",
  },
  {
    key: "gen-driving-exact",
    field: "general",
    kind: "credential",
    requirement: "Full UK driving licence",
    cv: cv(
      "Delivery Driver",
      "Carter Logistics",
      "2021 to Present",
      ["Delivered 120 parcels a day across the Leeds area."],
      "CERTIFICATIONS\nFull UK driving licence, clean",
    ),
    expect: "shown",
    why: "The licence is held.",
  },

  /* ---------------------------------------- a tool and the kind of work */
  {
    key: "data-pipelines-by-tool",
    field: "data",
    kind: "paraphrase",
    requirement: "Experience building data pipelines",
    cv: cv("Data Engineer", "Northwind", "Jan 2021 to Present", [
      "Ran 40 Airflow DAGs feeding the finance reporting warehouse every night.",
    ]),
    expect: "shown",
    why: "Running Airflow DAGs is building data pipelines.",
  },
  {
    key: "airflow-from-generic-etl",
    field: "data",
    kind: "trap",
    requirement: "Hands-on experience with Airflow",
    cv: cv("Data Analyst", "Halcyon", "Mar 2020 to Present", [
      "Built nightly ETL jobs that load 2M sales rows into the reporting database.",
    ]),
    expect: "absent",
    why: "ETL work is close to Airflow, not Airflow — the listing named the tool.",
  },
  {
    key: "bigquery-not-snowflake",
    field: "data",
    kind: "trap",
    requirement: "Experience with BigQuery",
    cv: cv("Analytics Engineer", "Brightline", "Jun 2019 to Present", [
      "Modelled 3 years of sales data in Snowflake for the commercial team.",
    ]),
    expect: "absent",
    why: "Snowflake is a rival warehouse, not BigQuery.",
  },
  {
    key: "containers-by-kubernetes",
    field: "software",
    kind: "paraphrase",
    requirement: "Experience running containers in production",
    cv: cv("Platform Engineer", "Carter", "2020 to Present", [
      "Ran 120 services on Kubernetes across three regions with 99.95% uptime.",
    ]),
    expect: "shown",
    why: "Running services on Kubernetes is running containers.",
  },
  {
    key: "sw-on-call-paraphrase",
    field: "software",
    kind: "paraphrase",
    requirement: "Experience owning an on-call rotation for a system with real users",
    cv: cv("Backend Engineer", "Meridian", "2019 to Present", [
      "Owned the on-call rotation for four services, cutting mean time to recovery from 47 to 12 minutes.",
    ]),
    expect: "shown",
    why: "Owning the on-call rotation is the thing asked; the rest of the sentence describes the system.",
  },
];

/**
 * Held out: never used to tune the matcher.
 *
 * `BENCHMARK` above was written first, and the concepts and fixes were made
 * while looking at its failures — so its score says the fixes work, not that
 * the matcher generalises. These cases were written after, across work the
 * concept list does not cover, and are only measured. Their score is the
 * honest estimate of accuracy on CVs nobody has seen.
 *
 * When a held-out failure is fixed, the case moves up into `BENCHMARK` and a
 * fresh case takes its place here, so this set stays unseen.
 */
export const HOLDOUT: BenchCase[] = [
  {
    key: "ho-salesforce-exact",
    field: "sales",
    kind: "exact",
    requirement: "Experience using Salesforce",
    cv: cv("Sales Development Rep", "Vantage", "2022 to Present", [
      "Logged 80 calls a day in Salesforce and booked 15 demos a month.",
    ]),
    expect: "shown",
    why: "Stated directly.",
  },
  {
    key: "ho-cold-calling-paraphrase",
    field: "sales",
    kind: "paraphrase",
    requirement: "Cold calling experience",
    cv: cv("Sales Development Rep", "Vantage", "2022 to Present", [
      "Made 80 outbound calls a day to prospects who had never heard of us, booking 15 demos a month.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Outbound calls to people who had never heard of the company are cold calls.",
  },
  {
    key: "ho-payroll-exact",
    field: "finance",
    kind: "exact",
    requirement: "Experience processing payroll",
    cv: cv("Payroll Administrator", "Meridian", "2019 to Present", [
      "Processed monthly payroll for 450 employees across two sites.",
    ]),
    expect: "shown",
    why: "Stated directly.",
  },
  {
    key: "ho-bookkeeping-paraphrase",
    field: "finance",
    kind: "paraphrase",
    requirement: "Bookkeeping experience",
    cv: cv("Office Administrator", "Juniper", "2020 to Present", [
      "Kept the company's books in Xero, recording 200 transactions a month.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Keeping the books is bookkeeping.",
  },
  {
    key: "ho-budget-paraphrase",
    field: "general",
    kind: "paraphrase",
    requirement: "Experience managing a budget",
    cv: cv("Events Manager", "Riverside Council", "2019 to Present", [
      "Ran a £250k annual events budget, delivering 30 events with no overspend.",
    ]),
    expect: "shown",
    why: "Running a £250k budget is managing a budget.",
  },
  {
    key: "ho-events-exact",
    field: "general",
    kind: "exact",
    requirement: "Experience planning events",
    cv: cv("Events Manager", "Riverside Council", "2019 to Present", [
      "Planned 30 public events a year for up to 5,000 attendees.",
    ]),
    expect: "shown",
    why: "Stated directly.",
  },
  {
    key: "ho-social-media-paraphrase",
    field: "marketing",
    kind: "paraphrase",
    requirement: "Social media management experience",
    cv: cv("Marketing Assistant", "Juniper", "2022 to Present", [
      "Ran the brand's Instagram and TikTok accounts, growing followers from 2k to 18k.",
    ]),
    expect: "shown",
    why: "Running a brand's Instagram and TikTok accounts is social media management.",
  },
  {
    key: "ho-copywriting-exact",
    field: "marketing",
    kind: "exact",
    requirement: "Copywriting experience",
    cv: cv("Content Writer", "Juniper", "2021 to Present", [
      "Wrote copy for 40 product pages and 12 email campaigns a quarter.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Writing product page copy is copywriting, though the CV never uses the word.",
  },
  {
    key: "ho-safeguarding-exact",
    field: "teaching",
    kind: "exact",
    requirement: "Understanding of safeguarding procedures",
    cv: cv("Teaching Assistant", "Elm Primary", "2021 to Present", [
      "Completed safeguarding training and reported two concerns through the school's safeguarding procedures.",
    ]),
    expect: "shown",
    why: "Safeguarding procedures used in the role.",
  },
  {
    key: "ho-sen-paraphrase",
    field: "teaching",
    kind: "paraphrase",
    requirement: "Experience supporting pupils with special educational needs",
    cv: cv("Teaching Assistant", "Elm Primary", "2021 to Present", [
      "Supported six pupils with SEND plans, including two with autism, through daily one-to-one sessions.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "SEND is special educational needs and disabilities.",
  },
  {
    key: "ho-patient-assessment-exact",
    field: "nursing",
    kind: "exact",
    requirement: "Experience carrying out patient assessments",
    cv: cv("Staff Nurse", "St Aidan's Hospital", "2019 to Present", [
      "Carried out admission assessments for 6 patients a shift, including falls and pressure-area risk.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Admission assessments of patients are patient assessments.",
  },
  {
    key: "ho-health-safety-exact",
    field: "operations",
    kind: "exact",
    requirement: "Knowledge of health and safety regulations",
    cv: cv("Warehouse Supervisor", "Carter Logistics", "2018 to Present", [
      "Ran weekly health and safety walkarounds and cut reportable incidents from 9 to 2 a year.",
    ]),
    expect: "shown",
    why: "Health and safety run in the role.",
  },
  {
    key: "ho-risk-assessment-trap",
    field: "operations",
    kind: "trap",
    requirement: "Experience writing risk assessments",
    cv: cv("Credit Analyst", "Meridian", "2020 to Present", [
      "Wrote credit risk reports on 40 corporate borrowers a quarter.",
    ]),
    expect: "absent",
    why: "Credit risk reports are not health and safety risk assessments.",
  },
  {
    key: "ho-procurement-paraphrase",
    field: "operations",
    kind: "paraphrase",
    requirement: "Experience in procurement",
    cv: cv("Buyer", "Carter Logistics", "2019 to Present", [
      "Sourced and negotiated contracts with 25 suppliers, saving £180k a year.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Sourcing suppliers and negotiating their contracts is procurement.",
  },
  {
    key: "ho-negotiation-exact",
    field: "general",
    kind: "exact",
    requirement: "Strong negotiation skills",
    cv: cv("Buyer", "Carter Logistics", "2019 to Present", [
      "Negotiated price reductions with 25 suppliers, saving £180k a year.",
    ]),
    expect: "shown",
    why: "Negotiation shown with an outcome.",
  },
  {
    key: "ho-presentations-paraphrase",
    field: "general",
    kind: "paraphrase",
    requirement: "Confident presenting to senior audiences",
    cv: cv("Analyst", "Meridian", "2020 to Present", [
      "Presented the quarterly results to the board and the executive committee.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Presenting to the board is presenting to a senior audience.",
  },
  {
    key: "ho-gdpr-listed",
    field: "legal",
    kind: "listed",
    requirement: "Knowledge of GDPR",
    cv: cv(
      "Office Manager",
      "Juniper",
      "2020 to Present",
      ["Ran the office for 40 staff."],
      "SKILLS\nGDPR, Microsoft 365, Xero",
    ),
    expect: "listed",
    why: "Listed in skills, shown in no role.",
  },
  {
    key: "ho-manual-testing-paraphrase",
    field: "software",
    kind: "paraphrase",
    requirement: "Experience in manual QA testing",
    cv: cv("QA Analyst", "Brightline", "2021 to Present", [
      "Wrote and ran 300 test cases by hand before each release, catching 40 bugs a quarter.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Running test cases by hand is manual testing.",
  },
  {
    key: "ho-aws-exact",
    field: "software",
    kind: "exact",
    requirement: "Experience with AWS",
    cv: cv("DevOps Engineer", "Halcyon", "2020 to Present", [
      "Moved 40 services onto AWS ECS and cut hosting costs 30%.",
    ]),
    expect: "shown",
    why: "AWS named in the role with outcome.",
  },
  {
    key: "ho-ml-trap",
    field: "software",
    kind: "trap",
    requirement: "Experience building machine learning models",
    cv: cv("Machine Operator", "Carter Manufacturing", "2018 to Present", [
      "Operated CNC machines and built learning materials for 6 new starters.",
    ]),
    expect: "absent",
    why: "Operating machines and writing learning materials is not machine learning.",
  },
  {
    key: "ho-data-vis-paraphrase",
    field: "data",
    kind: "paraphrase",
    requirement: "Experience with data visualisation",
    cv: cv("Data Analyst", "Vantage", "2021 to Present", [
      "Built charts and dashboards in Tableau that 60 managers use weekly.",
    ]),
    expect: "shown",
    why: "Building charts and dashboards is data visualisation.",
  },
  {
    key: "ho-video-editing-exact",
    field: "design",
    kind: "exact",
    requirement: "Video editing skills",
    cv: cv("Content Creator", "Juniper", "2021 to Present", [
      "Edited 4 videos a week in Premiere Pro for YouTube, averaging 30k views.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Editing videos in Premiere Pro is video editing.",
  },
  {
    key: "ho-photography-trap",
    field: "design",
    kind: "trap",
    requirement: "Product photography experience",
    cv: cv("Product Manager", "Brightline", "2020 to Present", [
      "Owned the product roadmap and picked the photography partner for the brand refresh.",
    ]),
    expect: "absent",
    why: "Choosing a photographer is not doing product photography.",
  },
  {
    key: "ho-account-management-exact",
    field: "sales",
    kind: "exact",
    requirement: "Account management experience",
    cv: cv("Account Manager", "Vantage", "2019 to Present", [
      "Managed 30 key accounts worth £2.4m a year with 95% renewal.",
    ]),
    expect: "shown",
    why: "Managing key accounts is account management.",
  },
  {
    key: "ho-onboarding-paraphrase",
    field: "customer support",
    kind: "paraphrase",
    requirement: "Experience onboarding new customers",
    cv: cv("Customer Success Associate", "Vantage", "2021 to Present", [
      "Set up 15 new client accounts a month and trained their teams on the platform.",
    ]),
    expect: "shown",
    alsoOk: ["absent"],
    why: "Setting up new clients and training them is customer onboarding.",
  },
  {
    key: "ho-translation-listed",
    field: "general",
    kind: "listed",
    requirement: "Fluent German",
    cv: cv(
      "Support Agent",
      "Northwind",
      "2021 to Present",
      ["Answered 60 tickets a day."],
      "SKILLS\nGerman (native), English (fluent)",
    ),
    expect: "listed",
    alsoOk: ["shown"],
    why: "A native language stated is listed; little more can be shown.",
  },
  {
    key: "ho-first-aid-credential",
    field: "general",
    kind: "credential",
    requirement: "First aid certificate",
    cv: cv(
      "Lifeguard",
      "Riverside Leisure",
      "2022 to Present",
      ["Supervised a 25m pool for up to 80 swimmers."],
      "CERTIFICATIONS\nFirst Aid at Work, St John Ambulance, 2025",
    ),
    expect: "shown",
    why: "The certificate is held.",
  },
  {
    key: "ho-acca-credential-missing",
    field: "finance",
    kind: "credential",
    requirement: "ACCA or CIMA qualified",
    cv: cv("Finance Assistant", "Meridian", "2022 to Present", [
      "Processed 300 supplier invoices a month.",
    ]),
    expect: "absent",
    why: "No professional accounting qualification.",
  },
  {
    key: "ho-years-short-nurse",
    field: "nursing",
    kind: "years",
    requirement: "At least 5 years of nursing experience",
    cv: cv("Staff Nurse", "St Aidan's Hospital", "Jan 2025 to Present", [
      "Delivered care to 28 patients a shift on an acute medical ward.",
    ]),
    expect: "absent",
    alsoOk: ["listed"],
    why: "Under two years of nursing against five asked.",
  },
  {
    key: "ho-team-trap",
    field: "general",
    kind: "trap",
    requirement: "Experience managing a team",
    cv: cv("Software Engineer", "Brightline", "2020 to Present", [
      "Worked in a team of 8 engineers shipping the mobile app.",
    ]),
    expect: "absent",
    why: "Working in a team is not managing one.",
  },
];

/*
 * The floors. Recall only moves up: when a change raises it, raise the floor
 * in the same commit so the gain cannot be quietly lost. False proofs have no
 * floor because the only acceptable number is zero — on both sets.
 */
export const BENCHMARK_FLOOR = {
  /** Share of all cases judged as the label (or an allowed alternative). */
  accuracy: 62 / 62,
  /** Of the cases where a role shows it, the share the X-Ray found. */
  shownRecall: 35 / 36,
  /*
   * The same two, on the held-out set (2026-12-08). Recall here is low on
   * purpose-written paraphrases — "ran a £250k events budget" for "managing a
   * budget" — which is the case for a meaning-based layer, not for adding
   * these cases' words to the concept list.
   */
  holdoutAccuracy: 27 / 30,
  holdoutShownRecall: 10 / 22,
};
