/**
 * Cases for the analysis-quality suite: one job ad and one CV each, chosen
 * to probe a single property of the engine across trades the other
 * fixtures under-represent — finance, consulting, marketing, operations,
 * product and engineering.
 *
 * Each case names the property it exists for. The CVs are invented people;
 * nothing here is real data.
 */

export interface QualityCase {
  key: string;
  trade: string;
  probes: string;
  job: string;
  cv: string;
}

export const QUALITY_CASES: QualityCase[] = [
  {
    key: "finance-missing-qualification",
    trade: "Finance",
    probes: "a mandatory qualification the CV does not hold; benefits that must not become requirements",
    job: `Financial Analyst, Corporate FP&A
Harbourline Group · London

About the role
You will own the monthly forecast and budget process for two business units.

Requirements
- 3+ years of experience in financial planning and analysis
- Advanced Excel and financial modelling
- Experience with Anaplan or Adaptive Insights
- ACCA, CIMA or CFA qualification required

Nice to have
- SQL

What we offer
- Private healthcare and a 10% annual bonus
- 28 days holiday plus bank holidays
- Hybrid working, two days in the office`,
    cv: `Priya Natarajan
Financial Analyst
London | priya.n@example.com

EXPERIENCE
Financial Analyst, Northgate Retail
2021 - Present
- Built the monthly forecast model in Excel for six regional business units.
- Ran the annual budget cycle with fourteen budget holders and consolidated the results.
- Wrote SQL queries against the sales warehouse to reconcile revenue by store.

Finance Assistant, Northgate Retail
2019 - 2021
- Prepared month-end accruals and variance commentary for the finance director.

SKILLS
Excel, Financial modelling, SQL, Power BI, Budgeting

EDUCATION
BSc Economics, University of Leeds, 2019`,
  },
  {
    key: "consulting-nice-to-have",
    trade: "Consulting",
    probes: "a preferred qualification must stay preferred; stakeholder presenting is shown in a role",
    job: `Management Consultant
Arden Partners · Manchester

Requirements
- Strong structured problem solving
- Experience presenting recommendations to senior stakeholders
- Proficiency in PowerPoint and Excel
- 2+ years in consulting, strategy or operations

Preferred
- MBA

Benefits
- Pension matched up to 6% and a cycle-to-work scheme`,
    cv: `Tom Okafor
Operations Analyst
Manchester | tom.okafor@example.com

EXPERIENCE
Operations Analyst, Fernhill Logistics
2021 - Present
- Presented recommendations to the operations director and two regional heads every month.
- Built PowerPoint packs and Excel models to compare warehouse layouts.
- Broke down late-delivery causes into a driver tree and cut repeat issues.

SKILLS
Excel, PowerPoint, Problem solving, Stakeholder management

EDUCATION
BA Geography, University of Manchester, 2020`,
  },
  {
    key: "marketing-listed-not-shown",
    trade: "Marketing",
    probes: "skills only in the skills list must read as listed-not-shown, never as proven",
    job: `Content Marketing Manager
Brightloop · Remote (UK)

Requirements
- Hands-on SEO experience
- Experience running campaigns in HubSpot
- Content strategy for a B2B audience
- Excellent writing and editing

Nice to have
- Experience with Google Analytics`,
    cv: `Sara Lindqvist
Marketing Executive
Bristol | sara.l@example.com

EXPERIENCE
Marketing Executive, Corvid Events
2020 - Present
- Ran the social media calendar across three channels and grew followers.
- Organised two trade-show stands a year and wrote the event copy.
- Edited the monthly customer newsletter.

SKILLS
SEO, HubSpot, Content strategy, Copywriting, Canva`,
  },
  {
    key: "operations-overlapping",
    trade: "Operations",
    probes: "duplicate and overlapping requirements must be read once",
    job: `Operations Manager
Kestrel Foods · Leeds

Requirements
- Experience managing vendors
- Vendor management experience in food or retail
- Strong Excel skills
- Advanced Excel, including pivot tables
- Experience leading a team of 10 or more

Benefits
- Free lunch and a company car`,
    cv: `Dan Hughes
Operations Lead
Leeds | dan.hughes@example.com

EXPERIENCE
Operations Lead, Meadow Grocers
2018 - Present
- Managed twelve vendors and renegotiated delivery slots to cut waste.
- Led a team of fourteen warehouse staff across two shifts.
- Built Excel pivot-table reports for weekly stock planning.

SKILLS
Vendor management, Excel, Team leadership, Scheduling`,
  },
  {
    key: "product-transferable",
    trade: "Product",
    probes: "transferable experience must be recognised, not reported as missing",
    job: `Product Manager
Lumen Health · London

Requirements
- Experience running user research and product discovery
- Writing clear product requirements for engineering teams
- Prioritising a roadmap with engineering and design
- Comfort with data to make decisions

Nice to have
- SQL`,
    cv: `Amara Bello
Business Analyst
London | amara.b@example.com

EXPERIENCE
Business Analyst, Westbridge Insurance
2019 - Present
- Ran user research interviews with claims handlers to find where the claims tool slowed them down.
- Wrote requirements documents that the engineering team built the new claims flow from.
- Prioritised the backlog each sprint with the engineering lead and the designer.
- Used SQL and Excel to size each problem before it went on the roadmap.

SKILLS
User research, Requirements, SQL, Excel, Jira`,
  },
  {
    key: "engineering-senior-weak-wording",
    trade: "Engineering",
    probes: "a senior candidate for a senior role is not marked down; weak wording is fixed without invented facts",
    job: `Senior Backend Engineer
Corvex · Berlin

Requirements
- 7+ years of professional software engineering
- Strong Go experience
- Running services on Kubernetes
- Distributed systems design

Nice to have
- Kafka`,
    cv: `Lena Fischer
Senior Software Engineer
Berlin | lena.f@example.com

EXPERIENCE
Senior Software Engineer, Halden Systems
2018 - Present
- Worked on the Kubernetes migration for our Go services.
- Helped with the design of the distributed job scheduler.
- Responsible for the on-call rotation for the payments services.

Software Engineer, Brightwave
2014 - 2018
- Wrote Go services for the order pipeline and their Kafka consumers.

SKILLS
Go, Kubernetes, Kafka, PostgreSQL, Distributed systems`,
  },
  {
    key: "conflicting-years",
    trade: "Data",
    probes: "an ad that contradicts itself on years must not crash or invent a figure",
    job: `Data Analyst
Pellow & Co · Edinburgh

We are looking for someone with 2+ years of experience.

Requirements
- 5+ years of experience in data analysis
- SQL and Python
- Dashboards in Tableau or Power BI`,
    cv: `Iain Ross
Data Analyst
Edinburgh | iain.ross@example.com

EXPERIENCE
Data Analyst, Clyde Energy
2021 - Present
- Built Power BI dashboards for the trading desk from SQL views.
- Automated the weekly load forecast in Python.

SKILLS
SQL, Python, Power BI, Excel`,
  },
];
