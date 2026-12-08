/**
 * Full-length CV × listing pairs, for measuring what a meaning-based X-Ray
 * would cost and how long it would take.
 *
 * The labelled sets are one requirement against a short CV — right for
 * accuracy, wrong for cost, since a real X-Ray sends a whole CV and every
 * requirement of a real listing. These run to a one-page CV (265–360 words)
 * and a listing of 180–400 words, 10–20 requirement rows each. A two-page CV
 * roughly doubles the input tokens, which are the smaller part of the cost.
 * All invented.
 */

import { DEMO_CV, DEMO_JOB, DEMO_JOB_SECONDARY } from "../../src/lib/demo/fixtures";
import { HARD_CVS, HARD_LISTINGS } from "../../tests/fixtures/hard-cases";

export interface Pair {
  key: string;
  cv: string;
  listing: string;
}

const NURSE_CV = `Hannah Okafor
Registered Nurse (Adult) · Leeds · hannah.okafor@example.com

PROFILE
Adult nurse with seven years on acute medical and respiratory wards, the last three as a junior sister. I run shifts of up to 32 patients, teach students and newly qualified nurses, and have led two ward-level improvement projects on falls and discharge.

EXPERIENCE

Junior Sister (Band 6), Ward 24 Respiratory, St James's University Hospital — Mar 2023 to Present
- Lead the nursing team on a 32-bed respiratory ward on day and night shifts, coordinating six nurses and four healthcare assistants.
- Manage patients on non-invasive ventilation (CPAP and BiPAP), including set-up, titration with the medical team and escalation.
- Introduced a falls bundle with the physiotherapy team; inpatient falls fell from 11 to 4 a quarter over a year.
- Act as practice assessor for six student nurses a year and preceptor for newly qualified nurses.
- Completed 40 e-rostering cycles and covered the ward manager's absence for eight weeks in 2024.
- Investigated and wrote up three Datix incidents, presenting learning at the ward governance meeting.

Staff Nurse (Band 5), Ward 11 Acute Medicine, Leeds General Infirmary — Sep 2019 to Feb 2023
- Cared for up to eight acutely unwell patients a shift on a 28-bed admissions ward, including sepsis and diabetic ketoacidosis.
- Administered IV medications and blood transfusions and managed central lines after completing trust competencies.
- Took part in the discharge-to-assess pilot, cutting average length of stay for frail patients from 9 to 6 days.
- Link nurse for infection prevention: ran hand-hygiene audits monthly and kept compliance above 95%.

Healthcare Assistant, Ward 3, Pinderfields Hospital — Jun 2016 to Aug 2019
- Supported nurses with personal care, observations and mobility for 20 elderly patients a shift.
- Recorded NEWS2 observations and escalated deteriorating patients to the nurse in charge.

EDUCATION
BSc (Hons) Adult Nursing, University of Leeds, 2019
Mentorship and Practice Assessor course, Leeds Beckett University, 2023

CERTIFICATIONS
NMC Registered Nurse (Adult), PIN 19I1234E
Immediate Life Support (ILS), Resuscitation Council UK, renewed 2025
IV therapy and cannulation competencies

SKILLS
Non-invasive ventilation, Sepsis management, Tracheostomy care, E-rostering (Allocate), Datix, SystmOne, Teaching and assessing students
`;

