/**
 * The ten ready-made videos, scene by scene.
 *
 * Each scene is a slide (the same types as the carousels in content.mjs). In
 * the video its parts rise in one after another, at a pace set by how much
 * there is to read. Bars grow, "strike" crosses a phrase out, and "typed"
 * types a line out letter by letter.
 *
 * Keep video scenes shorter than carousel slides: about 15 words each. People
 * read a video once, at the video's speed.
 *
 * Render with `node marketing/video.mjs` (or name slugs to render a few).
 */

const ANALYSIS_CTA = {
  type: "cta",
  grey: "Want to know what your CV is missing?",
  ink: "Paste the job and your CV.",
  body: "HireLens shows what your CV proves, what’s missing, and what to change.",
  pill: "Free to try · link in bio",
  shot: "analysis",
};

/*
 * The made-up CV and listing in the 30-second challenge (video 20). The three
 * flags are among what the HireLens engine reports for this pair: SQL and
 * Python only in the skills list, presenting findings missing, and "Helped
 * with weekly…" as a line that says nothing you owned. (It also suggests a
 * number on the dashboards line, which the video does not ask about.) Change the CV and
 * re-check it against the engine before changing the answers.
 */
const CHALLENGE_CARDS = [
  { label: "The job", heading: "Junior Data Analyst", lines: ["Must have: SQL and Python", "{{Presenting findings to stakeholders|3}}", "Building dashboards"] },
  {
    label: "The CV",
    heading: "Data Intern · 6 months",
    lines: [
      "• {{Helped with weekly sales reports|2}}",
      "• Built dashboards in Tableau for the sales team",
      "• Responsible for data cleaning",
      "Skills: {{SQL, Python|1}}, Excel, Tableau, Communication",
    ],
  },
];

/*
 * Case #002's made-up CV (video 21). Every figure the video attributes to
 * HireLens is real engine output for this CV against this listing:
 *
 *   Operations Analyst, Northgate Logistics (Manchester), requiring 2+ years
 *   in an operations or analyst role; process improvement with measurable
 *   results; reporting and analysis in Excel and SQL; managing senior
 *   stakeholders; supplier or vendor management.
 *
 *   Before: 47. "How it is written" 6/100 ("0% of your 4 achievement lines
 *   contain a measurable outcome"). Process improvement: missing. Supplier
 *   management: partial. Top fix: "Put a number on 'Supported the launch of a
 *   new supplier system.'" With only that line rewritten as below: 52, and
 *   supplier management becomes strong.
 *
 * Change the CV and re-run it through the engine before changing the numbers.
 */
const CASE_002_LINES = [
  "• Responsible for weekly reporting",
  "• Improved processes across the team",
  "• Supported the launch of a new supplier system",
  "• Worked closely with senior stakeholders",
];

const INTERVIEW_CTA = {
  type: "cta",
  grey: "Want to know what they’ll ask?",
  ink: "Paste the job listing.",
  body: "HireLens predicts the questions that job is most likely to ask.",
  pill: "Free to try · link in bio",
  shot: "interview",
};

