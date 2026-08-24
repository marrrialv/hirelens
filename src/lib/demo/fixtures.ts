/**
 * Demo source documents.
 *
 * These are raw documents, not pre-baked results. The demo dataset is produced
 * by running them through the same parser and scoring engine a real upload
 * goes through — so what a visitor sees in demo mode is genuinely the product
 * working, and a regression in the engine shows up immediately in the demo.
 *
 * Alex Morgan is a fictional candidate. The CV is deliberately imperfect: a
 * couple of unquantified bullets, one skill claimed in the skills list but
 * never demonstrated in a role, and no explicit system-design evidence.
 */

export const DEMO_CV = `Alex Morgan
Senior Backend Engineer
New York, NY | alex.morgan@example.com | (555) 014-2288

SUMMARY
Backend engineer with six years building and operating high-throughput services.
Most recent work has been on payment and ledger systems where correctness matters
more than throughput.

EXPERIENCE

Senior Backend Engineer, Meridian Payments
March 2022 - Present
- Designed and built the settlement reconciliation service that processes 2.4M
  transactions per day, reducing unmatched settlement records by 71%.
- Led the migration of the core ledger from a single Postgres instance to a
  sharded setup across 8 nodes, completed with 4 minutes of total downtime.
- Cut p99 API latency on the payments read path from 840ms to 190ms by
  restructuring the query layer and introducing a read-through cache.
- Owned the on-call rotation for four services and rewrote the runbooks after a
  Sev-1 incident, which brought mean time to recovery from 47 to 12 minutes.
- Mentored three engineers, two of whom were promoted within eighteen months.

Backend Engineer, Northwind Logistics
July 2020 - February 2022
- Built internal REST APIs used by the dispatch and tracking products.
- Worked on the event pipeline that moved shipment updates between services.
- Responsible for the nightly batch reconciliation job.
- Migrated the deployment pipeline from Jenkins to GitHub Actions, cutting
  average build time from 22 to 6 minutes.

Software Engineer, Kestrel Analytics
August 2019 - June 2020
- Helped with the data ingestion service for customer analytics events.
- Implemented Python tooling for schema validation across ingestion sources.

SKILLS
Python, Go, PostgreSQL, Redis, AWS (EC2, RDS, S3, Lambda), Docker, Kubernetes,
Terraform, Kafka, REST APIs, gRPC, distributed systems, CI/CD

EDUCATION
B.S. Computer Science, Rutgers University, 2019

PROJECTS
- ledgerkit - an open-source double-entry ledger library in Go, used by a
  handful of small fintech teams.
`;

/**
 * A second listing for the same candidate.
 *
 * Deliberately a poorer fit than the Stripe role — a platform/infra listing
 * asking for Go, Kubernetes and observability against a CV built on Python and
 * payments. The comparison view is only useful if the two results actually
 * diverge, and a demo where everything scores well teaches nothing.
 */
export const DEMO_JOB_SECONDARY = `Staff Platform Engineer, Developer Infrastructure
Cloudflare
Austin, TX (Hybrid)

About the role
The platform team builds and operates the internal services every other
engineering team at Cloudflare depends on — deployment tooling, service
discovery, and the observability pipeline.

What you'll do
- Design and operate distributed systems that thousands of internal services
  depend on.
- Own the reliability of the observability pipeline, including on-call and
  incident response.
- Lead technical design reviews and mentor engineers across the organisation.
- Reduce the cost of shipping a new service for every team in the company.

Requirements
- 8+ years of professional software engineering experience.
- Deep production experience with Go.
- Strong system design skills, particularly around distributed systems and
  failure handling.
- Production experience operating Kubernetes at scale.
- Experience with observability tooling such as Prometheus or OpenTelemetry.
- Demonstrated technical leadership across multiple teams.

Nice to have
- Experience with Terraform and infrastructure as code.
- Familiarity with Kafka or comparable event streaming systems.
- Prior experience in developer tools or internal platform engineering.

Compensation
$215,000 - $285,000 depending on level and location.
`;

export const DEMO_JOB = `Senior Software Engineer, Payments Infrastructure
Stripe
New York, NY / Remote (US)

About the role
Our Payments Infrastructure teams build and operate the systems that move money
for millions of businesses. This role sits on the team responsible for the
services that authorise, capture and settle payments.

What you'll do
- Design and build high-throughput backend services that handle payment
  authorisation and settlement at global scale.
- Own services end to end, including on-call, incident response and the
  operational health of what you ship.
- Partner with product and infrastructure teams to design APIs that other
  engineers depend on for years.
- Improve the correctness and observability of money-movement paths, where
  errors are not acceptable.
- Mentor engineers on the team and raise the technical bar through design
  review.

Requirements
- 5+ years of professional backend engineering experience.
- Strong experience with Python or a comparable backend language.
- Demonstrated experience designing distributed systems that operate at scale.
- Strong system design skills, particularly around consistency, idempotency and
  failure handling.
- Experience with relational databases such as PostgreSQL, including schema
  design and query performance.
- Production experience with AWS or a comparable cloud provider.
- Bachelor's degree in Computer Science or equivalent practical experience.

Nice to have
- Experience with Kubernetes in production.
- Familiarity with Kafka or comparable event streaming systems.
- Prior experience in payments, financial infrastructure, or another
  correctness-critical domain.
- Experience with Go.

Compensation
$198,000 - $271,000 depending on level and location, plus equity.
`;