const NURSE_JOB = `Ward Sister / Charge Nurse (Band 7) — Respiratory Medicine
Harrowgate & District NHS Foundation Trust — Harrogate, North Yorkshire
Full time, 37.5 hours · Permanent · £47,810 to £54,710 a year

About the role
Our 30-bed respiratory ward cares for patients with COPD, pneumonia, interstitial lung disease and those needing non-invasive ventilation. We are looking for a ward sister or charge nurse to lead the nursing team, manage the ward day to day, and keep improving the care our patients receive. You will be the ward's clinical leader and line manager, working closely with the matron, consultants and therapy teams.

Main responsibilities
- Lead and manage the ward nursing team of around 40 staff, including rostering, appraisals and sickness management.
- Hold the ward budget and manage staffing within it.
- Make sure every patient receives safe, effective, compassionate care, and act as a role model for clinical practice.
- Lead the ward's quality and safety work: falls, pressure ulcers, infection prevention and medicines safety.
- Investigate incidents and complaints, share learning and put actions in place.
- Support students, newly qualified nurses and staff on development programmes.
- Work with the matron on recruitment and retention.

Essential criteria
- Current NMC registration as an adult nurse
- Degree in nursing or equivalent experience
- Significant post-registration experience in acute medicine or respiratory care, including at Band 6
- Experience managing patients on non-invasive ventilation
- Experience leading a team and coordinating a ward
- Experience of line management, including appraisals and managing sickness absence
- Experience of e-rostering and safe staffing
- A track record of leading quality improvement on a ward
- Experience investigating incidents and complaints
- A mentorship or practice assessor qualification
- Excellent communication skills, written and spoken

Desirable criteria
- Leadership or management qualification
- Experience managing a ward budget
- Advanced respiratory skills, such as arterial blood gas sampling
- Experience in recruitment and retention initiatives

What we offer
- 27 days' annual leave rising with service, plus bank holidays
- NHS pension scheme
- A leadership development programme for new ward managers
- Flexible working and a supportive matron team

We welcome applications from everyone and particularly encourage applicants from groups under-represented in senior nursing roles.
`;

const MARKETER_CV = `Tom Reyes
Growth Marketing Lead · London · tom.reyes@example.com

PROFILE
B2B SaaS marketer with eight years across demand generation, lifecycle and paid acquisition. I build the funnel end to end, from paid search to onboarding emails, and I am happiest when I can measure what changed.

EXPERIENCE

Growth Marketing Lead, Ledgerline (accounting software for small firms) — Feb 2022 to Present
- Own a £1.4M annual acquisition budget across Google Ads, LinkedIn Ads and Capterra, and the team of three who run it.
- Rebuilt the trial-to-paid journey in HubSpot with product usage triggers; conversion rose from 11% to 17% in two quarters.
- Launched a partner programme with 60 accounting firms that now sources 22% of new revenue.
- Set up multi-touch attribution with the data team in Looker, ending the monthly argument about which channel works.
- Ran 48 landing-page and pricing-page A/B tests in VWO; 14 shipped as winners.
- Report pipeline and CAC payback to the leadership team every month.

Senior Demand Generation Manager, Plinth (HR software) — Mar 2019 to Jan 2022
- Grew marketing-sourced pipeline from £3M to £9M a year by building an always-on webinar and content programme.
- Managed paid search and paid social for the UK and Ireland with an agency, cutting cost per lead by 35%.
- Wrote and sent the monthly customer newsletter to 40,000 HR professionals.
- Worked with sales development on lead scoring and the hand-off SLA.

Marketing Executive, Fold Studio (creative agency) — Sep 2016 to Feb 2019
- Planned and posted social media content for 12 clients across Instagram, LinkedIn and Twitter.
- Organised four client events a year of up to 200 guests.

EDUCATION
BA (Hons) Economics, University of Bristol, 2016

CERTIFICATIONS
Google Ads Search Certification
HubSpot Inbound Marketing Certification

SKILLS
HubSpot, Salesforce, Google Ads, LinkedIn Ads, Looker, VWO, SQL (basic), Figma, Webflow
`;

const MARKETER_JOB = `Head of Demand Generation
Corvid Analytics — London (hybrid, 2 days in the office)

Corvid builds forecasting software for mid-market retailers. We have grown from 40 to 160 customers in two years and are hiring our first Head of Demand Generation to build a repeatable pipeline engine as we move up-market.

What you'll do
- Own the pipeline target with sales leadership and build the plan to hit it, quarter by quarter.
- Lead a team of four across paid media, content and marketing operations, and hire two more.
- Run paid search, paid social and review-site advertising, and decide where every pound goes.
- Build account-based marketing for our top 200 target accounts with the enterprise sales team.
- Own marketing automation and lifecycle: nurture programmes, lead scoring and the sales hand-off.
- Report on pipeline, CAC and payback to the executive team and the board.

What we're looking for
- 7+ years in B2B SaaS marketing, with at least 3 in demand generation
- A track record of growing marketing-sourced pipeline you can put numbers on
- Experience managing a paid media budget of £1M or more
- Experience leading and developing a marketing team
- Hands-on experience with HubSpot or Marketo
- Experience running account-based marketing programmes
- Strong grasp of attribution and funnel analytics
- Experience presenting to executive teams or boards
- Comfortable working closely with sales leadership

Nice to have
- Experience selling into retail or e-commerce companies
- SQL or experience with a BI tool such as Looker or Tableau
- Experience building a partner or referral channel

Why Corvid
- Equity in a company growing 2.5x a year
- 30 days' holiday and a learning budget of £1,500 a year
- A marketing team that has the budget and the data to do things properly
`;