export const VIDEOS = [
  {
    n: 1,
    slug: "goldman-three-rounds",
    tint: "sky",
    scenes: [
      { type: "cover", eyebrow: "Investment banking", grey: "The 3 rounds between you and", ink: "Goldman Sachs." },
      { type: "point", n: 1, title: "Online application", body: "Your CV and a few questions. Most applications end here." },
      { type: "point", n: 2, title: "Video interview or online test", body: "Often recorded, with nobody on the other end." },
      { type: "point", n: 3, title: "Superday", body: "Several interviews back to back, usually in one day.", note: "Steps change by programme, region and year." },
      { type: "statement", grey: "Everyone preps for round 3.", ink: "Round 1 decides if you get there." },
      { type: "checklist", title: "So your CV has to prove", items: ["You’re good with numbers", "You’re careful", "You work well in a team", "You actually follow markets"] },
      { ...ANALYSIS_CTA, grey: "Check your CV against the real listing.", ink: "Paste it in.", disclaimer: "Not affiliated with Goldman Sachs." },
    ],
  },
  {
    n: 2,
    slug: "jp-morgan-first-answer",
    tint: "lavender",
    scenes: [
      { type: "cover", eyebrow: "Banking interviews", grey: "Interviewing at J.P. Morgan?", ink: "Practise this answer first." },
      { type: "statement", grey: "It often comes first:", ink: "“Walk me through your CV.”" },
      { type: "point", n: 1, title: "Where you started", body: "One sentence." },
      { type: "point", n: 2, title: "What you’ve done", body: "Two or three things, each with a result." },
      { type: "point", n: 3, title: "Why this role is next", body: "Then stop talking." },
      { type: "statement", grey: "90 seconds, max.", ink: "Don’t read your CV back. Tell them why it leads here." },
      { ...INTERVIEW_CTA, grey: "Want every question for your role?", disclaimer: "Not affiliated with J.P. Morgan." },
    ],
  },
  {
    n: 3,
    slug: "interview-stress",
    tint: "pink",
    scenes: [
      { type: "cover", eyebrow: "Interview tomorrow", grey: "Can’t sleep before your interview?", ink: "Try this." },
      { type: "statement", grey: "Most interview nerves are", ink: "not knowing what they’ll ask." },
      { type: "checklist", title: "So write down 5 questions", items: ["Tell me about yourself", "Why this company?", "Why this role?", "Two from the job listing"] },
      { type: "point", title: "Give each one a real story.", body: "What happened. What you did. What changed." },
      { type: "point", title: "Say them out loud once.", body: "Then stop. You’re more ready than you were 10 minutes ago." },
      { type: "point", title: "10 minutes before:", body: "Two short breaths in through your nose. One long breath out." },
      { type: "statement", grey: "And remember:", ink: "they invited you." },
      INTERVIEW_CTA,
    ],
  },
  {
    n: 4,
    slug: "cv-points",
    tint: "mint",
    scenes: [
      { type: "cover", eyebrow: "Inside a CV score", grey: "Your degree is worth", ink: "5% of the score." },
      {
        type: "bars",
        title: "What each part is worth",
        bars: [
          { label: "Skills", value: 30 },
          { label: "Relevant experience", value: 25 },
          { label: "The work itself", value: 15 },
          { label: "Seniority", value: 10 },
          { label: "Industry", value: 10 },
          { label: "Education", value: 5, highlight: true },
          { label: "How it’s written", value: 5 },
        ],
        note: "The HireLens score, measured against one specific job.",
      },
      {
        type: "states",
        title: "The catch: one skill, three different scores.",
        rows: [
          { tone: "good", label: "Shown in a role", example: "“Built the forecast model in Excel”", credit: 1, creditLabel: "Full points" },
          { tone: "mid", label: "Only in your skills list", example: "“Skills: Excel”", credit: 0.35, creditLabel: "About a third" },
          { tone: "bad", label: "Not on your CV", example: "—", credit: 0, creditLabel: "Zero" },
        ],
      },
      { type: "statement", grey: "Only in a skills list?", ink: "Show where you used it. Nearly 3× the points." },
      { ...ANALYSIS_CTA, grey: "See your own breakdown.", body: "Every point comes with the reason behind it." },
    ],
  },
  {
    n: 5,
    slug: "three-phrases",
    tint: "lime",
    scenes: [
      { type: "cover", eyebrow: "CV tips", grey: "Delete these 3 phrases", ink: "from your CV tonight." },
      { type: "rewrite", kicker: "1 of 3", strike: true, beforeLabel: "Delete", afterLabel: "Write", before: "Responsible for…", after: "Cut month-end reporting from 8 days to 5", why: "Say what changed." },
      { type: "rewrite", kicker: "2 of 3", strike: true, beforeLabel: "Delete", afterLabel: "Write", before: "Helped with…", after: "Built the model the team used to compare 3 suppliers", why: "Say your part." },
      { type: "rewrite", kicker: "3 of 3", strike: true, beforeLabel: "Delete", afterLabel: "Write", before: "Passionate about…", after: "Write a weekly markets brief for 300 students", why: "Show what you did about it." },
      { type: "statement", grey: "Be honest:", ink: "which one is on your CV?" },
      ANALYSIS_CTA,
    ],
  },
  {
    n: 6,
    slug: "rewrite-with-me",
    tint: "lime",
    scenes: [
      { type: "cover", eyebrow: "Rewrite with me", grey: "“Responsible for social media.”", ink: "Let’s fix it." },
      { type: "typed", kicker: "The line", text: "Responsible for social media for the university society" },
      { type: "typed", kicker: "Step 1 · a real verb", text: "Ran the society’s Instagram" },
      { type: "typed", kicker: "Step 2 · what changed", text: "Grew the society’s Instagram from 800 to 3,200 followers" },
      { type: "typed", kicker: "Step 3 · how", text: "Grew the society’s Instagram from 800 to 3,200 followers in one term, by posting 3 reels a week" },
      { type: "statement", grey: "Use your own numbers.", ink: "Never make one up." },
      {
        ...ANALYSIS_CTA,
        grey: "Want this for every line?",
        ink: "HireLens rewrites your own lines.",
        body: "It suggests rewrites for each job, and never adds a fact you didn’t give it.",
        pill: "Check your CV free · rewrites on Plus",
      },
    ],
  },
  {
    n: 7,
    slug: "zero-interviews",
    tint: "peach",
    scenes: [
      { type: "cover", eyebrow: "Job hunting", grey: "100 applications.", ink: "Zero interviews. Here’s why." },
      { type: "point", n: 1, title: "Same CV everywhere.", body: "Every job asks for different things." },
      {
        type: "point",
        n: 2,
        title: "Skills listed, not shown.",
        examples: [
          { tone: "bad", text: "Skills: Excel" },
          { tone: "good", text: "Built the Excel model the team used for its forecast" },
        ],
      },
      {
        type: "point",
        n: 3,
        title: "Duties, not results.",
        examples: [
          { tone: "bad", text: "Responsible for social media" },
          { tone: "good", text: "Grew our Instagram from 800 to 3,200 followers" },
        ],
      },
      { type: "point", n: 4, title: "Their top requirement is buried.", body: "If it’s on page 2, it’s easy to miss." },
      { ...ANALYSIS_CTA, grey: "Check all four in seconds." },
    ],
  },
  {
    n: 8,
    slug: "tell-me-about-yourself",
    tint: "sky",
    scenes: [
      { type: "cover", eyebrow: "Interview prep", grey: "“Tell me about yourself.”", ink: "A 60‑second answer." },
      { type: "point", n: 1, title: "Now", body: "What you do or study, in one sentence." },
      { type: "point", n: 2, title: "Before", body: "Two things you’ve done that fit this job, each with a result." },
      { type: "point", n: 3, title: "Next", body: "Why this role is the obvious next step. Then stop." },
      {
        type: "point",
        title: "Like this:",
        examples: [
          {
            tone: "do",
            label: "Example",
            text: "“I’m a final-year economics student. Last summer I built the pricing model for a small online shop. I want to do that kind of analysis every day, which is why I applied.”",
          },
        ],
      },
      { type: "statement", grey: "Leave out your whole timeline.", ink: "They’ve already read your CV." },
      { ...INTERVIEW_CTA, grey: "Want the other questions they’ll ask?", ink: "Paste the listing." },
    ],
  },
  {
    n: 9,
    slug: "questions-to-ask",
    tint: "lavender",
    scenes: [
      { type: "cover", eyebrow: "End of the interview", grey: "“Any questions for us?”", ink: "Ask one of these." },
      {
        type: "list",
        title: "Questions that land well",
        items: [
          { label: "1", text: "What does a great first year look like in this team?" },
          { label: "2", text: "What is the team working on right now?" },
          { label: "3", text: "What do the people who do well here have in common?" },
          { label: "4", text: "What are the next steps, and when should I expect to hear?" },
        ],
      },
      { type: "statement", grey: "Save pay and holidays", ink: "for later rounds." },
      { type: "statement", grey: "And never say", ink: "“No, you’ve covered everything.”" },
      { ...INTERVIEW_CTA, grey: "Want to walk in prepared?", ink: "Paste the listing." },
    ],
  },
  {
    n: 10,
    slug: "no-experience",
    tint: "pink",
    scenes: [
      { type: "cover", eyebrow: "For students", grey: "No experience?", ink: "You have more than you think." },
      {
        type: "list",
        title: "All of these count",
        items: [
          { label: "Society", text: "a role, and what changed while you had it" },
          { label: "Part-time job", text: "customers, money, deadlines" },
          { label: "Project", text: "something you built, made or ran" },
          { label: "Competition", text: "a case comp, hackathon or challenge" },
        ],
      },
      {
        type: "point",
        title: "Write them like a job.",
        examples: [
          { tone: "bad", text: "Member of the marketing society" },
          { tone: "good", text: "Ran the society’s Instagram and grew it from 800 to 3,200 followers" },
        ],
      },
      { type: "statement", grey: "Nobody expects a student to have a career.", ink: "They look for proof you learn fast." },
      { ...ANALYSIS_CTA, grey: "Not sure what counts for a specific job?" },
    ],
  },

  /*
   * A story, and labelled as one: it opens with "Imagine this" (so even people
   * who scroll away early don't take it for a real person's result) and
   * closes with "The story is fictional. The app is real." The numbers add up
   * (61 rejected + 37 no reply + 2 interviews = 100). It makes no claim about
   * what happened after he changed his CV; the line it ends on is the point.
   */
  {
    n: 11,
    slug: "hundred-applications",
    tint: "peach",
    scenes: [
      { type: "cover", eyebrow: "Imagine this", grey: "He applied to 100 jobs. Got 2 interviews.", ink: "Then he changed ONE thing.", hold: 3.3 },
      {
        type: "counter",
        to: 100,
        label: "Applications sent",
        rows: ["Graduate Analyst", "Business Analyst Intern", "Junior Consultant", "Marketing Assistant", "Operations Graduate", "Finance Trainee"],
        stagger: 0.35,
        count: 3,
        hold: 0.6,
      },
      {
        type: "inbox",
        title: "Six weeks later",
        emails: [
          { from: "Recruiting Team", time: "2d", subject: "Your application", preview: "Thank you for your interest. Unfortunately, we…" },
          { from: "Talent Acquisition", time: "4d", subject: "Update on your application", preview: "After careful consideration, we have decided…" },
          { from: "Careers", time: "1w", subject: "Application status", preview: "We won’t be taking your application further…" },
          { from: "Graduate Recruitment", time: "2w", subject: "Your application", preview: "We received a very high number of applications…" },
        ],
        tally: [
          { tone: "bad", value: 61, label: "rejected" },
          { tone: "mid", value: 37, label: "no reply" },
          { tone: "good", value: 2, label: "interviews" },
        ],
        stagger: 0.4,
        hold: 1.8,
      },
      { type: "files", grey: "Then he looked at what he’d been sending.", count: 100, name: "CV.pdf", ink: "The same CV. All 100 times.", stagger: 0.4, hold: 1.5 },
      { type: "shot", kicker: "The one thing", title: "He checked his CV against one job, properly.", shot: "analysis", stagger: 0.4, hold: 2.2 },
      {
        type: "states",
        title: "What that job asked for",
        stagger: 0.45,
        hold: 2.4,
        rows: [
          { tone: "good", label: "Team leadership", example: "Shown in a role", credit: 1, creditLabel: "Strong" },
          { tone: "mid", label: "Financial modelling", example: "Claimed, never shown", credit: 0.35, creditLabel: "Partial" },
          { tone: "mid", label: "Excel", example: "Only in the skills list", credit: 0.35, creditLabel: "Partial" },
          { tone: "bad", label: "Client presentations", example: "Not on the CV at all", credit: 0, creditLabel: "Missing" },
        ],
      },
      {
        type: "rewrite",
        kicker: "What he changed",
        strike: true,
        before: "Helped with financial analysis",
        after: "Built the model the team used to compare 3 suppliers",
        why: "Same experience. Now the CV shows it.",
        stagger: 0.45,
        hold: 1.6,
      },
      { type: "statement", grey: "Maybe you don’t need 100 more applications.", ink: "Maybe you need to understand the ones you’re already sending.", stagger: 0.6, hold: 3 },
      {
        ...ANALYSIS_CTA,
        grey: "Start with one application.",
        shot: undefined,
        disclaimer: "The story is fictional. The app is real.",
        stagger: 0.45,
        hold: 2.6,
      },
    ],
  },

  /* ---- The second batch: from the content ideas list, 2 to 10 ---- */

  {
    n: 12,
    slug: "recruiter-pov",
    tint: "sky",
    scenes: [
      { type: "cover", eyebrow: "POV", grey: "You’re a recruiter. You have 300 CVs to review", ink: "before Friday.", hold: 3 },
      { type: "files", grey: "300 CVs.", count: 300, cols: 20, name: "CV", ink: "Let’s open three.", stagger: 0.4, hold: 1.2 },
      { type: "doc", kicker: "CV 1 of 300", cards: [{ label: "Profile", heading: "Candidate 1", lines: ["[[Hardworking, motivated team player]] with a passion for results."] }], hold: 1.4 },
      { type: "doc", kicker: "CV 2 of 300", cards: [{ label: "Experience", heading: "Candidate 2", lines: ["• [[Responsible for managing projects.]]"] }], hold: 1.4 },
      {
        type: "doc",
        kicker: "CV 3 of 300",
        cards: [{ tone: "good", label: "Experience", heading: "Candidate 3", lines: ["• [[Managed 12 projects across 4 departments, delivering a 17% reduction in costs.]]"] }],
        hold: 1.8,
      },
      { type: "statement", grey: "Pause.", ink: "Which one gave you something concrete to evaluate?", stagger: 0.6, hold: 2.2 },
      { type: "point", title: "Only CV 3 can be checked.", body: "How many projects. Where. What changed. The other two could describe anyone." },
      { type: "statement", grey: "Write your CV for the job you’re applying to,", ink: "not for every job in existence.", stagger: 0.6, hold: 2.6 },
      { ...ANALYSIS_CTA, grey: "Make yours the CV with something to check." },
    ],
  },
  {
    n: 13,
    slug: "graduate-story",
    tint: "pink",
    scenes: [
      { type: "cover", eyebrow: "Imagine this", grey: "She graduated top of her class.", ink: "Her CV still wasn’t getting interviews.", hold: 3.4 },
      {
        type: "list",
        title: "What she’d done",
        items: [
          { label: "Degree", text: "Economics, first-class honours" },
          { label: "Project", text: "A final-year pricing study" },
          { label: "Volunteering", text: "Two years at a food bank" },
          { label: "Internship", text: "Eight weeks in marketing" },
        ],
        stagger: 0.45,
        hold: 1.6,
      },
      {
        type: "doc",
        kicker: "What her CV said",
        cards: [{ heading: "Her CV", lines: ["Education: BSc Economics, First Class", "Skills: [[Communication, Teamwork, Excel, Research, Leadership]]"] }],
        note: "That was all.",
        hold: 1.8,
      },
      { type: "statement", grey: "Everything she’d actually done", ink: "was missing from the page.", stagger: 0.6, hold: 2 },
      {
        type: "rewrite",
        kicker: "Her project",
        strike: true,
        before: "Final-year project on pricing",
        after: "Surveyed 400 students and recommended new prices to a local café, which adopted two of them",
        why: "Now it shows research, analysis and a result.",
        stagger: 0.45,
        hold: 1.8,
      },
      {
        type: "rewrite",
        kicker: "Her volunteering",
        strike: true,
        before: "Volunteer, food bank",
        after: "Ran Saturday shifts at a food bank for two years, coordinating 12 volunteers",
        why: "That’s the leadership her skills list only claimed.",
        stagger: 0.45,
        hold: 1.8,
      },
      { type: "statement", grey: "Your first job might be closer than you think.", ink: "Start by showing what you’ve already done.", stagger: 0.6, hold: 3 },
      { ...ANALYSIS_CTA, grey: "See what your CV already proves.", disclaimer: "The story is fictional. The app is real." },
    ],
  },
  {
    n: 14,
    slug: "ai-said-yes",
    tint: "lavender",
    scenes: [
      { type: "cover", eyebrow: "AI vs the evidence", grey: "An AI might tell you you’re a perfect fit.", ink: "Here’s what it can miss.", hold: 3.2 },
      {
        type: "chat",
        kicker: "An illustrative chatbot reply",
        messages: [
          { who: "you", text: "Here’s my CV and the job listing. Am I a good fit?" },
          { who: "ai", typed: true, text: "Yes! You’re a great fit. Your experience with Python, AWS, Kubernetes and distributed systems lines up really well with this role." },
        ],
        hold: 1.8,
      },
      { type: "statement", grey: "Sounds great.", ink: "Now check each requirement against the CV.", stagger: 0.6, hold: 1.8 },
      {
        type: "states",
        title: "What the CV actually shows",
        rows: [
          { tone: "good", label: "Backend engineering, 5+ years", example: "Shown in a role", credit: 1, creditLabel: "Strong" },
          { tone: "mid", label: "AWS in production", example: "Only in the skills list", credit: 0.35, creditLabel: "Partial" },
          { tone: "mid", label: "Kubernetes", example: "Only in the skills list", credit: 0.35, creditLabel: "Partial" },
          { tone: "bad", label: "System design", example: "Not shown anywhere", credit: 0, creditLabel: "Missing" },
        ],
        note: "HireLens’s fictional demo CV, checked against a senior engineering listing.",
        stagger: 0.5,
        hold: 2.4,
      },
      { type: "shot", kicker: "The HireLens X-Ray", title: "Every requirement, checked against a line of the CV.", shot: "analysis", stagger: 0.4, hold: 2.2 },
      { type: "statement", grey: "Don’t just ask AI if you’re qualified.", ink: "Ask it to show you the evidence.", stagger: 0.6, hold: 2.8 },
      {
        ...ANALYSIS_CTA,
        grey: "See the evidence for your CV.",
        body: "HireLens checks every requirement against your CV and shows you the line that proves it, or says none does.",
      },
    ],
  },
  {
    n: 15,
    slug: "case-files-001",
    tint: "peach",
    /*
     * The CV is made up; every result is the real engine's for it, against a
     * listing asking for each of the twelve skills plus paid social. Strong:
     * Canva, Copywriting, Email marketing. The other nine: in the skills list
     * only. Paid social: missing. Score 45; with "Helped with campaigns"
     * replaced by the Google Ads line below, 53 and Google Ads is strong.
     */
    scenes: [
      { type: "cover", eyebrow: "HireLens Case Files", grey: "Case #001:", ink: "The candidate who listed 12 skills but proved only 3.", hold: 3.6 },
      {
        type: "doc",
        kicker: "Exhibit A · the CV",
        cards: [
          {
            heading: "Marketing Coordinator · 2 years",
            lines: [
              "• Ran email marketing to 4,000 subscribers, lifting open rates from 18% to 27%",
              "• Led copywriting for 60+ product pages, raising online sales by 12%",
              "• Designed 60+ social posts in Canva, growing followers by 900",
              "• Helped with campaigns",
              "• Worked with stakeholders",
              "Skills: SEO, Google Ads, Copywriting, Canva, Excel, Google Analytics, Email marketing, CRM, Budgeting, Photoshop, Public speaking, Project management",
            ],
          },
        ],
        hold: 2,
      },
      {
        type: "chips",
        kicker: "Exhibit B · the skills",
        title: "12 listed. 3 proved.",
        chips: [
          { text: "SEO" },
          { text: "Google Ads" },
          { text: "Copywriting", tone: "good" },
          { text: "Canva", tone: "good" },
          { text: "Excel" },
          { text: "Google Analytics" },
          { text: "Email marketing", tone: "good" },
          { text: "CRM" },
          { text: "Budgeting" },
          { text: "Photoshop" },
          { text: "Public speaking" },
          { text: "Project management" },
        ],
        hold: 2.2,
      },
      {
        type: "states",
        title: "The investigation: against the job listing",
        rows: [
          { tone: "good", label: "Email marketing", example: "Shown in a role", credit: 1, creditLabel: "Strong" },
          { tone: "mid", label: "Google Ads", example: "Listed, never shown", credit: 0.35, creditLabel: "Partial" },
          { tone: "mid", label: "Google Analytics", example: "Listed, never shown", credit: 0.35, creditLabel: "Partial" },
          { tone: "bad", label: "Paid social", example: "Not on the CV", credit: 0, creditLabel: "Missing" },
        ],
        note: "Real HireLens results for this made-up CV.",
        stagger: 0.5,
        hold: 2.2,
      },
      { type: "statement", grey: "The verdict:", ink: "3 skills proved. 9 only claimed.", stagger: 0.6, hold: 2 },
      {
        type: "rewrite",
        kicker: "The solution",
        strike: true,
        before: "Helped with campaigns",
        after: "Ran Google Ads for the spring sale on a £2,000 budget, bringing in 340 sign-ups",
        why: "Take a skill out of the list and into a line that proves it.",
        stagger: 0.45,
        hold: 1.8,
      },
      { type: "counter", kicker: "One line later", from: 45, to: 53, suffix: "%", label: "Google Ads: partial → strong", count: 1.4, hold: 3.2 },
      { type: "statement", grey: "Your CV might need", ink: "an investigation too.", stamp: "Case closed", stagger: 0.6, hold: 2.4 },
      { ...ANALYSIS_CTA, grey: "Open your own case.", shot: undefined, disclaimer: "The CV is made up. The scores are real HireLens results." },
    ],
  },
  {
    n: 16,
    slug: "job-description",
    tint: "mint",
    scenes: [
      { type: "cover", eyebrow: "Read it twice", grey: "This job description is secretly telling you", ink: "exactly what your CV needs to prove.", hold: 3.4 },
      {
        type: "doc",
        kicker: "An example listing",
        cards: [
          {
            heading: "Senior Marketing Manager",
            lines: [
              "We’re looking for someone with [[5+ years in B2B marketing]] who can [[run campaigns end to end]].",
              "You’ll [[own a £250k annual budget]], report on results using [[analytics]], and [[lead a team of three]].",
            ],
          },
        ],
        hold: 1.6,
      },
      {
        type: "list",
        title: "What your CV has to prove",
        items: [
          { label: "1", text: "5+ years of experience" },
          { label: "2", text: "Campaign management" },
          { label: "3", text: "Budget ownership" },
          { label: "4", text: "Analytics" },
          { label: "5", text: "Team leadership" },
        ],
        stagger: 0.4,
        hold: 1.4,
      },
      {
        type: "states",
        title: "One candidate’s CV",
        rows: [
          { tone: "good", label: "5+ years", example: "Six years, shown in roles", credit: 1, creditLabel: "Strong" },
          { tone: "good", label: "Campaign management", example: "Shown in a role", credit: 1, creditLabel: "Strong" },
          { tone: "bad", label: "Budget ownership", example: "Not on the CV", credit: 0, creditLabel: "Missing" },
          { tone: "mid", label: "Analytics", example: "Only in the skills list", credit: 0.35, creditLabel: "Partial" },
          { tone: "bad", label: "Team leadership", example: "Not on the CV", credit: 0, creditLabel: "Missing" },
        ],
        stagger: 0.45,
        hold: 2.4,
      },
      { type: "statement", grey: "Two out of five.", ink: "The other three were never written down.", stagger: 0.6, hold: 2.2 },
      { type: "statement", grey: "The job description isn’t just telling you what the company wants.", ink: "It’s telling you what your CV needs to prove.", stagger: 0.6, hold: 3 },
      { ...ANALYSIS_CTA, grey: "Read your next listing with HireLens.", body: "Paste it with your CV. HireLens lists every requirement and shows which ones your CV proves." },
    ],
  },
  {
    n: 17,
    slug: "job-hunt-feelings",
    tint: "sky",
    brandAtEnd: true, // an emotional video: the message first, HireLens only on the last scene
    scenes: [
      {
        type: "cover",
        eyebrow: "For anyone job hunting right now",
        grey: "The hardest part of job hunting isn’t writing your CV.",
        ink: "It’s slowly starting to believe you’re not good enough.",
        hold: 4.4,
      },
      {
        type: "inbox",
        title: "Another week",
        emails: [
          { from: "Recruiting Team", time: "Mon", subject: "Your application", preview: "Unfortunately, we won’t be moving forward…" },
          { from: "Talent Team", time: "Wed", subject: "Application update", preview: "After careful consideration, we have decided…" },
          { from: "Careers", time: "Fri", subject: "Thank you for applying", preview: "We received a very high number of applications…" },
        ],
        stagger: 0.6,
        hold: 2,
      },
      { type: "statement", grey: "After a while, you stop questioning your CV.", ink: "You start questioning yourself.", stagger: 0.8, hold: 2.6 },
      { type: "statement", grey: "But a rejection", ink: "doesn’t define your worth.", stagger: 0.8, hold: 2.4 },
      { type: "statement", grey: "And a CV that doesn’t show your experience", ink: "doesn’t mean you have none.", stagger: 0.8, hold: 2.6 },
      {
        type: "statement",
        grey: "Understand what your CV is communicating",
        ink: "before you judge yourself.",
        note: "HireLens · see what your CV is really saying · link in bio",
        stagger: 0.8,
        hold: 3.4,
      },
    ],
  },
  {
    n: 18,
    slug: "fifteen-minute-fix",
    tint: "lime",
    /*
     * Every number here is real: the HireLens scoring engine, run on the demo
     * CV (src/lib/demo/fixtures.ts, a fictional candidate) against the demo
     * listing. Its best fix of 15 minutes or less is "Move AWS out of your skills
     * list and into a role" (it also lists smaller 10-minute ones). It is
     * estimated at 2 points; making exactly that change to bullet 4 takes the
     * score from 72 to 73. "About 7 points of rewording" is the X-Ray's own line.
     */
    scenes: [
      { type: "cover", eyebrow: "Real product, real numbers", grey: "Can one 15‑minute change move your CV score?", ink: "We tried it.", hold: 3.2 },
      { type: "shot", kicker: "Before", title: "Our demo CV against a senior engineering job: 72%.", shot: "analysis", stagger: 0.4, hold: 2 },
      {
        type: "point",
        kicker: "The X-Ray’s best 15-minute fix",
        title: "Move AWS out of your skills list and into a role.",
        body: "AWS was only in the skills list. No job on the CV showed it. About 15 minutes of work.",
      },
      {
        type: "rewrite",
        kicker: "The change",
        strike: true,
        before: "Owned the on-call rotation for four services…",
        after: "Owned the on-call rotation for four services running on AWS (EC2, RDS, Lambda)…",
        why: "Only if it’s true. Name the services you actually used.",
        stagger: 0.45,
        hold: 1.8,
      },
      { type: "counter", kicker: "After", from: 72, to: 73, suffix: "%", label: "Same CV, one line changed", count: 1.2, hold: 3.4 },
      { type: "statement", grey: "AWS now counts as shown in a role.", ink: "And the X-Ray found about 7 points of rewording in total.", stagger: 0.6, hold: 2.4 },
      {
        type: "statement",
        grey: "Your CV doesn’t always need a complete rewrite.",
        ink: "Sometimes it needs the right improvements.",
        note: "A real HireLens scoring run on our fictional demo CV. Your result will depend on your CV and the job.",
        stagger: 0.6,
        hold: 3,
      },
      { ...ANALYSIS_CTA, grey: "Find your best quick fix.", body: "HireLens ranks the changes by how much each is worth and how long it takes." },
    ],
  },
  {
    n: 19,
    slug: "employer-message",
    tint: "lavender",
    scenes: [
      { type: "cover", eyebrow: "Before you apply", grey: "If your future employer could send you one message,", ink: "it would say this.", hold: 3.2 },
      {
        type: "email",
        title: "1 new message",
        subject: "Before you apply",
        body: ["Dear candidate,", "We don’t know that you’re bad at your job.", "We don’t know that you’re inexperienced.", "We only know what you’ve shown us."],
        hold: 1.6,
      },
      {
        type: "email",
        subject: "Before you apply",
        body: [
          "You say you can manage projects. Show us the projects.",
          "You say you understand data. Show us how you’ve used it.",
          "You say you can lead. Show us what you’ve led.",
        ],
        hold: 1.6,
      },
      { type: "statement", grey: "So please,", ink: "don’t make us guess.", stagger: 0.6, hold: 2.2 },
      { type: "statement", grey: "Make your experience", ink: "impossible to overlook.", stagger: 0.6, hold: 2.4 },
      { ...ANALYSIS_CTA, grey: "See what your CV is showing them." },
    ],
  },
  {
    n: 20,
    slug: "cv-challenge",
    tint: "sky",
    scenes: [
      { type: "cover", eyebrow: "Comment your score", grey: "You have 30 seconds to find out", ink: "why this CV isn’t getting interviews.", hold: 3.2 },
      { type: "doc", timer: 30, count: 30, cards: CHALLENGE_CARDS, stagger: 0.3, hold: 0.2 },
      { type: "doc", reveal: true, kicker: "Time’s up. Here’s what’s wrong.", cards: CHALLENGE_CARDS, stagger: 0.3, hold: 2 },
      {
        type: "states",
        title: "HireLens flags all three",
        rows: [
          { tone: "mid", label: "1 · SQL and Python", example: "Only in the skills list", credit: 0.35, creditLabel: "Partial" },
          { tone: "mid", label: "2 · “Helped with…”", example: "Says nothing you owned", credit: 0.35, creditLabel: "Vague" },
          { tone: "bad", label: "3 · Presenting findings", example: "Not on the CV at all", credit: 0, creditLabel: "Missing" },
        ],
        note: "A made-up CV, for playing along.",
        stagger: 0.5,
        hold: 2.4,
      },
      {
        ...ANALYSIS_CTA,
        grey: "How many did you catch?",
        ink: "Comment your score.",
        body: "Then try your own: paste a job and your CV into HireLens.",
      },
    ],
  },
  {
    n: 21,
    slug: "case-files-002",
    tint: "peach",
    scenes: [
      { type: "cover", eyebrow: "HireLens Case Files", grey: "Case #002:", ink: "The candidate who wrote “results-driven” and showed zero results.", hold: 3.8 },
      {
        type: "doc",
        kicker: "Exhibit A · the CV",
        cards: [{ heading: "Operations Analyst", lines: ["[[Results-driven analyst with a proven track record of success.]]", ...CASE_002_LINES] }],
        hold: 1.6,
      },
      {
        type: "doc",
        reveal: true,
        kicker: "Exhibit B · the claims",
        cards: [
          {
            heading: "Operations Analyst",
            lines: [
              "Results-driven analyst with a proven track record of success.",
              ...CASE_002_LINES.map((line, i) => `• {{${line.slice(2)}|${i + 1}}}`),
            ],
          },
        ],
        note: "Four claims. Not one says what changed.",
        stagger: 0.3,
        hold: 1.8,
      },
      {
        type: "states",
        title: "The investigation: against the listing",
        rows: [
          { tone: "bad", label: "Process improvement", example: "Asked for with measurable results. None shown.", credit: 0, creditLabel: "Missing" },
          { tone: "mid", label: "Supplier management", example: "Mentioned once, no outcome", credit: 0.35, creditLabel: "Partial" },
          { tone: "bad", label: "How it’s written", example: "0 of 4 lines show a measurable result", credit: 0.06, creditLabel: "6/100" },
        ],
        note: "Three of the real HireLens results for this made-up CV.",
        stagger: 0.5,
        hold: 2.4,
      },
      { type: "statement", grey: "The verdict: “results-driven.”", ink: "0 of 4 lines show a result.", stagger: 0.6, hold: 2 },
      {
        type: "rewrite",
        kicker: "The solution: HireLens’s top fix",
        strike: true,
        before: "Supported the launch of a new supplier system.",
        after: "Moved 40 suppliers onto a new ordering system in 6 weeks, cutting late orders by 25%.",
        why: "Put a real number on it: how many, how fast, what changed.",
        stagger: 0.45,
        hold: 1.8,
      },
      { type: "counter", kicker: "One line later", from: 47, to: 52, suffix: "%", label: "Supplier management: partial → strong", count: 1.4, hold: 3.2 },
      { type: "statement", grey: "“Results-driven” is a claim.", ink: "A number is a result.", stamp: "Case closed", stagger: 0.6, hold: 2.6 },
      /* No app screenshot here: its 72% belongs to the demo CV and would sit
         next to this case's real 47% → 52%. */
      { ...ANALYSIS_CTA, grey: "Open your own case.", shot: undefined, disclaimer: "The CV is made up. The scores are real HireLens results." },
    ],
  },
];
