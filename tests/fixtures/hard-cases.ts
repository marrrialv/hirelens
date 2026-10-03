import type { CvFixture } from "./cvs";
import type { ListingFixture } from "./listings";

/**
 * The cases the engine has historically got wrong, as fixtures.
 *
 * Each one is a shape of input rather than a single example — a "what we
 * offer" section that must not become requirements, a listing with no
 * employer, a PDF extraction full of artefacts — so a fix that makes the
 * invariant hold here is a fix to the engine, not a patch for one listing.
 */

export const HARD_LISTINGS: ListingFixture[] = [
  {
    key: "benefits-heavy",
    industry: "Fintech",
    seniority: "Mid",
    expectedCompany: "Ledgerline",
    mustInclude: ["TypeScript", "PostgreSQL"],
    mustExclude: [
      "25 days",
      "holiday",
      "Private healthcare",
      "Learning budget",
      "Pension",
      "equity",
      "Flexible working",
      "MacBook",
    ],
    text: `Software Engineer (Backend)
Ledgerline · London · Hybrid

About Ledgerline
We build reconciliation software for finance teams at mid-market companies.

What you'll be doing
- Building and operating the services behind our ledger product
- Working closely with product and design on new reporting features

What we're looking for
- 3+ years of experience building backend services in TypeScript
- Strong SQL skills and experience with PostgreSQL
- Experience designing and consuming REST APIs
- Comfortable with automated testing and CI

What we offer
- 25 days holiday plus bank holidays
- Private healthcare for you and your family
- Learning budget of £1,500 per year
- Pension with 6% employer contribution
- Equity in a growing company
- Flexible working and a MacBook Pro of your choice

Interview process
A 30-minute call, a take-home exercise, and a final on-site.`,
  },
  {
    key: "required-vs-preferred",
    industry: "Data",
    seniority: "Senior",
    expectedCompany: "Harbour Analytics",
    mustInclude: ["Python", "Spark", "Airflow"],
    mustExclude: ["hybrid", "Bonus"],
    text: `Senior Data Engineer
Harbour Analytics, Manchester (hybrid)

The role
Own our batch and streaming data platform end to end.

Requirements
- 5+ years in data engineering
- Expert Python
- Production experience with Apache Spark
- Experience orchestrating pipelines with Airflow
- Strong SQL and data modelling

Preferred
- Familiarity with dbt
- Exposure to Kafka or Kinesis
- Experience with Terraform

Compensation
£85,000–£100,000 plus bonus. Hybrid, two days a week in Manchester.`,
  },
  {
    key: "genuinely-no-company",
    industry: "Marketing",
    seniority: "Mid",
    expectedCompany: null,
    mustInclude: ["SEO", "Google Analytics"],
    mustExclude: ["We are an equal opportunities employer"],
    text: `Digital Marketing Manager

We're hiring a Digital Marketing Manager to lead our paid and organic channels.

You will
- Own the SEO roadmap and content calendar
- Run paid social campaigns across Meta and LinkedIn
- Report weekly on channel performance in Google Analytics

You have
- 4+ years in digital marketing
- Hands-on SEO experience with measurable results
- Advanced Google Analytics and Looker Studio skills
- Experience managing agencies and budgets over £250k

We are an equal opportunities employer.`,
  },
  {
    key: "ambiguous-prose",
    industry: "Startup",
    seniority: "Any",
    expectedCompany: "Brightwave",
    mustInclude: [],
    mustExclude: ["rockstar", "ninja", "fast-paced"],
    text: `Brightwave is looking for a rockstar engineer!

We're a fast-paced startup changing how people think about groceries. We need a ninja who can wear many hats, move fast, and isn't afraid to break things. You'll work on everything from the app to the backend to whatever else comes up. If you love a challenge and want to make a real impact, we'd love to hear from you.

Apply with your CV and a short note about why you're excited.`,
  },
  {
    key: "pdf-artefacts",
    industry: "Software",
    seniority: "Mid",
    expectedCompany: "Meridian Health Tech",
    mustInclude: ["React", "Node.js"],
    mustExclude: ["Page 1 of 2", "Apply now"],
    text: `Full Stack Engineer   |   Meridian Health Tech   |   Remote (UK)
Page 1 of 2

ABOUT THE ROLE
We are looking for a Full Stack Engineer to join our growing engineering
team. You will work across our React front end and Node.js services, deliv-
ering features for clinicians and patients.

REQUIREMENTS
•  3+ years building production web applications
•  Strong experience with React and modern JavaScript/TypeScript
•  Experience building APIs with Node.js
•  Familiarity with relational databases such as Postgres
•  Comfortable in a remote-first team

NICE TO HAVE
•  Experience in healthcare or another regulated industry
•  GraphQL

Page 2 of 2
Apply now via our careers page.`,
  },
  {
    key: "long-listing",
    industry: "Software",
    seniority: "Senior",
    expectedCompany: "Orbital Systems",
    mustInclude: ["Java", "Kubernetes", "AWS"],
    mustExclude: ["Orbital Systems is committed", "cycle-to-work"],
    text: `Senior Platform Engineer
Orbital Systems — Edinburgh — Hybrid

About Orbital Systems
Orbital Systems builds satellite ground-station software used by operators across Europe. Founded in 2014, we now employ 320 people across Edinburgh, Munich and Toulouse. Our platform ingests telemetry from more than 400 spacecraft and is relied on for mission-critical operations around the clock.

Our engineering culture
We value ownership, clear writing and blameless post-mortems. Teams are small and autonomous. We ship weekly. We run a formal RFC process for architectural changes and expect engineers at every level to contribute to it.

The team
The Platform team owns the compute, networking and deployment layers every product team builds on. It is currently eleven engineers across two cities, with a dedicated SRE function alongside.

What you will do
- Design and operate the Kubernetes platform that runs all customer-facing services
- Lead infrastructure-as-code across our AWS estate using Terraform
- Own observability standards: metrics, tracing and alerting across services
- Mentor engineers on the team and review RFCs
- Take part in a paid on-call rotation (one week in six)
- Work with security on compliance for ISO 27001 and customer audits
- Drive cost management across our cloud spend

Requirements
- 7+ years of software engineering experience, including 3+ operating production platforms
- Strong Java or Kotlin, and comfort reading and writing Go
- Deep experience with Kubernetes in production, including cluster upgrades and multi-tenancy
- Extensive AWS experience: EKS, IAM, VPC networking, and cost management
- Terraform at scale, with modules and CI-driven applies
- Experience with observability tooling such as Prometheus, Grafana and OpenTelemetry
- Clear written communication and a track record of technical leadership

Nice to have
- Experience in aerospace, defence or another safety-critical domain
- Familiarity with Kafka and stream processing
- Contributions to CNCF projects

Benefits
- £95,000–£120,000 depending on experience
- 10% bonus and share options
- 33 days holiday including bank holidays
- Private medical, dental and life insurance
- Cycle-to-work scheme and an annual £2,000 learning budget
- Hybrid: two days a week in the Edinburgh office

Our commitment
Orbital Systems is committed to building a diverse team and welcomes applications from all backgrounds. If you need adjustments to the interview process, tell us and we will make them.

How to apply
Send a CV — no cover letter needed — through the link below. We reply to every applicant within ten working days.`,
  },
];

