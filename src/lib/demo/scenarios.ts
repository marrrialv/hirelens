import "server-only";
import type { AnalysisResult } from "@/lib/types";
import { parseCv } from "@/lib/parsing/cv-parser";
import { runAnalysis } from "@/lib/analysis/run";
import { triage, type Triage } from "@/lib/analysis/triage";

/**
 * Four sample people, four real listings, four real analyses.
 *
 * The landing page shows what the engine says about a nurse, a platform
 * engineer, a maths teacher and a content marketer. The CVs are written by us — the people are not
 * real and the page says so — but nothing about the *results* is written by
 * hand: each is produced by the same pipeline as a signed-in analysis, with the
 * model switched off so the page is deterministic and builds without a key.
 * The same texts live in the evaluation corpus, so a change to the engine that
 * moves these numbers is a change the tests see.
 */

export interface Scenario {
  id: string;
  field: string;
  cvText: string;
  listingText: string;
}

export const SCENARIOS: Scenario[] = [
  {
    id: "nurse",
    field: "Nursing",
    cvText: `Grace Abara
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
    listingText: `Registered Nurse — Cardiology Ward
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
    id: "platform",
    field: "Software",
    cvText: `Priya Natarajan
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
    listingText: `Senior Platform Engineer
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
  {
    id: "teacher",
    field: "Education",
    cvText: `Tom Ellery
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
    listingText: `Job title: Secondary Mathematics Teacher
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
    id: "marketer",
    field: "Marketing",
    cvText: `Leila Marsh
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
    listingText: `Senior Content Marketing Manager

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
];

export interface ScenarioAnalysis {
  scenario: Scenario;
  name: string;
  years: number;
  result: AnalysisResult;
  triage: Triage;
}

/**
 * One person's search: the platform engineer above against three listings.
 *
 * The landing page's "one screen" section shows a dashboard, a pipeline and
 * an inbox for one candidate, and a dashboard with one application on it
 * is not a dashboard. So the same CV is scored against the Orbital Systems
 * listing and two more from the test corpus, and each gets a tracker stage
 * — the only thing here that is typed, because a stage is a fact about the
 * search, not about the listing.
 */
export interface SampleApplication {
  id: string;
  stage: "saved" | "preparing" | "applied" | "assessment" | "interview";
  listingText: string;
}

export const SAMPLE_SEARCH: SampleApplication[] = [
  { id: "orbital", stage: "interview", listingText: SCENARIOS[1].listingText },
  { id: "meridian", stage: "applied", listingText: `Senior Backend Engineer - Meridian Robotics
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
- Terraform` },
  { id: "halewood", stage: "saved", listingText: `Senior Backend Engineer - Halewood Diagnostics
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
- Terraform` },
];

export interface SampleSearchRow extends SampleApplication {
  result: AnalysisResult;
  triage: Triage;
}

let searchCache: Promise<{ name: string; rows: SampleSearchRow[] }> | null = null;

export function getSampleSearch(): Promise<{ name: string; rows: SampleSearchRow[] }> {
  searchCache ??= (async () => {
    const cv = parseCv(SCENARIOS[1].cvText, "platform.txt");
    const rows = await Promise.all(
      SAMPLE_SEARCH.map(async (application) => {
        const result = await runAnalysis({
          id: `search-${application.id}`,
          userId: "scenario",
          cv,
          jobText: application.listingText,
          sourceUrl: null,
          useModel: false,
        });
        return { ...application, result, triage: triage(result) };
      }),
    );
    return { name: cv.name ?? "Sample candidate", rows };
  })();
  return searchCache;
}

let cached: Promise<ScenarioAnalysis[]> | null = null;

export function getScenarioAnalyses(): Promise<ScenarioAnalysis[]> {
  cached ??= Promise.all(
    SCENARIOS.map(async (scenario) => {
      const cv = parseCv(scenario.cvText, `${scenario.id}.txt`);
      const result = await runAnalysis({
        id: `scenario-${scenario.id}`,
        userId: "scenario",
        cv,
        jobText: scenario.listingText,
        sourceUrl: null,
        useModel: false,
      });
      return { scenario, name: cv.name ?? "Sample candidate", years: cv.totalYears, result, triage: triage(result) };
    }),
  );
  return cached;
}
