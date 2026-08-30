/**
 * A corpus of realistic job listings.
 *
 * Written to cover the axes the parser actually fails along — which is not
 * "which industry" so much as **how the header is laid out** and **where the
 * employer's name appears**. A fix that works on one software listing and
 * breaks on a nursing post is a patch, not a fix, so the corpus deliberately
 * spans industries, seniorities, and the header formats real job boards emit.
 *
 * `expectedCompany: null` means the listing genuinely does not name an
 * employer. Those cases matter as much as the others: the product must be able
 * to say "we could not identify it" without that becoming the answer for
 * listings that name themselves perfectly clearly.
 */

export interface ListingFixture {
  key: string;
  industry: string;
  seniority: string;
  /** What a person reading the listing would say the employer is. */
  expectedCompany: string | null;
  /** Requirement labels that must be extracted. */
  mustInclude: string[];
  /** Strings that must NOT appear as requirements. */
  mustExclude: string[];
  text: string;
}

export const LISTINGS: ListingFixture[] = [
  /* ------------------------------------------------ header formats --- */
  {
    key: "em-dash-header",
    industry: "Robotics",
    seniority: "Senior",
    expectedCompany: "Acme Robotics",
    mustInclude: ["Go", "Kubernetes", "PostgreSQL"],
    mustExclude: ["What we offer", "Competitive compensation", "equal opportunity"],
    text: `Senior Backend Engineer
Acme Robotics — Berlin, Germany (Hybrid)

About the role
We are looking for a Senior Backend Engineer to join our Fleet Platform team.

What you will do
- Design, build and operate distributed backend services
- Own service reliability end to end, including on-call rotation

Requirements
- 6+ years of professional backend engineering experience
- Strong proficiency in Go or Rust
- Deep experience with distributed systems and event-driven architecture
- Production experience with Kubernetes
- Solid grounding in PostgreSQL and data modelling
- Self-motivated and comfortable working under pressure

Nice to have
- Familiarity with gRPC and protocol buffers
- Contributions to open source

What we offer
Competitive compensation based on level and location, equity, 30 days holiday.

Acme Robotics is an equal opportunity employer.`,
  },
  {
    key: "pipe-header",
    industry: "Healthcare",
    seniority: "Mid",
    expectedCompany: "Northgate Medical Group",
    mustInclude: ["Registered Nurse", "BLS certification"],
    mustExclude: ["What we offer", "Benefits", "Pension"],
    text: `Registered Nurse — Cardiology Ward
Northgate Medical Group | Leeds, UK | Full-time

Who we are
Northgate Medical Group operates fourteen clinics across Yorkshire.

Responsibilities
- Deliver direct patient care on a 28-bed cardiology ward
- Administer medication and monitor patient response
- Liaise with consultants during ward rounds

Requirements
- Valid NMC registration as a Registered Nurse
- Minimum 3 years post-registration experience in an acute setting
- Current BLS certification
- Experience with electronic patient records

Desirable
- Cardiology-specific experience
- Mentorship of junior staff

Benefits
NHS pension, 27 days annual leave, subsidised parking.`,
  },
  {
    key: "title-at-company",
    industry: "Fintech",
    seniority: "Staff",
    expectedCompany: "Halcyon Pay",
    mustInclude: ["Java", "payment"],
    mustExclude: ["Perks", "What we offer"],
    text: `Staff Software Engineer at Halcyon Pay

The team
You will join the Money Movement group.

Requirements
- 8+ years building production backend systems
- Expert-level Java or Kotlin
- Deep experience with payment systems and double-entry ledgers
- Strong SQL and data modelling

Preferred qualifications
- Experience with ISO 20022
- Prior work in a regulated financial environment

Perks
Private healthcare, learning budget, hybrid working.`,
  },
  {
    key: "company-only-in-prose",
    industry: "Logistics",
    seniority: "Junior",
    expectedCompany: "Brightline Logistics",
    mustInclude: ["forklift", "warehouse"],
    mustExclude: ["What we offer", "Overtime"],
    text: `Warehouse Operative

Location: Coventry
Shift: 06:00 - 14:00, Monday to Friday

Brightline Logistics is looking for a Warehouse Operative to join our Coventry distribution centre.

What the job involves
- Picking and packing customer orders to a daily target
- Operating a counterbalance forklift
- Completing stock counts

Requirements
- Valid counterbalance forklift licence
- Previous warehouse experience
- Able to lift up to 25kg repeatedly

What we offer
Overtime at 1.5x, on-site canteen, 28 days holiday including bank holidays.`,
  },
  {
    key: "labelled-company-field",
    industry: "Education",
    seniority: "Mid",
    expectedCompany: "Fairfield Academy Trust",
    mustInclude: ["QTS", "secondary"],
    mustExclude: ["What we offer", "Teachers' Pension Scheme"],
    text: `Job title: Secondary Mathematics Teacher
Company: Fairfield Academy Trust
Location: Bristol

The role
Teaching mathematics across Key Stage 3 and Key Stage 4.

Essential requirements
- Qualified Teacher Status (QTS)
- Degree in Mathematics or a closely related subject
- Experience teaching secondary mathematics
- Strong classroom behaviour management

Desirable
- Experience teaching A-Level Further Mathematics
- Examiner experience

What we offer
Teachers' Pension Scheme, CPD budget, cycle to work scheme.`,
  },
  {
    key: "about-us-heading",
    industry: "Marketing",
    seniority: "Senior",
    expectedCompany: "Kestrel Studio",
    mustInclude: ["SEO", "content"],
    mustExclude: ["What we offer", "Benefits"],
    text: `Senior Content Marketing Manager

About Kestrel Studio
Kestrel Studio is an independent brand agency working with consumer businesses.

The role
Own the content programme across owned and earned channels.

Requirements
- 5+ years in content marketing, at least 2 in a senior or lead capacity
- Demonstrable SEO expertise including technical audits
- Experience managing a content calendar across multiple channels
- Strong editorial judgement and copywriting ability

Nice to have
- Experience in a agency environment
- Familiarity with HubSpot

Benefits
Flexible hours, 25 days holiday, annual training allowance.`,
  },
  {
    key: "join-us-phrasing",
    industry: "Legal",
    seniority: "Senior",
    expectedCompany: "Ashcombe Legal",
    mustInclude: ["solicitor", "commercial"],
    mustExclude: ["What we offer"],
    text: `Commercial Solicitor (5+ PQE)

Join Ashcombe Legal, a commercial practice based in Manchester.

Responsibilities
- Advise clients on commercial contracts and supply agreements
- Lead negotiations on behalf of corporate clients
- Supervise trainee solicitors

Requirements
- Qualified solicitor admitted in England and Wales
- Minimum 5 years post-qualification experience in commercial law
- Track record of drafting and negotiating commercial contracts

What we offer
Competitive salary, hybrid working, clear route to partnership.`,
  },
  {
    /*
     * Title first, employer second, on one line, joined by a plain hyphen.
     *
     * The corpus had every other header order and missed this one, so the
     * parser skipped the whole line as "a title with a subtitle" and reported
     * Unknown company for a listing that names itself in its first six words.
     */
    key: "title-led-header",
    industry: "Robotics",
    seniority: "Senior",
    expectedCompany: "Meridian Robotics",
    mustInclude: ["Go", "Kubernetes", "PostgreSQL"],
    mustExclude: ["fleet-control platform"],
    text: `Senior Backend Engineer - Meridian Robotics
Berlin, hybrid

We build the fleet-control platform behind autonomous warehouse robots.

What we're looking for
- 6+ years building production backend services
- Strong Go or Rust
- Experience running Kubernetes in production
- PostgreSQL and solid data modelling
- Event streaming with Kafka or NATS

Nice to have
- gRPC
- Terraform`,
  },
  {
    /*
     * The same title-led shape, in an industry the vocabulary does not name.
     *
     * Found by walking the product as a new user: this reported "Unknown
     * company" on the headline of the result page, because "Diagnostics" is not
     * in ORG_HEAD and the employer is named only once, so neither the
     * vocabulary nor corroboration could reach it. The failure was never about
     * diagnostics — it was about relying on a list of industries to recognise
     * an employer.
     */
    key: "title-led-unlisted-industry",
    industry: "Healthcare",
    seniority: "Senior",
    expectedCompany: "Halewood Diagnostics",
    mustInclude: ["Python", "PostgreSQL"],
    mustExclude: ["NHS pathology labs"],
    text: `Senior Backend Engineer - Halewood Diagnostics
Manchester, hybrid

We build the software behind NHS pathology labs.

What we're looking for
- 5+ years building production backend services
- Strong Python
- PostgreSQL and relational data modelling
- REST API design
- Docker and containerised deployment

Nice to have
- Kubernetes
- Terraform`,
  },
  {
    /*
     * The same shape, where the remainder is *not* an employer. Locks the
     * negative: whatever makes the fixture above work must not make this one
     * report "Cardiology Ward" as the hospital.
     */
    key: "title-led-subtitle",
    industry: "Healthcare",
    seniority: "Mid",
    expectedCompany: null,
    mustInclude: ["NMC registration"],
    mustExclude: ["Cardiology Ward"],
    text: `Registered Nurse — Cardiology Ward
Band 6 | Full-time

The post holder will care for patients on a 28-bed cardiology unit.

Essential
- Valid NMC registration
- Minimum 2 years post-registration experience
- Experience of cardiac monitoring and telemetry

Desirable
- ALS certification`,
  },
  {
    key: "genuinely-anonymous",
    industry: "Recruitment",
    seniority: "Mid",
    expectedCompany: null,
    mustInclude: ["accounts payable"],
    mustExclude: ["What we offer"],
    text: `Accounts Payable Clerk

Our client, a well-established manufacturing business in the East Midlands, is
seeking an Accounts Payable Clerk to join their finance team. The company is not
named at this stage of the process.

The role
- Process supplier invoices and reconcile statements
- Manage the accounts payable inbox
- Support month-end close

Requirements
- At least 2 years experience in an accounts payable role
- Confident using Excel including lookups and pivot tables
- Experience with Sage or a comparable accounting package

What we offer
Study support, 25 days holiday, free parking.`,
  },
  {
    key: "no-header-company-in-eeo",
    industry: "Data",
    seniority: "Lead",
    expectedCompany: "Vantage Analytics",
    mustInclude: ["Python", "machine learning"],
    mustExclude: ["What we offer", "equal opportunity"],
    text: `Lead Data Scientist

Remote (UK)

The opportunity
Lead a team of four data scientists building forecasting models for retail clients.

Requirements
- 7+ years applying machine learning to business problems
- Expert Python including pandas, scikit-learn and one deep learning framework
- Experience leading and mentoring a team of data scientists
- Strong grounding in statistics and experimental design

Preferred
- Experience with demand forecasting
- MLOps and model monitoring in production

Vantage Analytics is an equal opportunity employer and welcomes applications
from all backgrounds.`,
  },
  {
    key: "all-caps-company",
    industry: "Construction",
    seniority: "Senior",
    expectedCompany: "MERIDIAN CONSTRUCTION",
    mustInclude: ["site manager", "CSCS"],
    mustExclude: ["What we offer"],
    text: `SITE MANAGER

MERIDIAN CONSTRUCTION
Birmingham | Permanent

Purpose of the role
Manage day-to-day delivery on a £12m residential development.

Requirements
- Proven experience as a site manager on residential projects
- Valid CSCS card at manager level
- SMSTS certification
- Working knowledge of NHBC standards

Desirable
- Experience with timber frame construction

What we offer
Company vehicle, pension, 26 days holiday.`,
  },
  {
    key: "hospitality-minimal",
    industry: "Hospitality",
    seniority: "Junior",
    expectedCompany: "The Copper Kettle",
    mustInclude: ["barista"],
    mustExclude: ["What we offer", "Tips"],
    text: `Barista

The Copper Kettle
Edinburgh — Part-time, 24 hours

About the role
Prepare and serve speciality coffee in a busy independent café.

Requirements
- Previous barista experience in a speciality setting
- Ability to work weekends
- Food hygiene level 2 certificate

Nice to have
- Latte art
- Experience with a La Marzocco machine

What we offer
Tips shared equally, free lunch on shift, staff discount.`,
  },
  {
    key: "customer-support-scale",
    industry: "SaaS",
    seniority: "Mid",
    expectedCompany: "Lumen Desk",
    mustInclude: ["customer support", "Zendesk"],
    mustExclude: ["What we offer", "Benefits"],
    text: `Customer Support Specialist
Lumen Desk · Remote (EU)

Lumen Desk builds helpdesk software for small businesses.

What you'll do
- Respond to customer questions over email and live chat
- Escalate and track bugs with the engineering team

Requirements
- 2+ years in a customer support role at a software company
- Experience with Zendesk or a comparable helpdesk platform
- Excellent written English

Preferred qualifications
- A second European language
- Experience writing help centre documentation

Benefits
Remote-first, home office budget, 30 days holiday.`,
  },
];