export const HARD_CVS: CvFixture[] = [
  {
    key: "senior-verbatim",
    field: "Software",
    note: "Senior engineer whose role bullets name the listing's stack verbatim. Must never read as adjacent-only.",
    text: `Priya Natarajan
Staff Platform Engineer · Edinburgh

EXPERIENCE

Staff Platform Engineer, Skyfield Networks — Feb 2018 to Present
- Run the production Kubernetes platform for 90 services across three AWS regions, including two major cluster upgrades with zero customer downtime.
- Own the Terraform estate (240 modules) and the CI-driven apply pipeline that gates every infrastructure change.
- Wrote the company's Java service framework used by 14 teams; still the maintainer.
- Introduced OpenTelemetry tracing and Prometheus alerting; cut mean time to detect from 41 to 9 minutes.
- Mentor four engineers and chair the platform RFC review.

Senior Software Engineer, Cobalt Payments — Aug 2013 to Jan 2018
- Built Java payment services handling 3M transactions a day on AWS.
- Led the move from EC2 to containers, then to Kubernetes, for the core ledger.

SKILLS
Java, Kotlin, Go, Kubernetes, AWS, Terraform, Prometheus, Grafana, OpenTelemetry, Kafka

EDUCATION
MEng Software Engineering, University of Edinburgh, 2013`,
  },
  {
    key: "contradictory",
    field: "Software",
    note: "Summary claims a decade; the dated roles add up to about three years.",
    text: `Jordan Reyes
Backend Engineer

SUMMARY
Backend engineer with over 10 years of Python experience building scalable systems.

EXPERIENCE

Backend Engineer, Nimbus Labs — Jan 2023 to Present
- Built REST APIs in Python (FastAPI) for the reporting product.
- Added PostgreSQL indexes that cut report generation from 40s to 6s.

Junior Developer, Fernhill Digital — Mar 2022 to Dec 2022
- Fixed bugs in a Django application.

SKILLS
Python, Django, FastAPI, PostgreSQL, Docker

EDUCATION
BSc Computing, Open University, 2021`,
  },
  {
    key: "malformed",
    field: "Software",
    note: "Extraction artefacts: hyphenation, stray bullets, tabs, no section headings.",
    text: `MARCO	BELLINI
software  engineer  •  milan
•	2020 - now	backend developer at Vela Soft-
ware. built go services and postgres sche-
mas for a logistics platform.
•	2018 - 2020	junior developer, Rosso Digital.
php, mysql, some javascript.
skills:	go, postgresql, docker, javascript, php
education:	laurea in informatica, politecnico di milano, 2018`,
  },
];