const ACCOUNTANT_CV = `Daniel Marsh
Management Accountant (ACMA, CGMA) · Manchester · daniel.marsh@example.com

PROFILE
CIMA-qualified management accountant with six years in manufacturing and distribution. I run month-end, build the budget and forecasts, and turn the numbers into decisions for operational managers.

EXPERIENCE

Management Accountant, Holt Distribution Ltd (£85M turnover) — Apr 2022 to Present
- Run the month-end close for two entities to a working-day-five timetable, including accruals, prepayments and balance sheet reconciliations.
- Produce the monthly management pack and board report with commentary on margin, overheads and cash.
- Lead the annual budget for 14 cost centres and the quarterly reforecast, working with each budget holder.
- Built a branch profitability model in Excel and Power BI that led to the closure of two loss-making depots, saving £600k a year.
- Prepared the year-end file and was the main contact for the external auditors, closing the audit two weeks earlier than the prior year.
- Supervise one assistant accountant and review her reconciliations.

Assistant Management Accountant, Brayford Packaging — Sep 2019 to Mar 2022
- Prepared monthly variance analysis on standard costs for three production lines.
- Ran stock counts and reconciled inventory to the ledger, cutting write-offs by £120k.
- Posted journals and processed intercompany recharges in Sage 200.

Finance Assistant, Brayford Packaging — Jul 2018 to Aug 2019
- Processed 600 purchase invoices a month and ran the weekly payment run.

EDUCATION
BSc (Hons) Accounting and Finance, Manchester Metropolitan University, 2018

CERTIFICATIONS
CIMA — Chartered Management Accountant (ACMA, CGMA), 2022

SKILLS
Sage 200, Excel (advanced), Power BI, Microsoft Dynamics 365 (basic), budgeting, forecasting, variance analysis
`;

const ACCOUNTANT_JOB = `Senior Management Accountant
Penrose Foods Group — Stockport (hybrid)
£55,000 – £62,000 + bonus

About us
Penrose Foods makes chilled ready meals for UK supermarkets from three sites, with turnover of £140M. Our finance team of 18 is moving to a new ERP and we need a senior management accountant to lead management reporting through the change.

The role
- Lead the month-end close for the manufacturing division and review the work of two management accountants.
- Produce the monthly management accounts and board pack, explaining performance against budget and forecast.
- Own standard costing and product profitability, working with operations and procurement.
- Lead the annual budget and rolling forecasts for the division.
- Support the ERP implementation (SAP S/4HANA), designing the cost-centre structure and reporting.
- Act as finance business partner to the site operations directors.

About you
- Qualified accountant (CIMA, ACCA or ACA)
- At least 4 years' post-qualification experience
- Manufacturing or FMCG experience, including standard costing
- Experience leading month-end close and producing board-level management accounts
- Experience managing or supervising accountants
- Strong budgeting and forecasting experience
- Advanced Excel
- Experience with SAP or another large ERP system
- Experience partnering with non-finance managers and influencing decisions

Desirable
- Experience of an ERP implementation
- Power BI or similar reporting tools
- Experience in the food industry

Benefits
- Up to 10% annual bonus
- 25 days' holiday plus bank holidays
- Study support for further qualifications
`;

export const PAIRS: Pair[] = [
  { key: "nurse-band7", cv: NURSE_CV, listing: NURSE_JOB },
  { key: "marketing-head", cv: MARKETER_CV, listing: MARKETER_JOB },
  { key: "finance-senior", cv: ACCOUNTANT_CV, listing: ACCOUNTANT_JOB },
  { key: "demo-stripe", cv: DEMO_CV, listing: DEMO_JOB },
  { key: "demo-cloudflare", cv: DEMO_CV, listing: DEMO_JOB_SECONDARY },
  {
    key: "engineering-long",
    cv: HARD_CVS.find((c) => c.key === "senior-verbatim")!.text,
    listing: HARD_LISTINGS.find((l) => l.key === "long-listing")!.text,
  },
];