/**
 * CV / listing pairs where the correct verdict is not in doubt.
 *
 * These exist to catch the failure that started this: an eight-year Senior
 * Backend Engineer being told their backend experience was "adjacent". A
 * matcher can only be trusted if it is right about the easy cases, so each pair
 * below is deliberately unambiguous in one direction or the other.
 */
export interface MatchFixture {
  key: string;
  requirement: string;
  cv: string;
  /** "strong" — the CV plainly demonstrates it. "missing" — it plainly does not. */
  expect: "strong" | "missing";
  why: string;
}

export const OBVIOUS_MATCHES: MatchFixture[] = [
  {
    key: "years-backend-senior",
    requirement: "6+ years of professional backend engineering experience",
    cv: `Senior Backend Engineer, Northwind Systems — Jan 2018 to Present
- Rebuilt the payments ledger service in Go, cutting p99 latency from 840ms to 120ms.
- Led migration of 60 microservices to Kubernetes.

Backend Engineer, Halcyon Data — Jun 2014 to Dec 2017
- Built a streaming ETL pipeline in Python and Kafka processing 2TB per day.`,
    expect: "strong",
    why: "Eleven years across two explicitly backend-titled roles.",
  },
  {
    key: "years-backend-junior",
    requirement: "8+ years of professional backend engineering experience",
    cv: `Junior Marketing Assistant, Bright Co — Mar 2023 to Present
- Scheduled social media posts and drafted newsletter copy.`,
    expect: "missing",
    why: "No backend experience at all, and nowhere near the years.",
  },
  {
    key: "nursing-registration",
    requirement: "Valid NMC registration as a Registered Nurse",
    cv: `Registered Nurse, St Aidan's Hospital — 2019 to Present
- NMC registered since 2019, pin held in good standing.
- Delivered direct patient care on a 30-bed acute medical ward.`,
    expect: "strong",
    why: "Registration stated explicitly inside a dated nursing role.",
  },
  {
    key: "teaching-qts",
    requirement: "Qualified Teacher Status (QTS)",
    cv: `Mathematics Teacher, Oakfield School — 2017 to Present
- Achieved Qualified Teacher Status in 2017.
- Taught mathematics across Key Stage 3 and 4.`,
    expect: "strong",
    why: "QTS named directly in a dated teaching role.",
  },
  {
    key: "forklift-missing",
    requirement: "Valid counterbalance forklift licence",
    cv: `Software Engineer, Acme — 2020 to Present
- Built internal tooling in TypeScript.`,
    expect: "missing",
    why: "Nothing in the CV touches warehouse work.",
  },
  {
    key: "python-ml-lead",
    requirement: "7+ years applying machine learning to business problems",
    cv: `Lead Data Scientist, Vantage — 2016 to Present
- Built demand forecasting models in Python using scikit-learn and PyTorch.
- Led a team of four data scientists on retail forecasting.

Data Scientist, Insight Co — 2013 to 2016
- Applied machine learning to churn prediction for telecoms clients.`,
    expect: "strong",
    why: "Twelve years of machine learning across two dated roles.",
  },
];
