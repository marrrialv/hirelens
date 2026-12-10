/**
 * Every word on every carousel slide and video cover.
 *
 * Edit the text here, then run `node marketing/render.mjs` (or
 * `node marketing/render.mjs cv-points` for one carousel). The slides re-fit
 * their type automatically, and the renderer warns if a slide still overflows.
 *
 * Inline formatting: **bold** makes text near-black and heavier;
 * __text__ paints it in the carousel's accent colour.
 *
 * Accuracy: anything said about HireLens has to match the product (weights in
 * src/lib/scoring/weights.ts, plans in src/lib/pricing.ts). Anything said about
 * an employer is kept to what is public and stable, with a note telling the
 * reader to check. Example CV lines are illustrative and say so.
 */

/**
 * The look of every slide: "soft", "blue", "night", "paper" or "poster"
 * (defined in render.mjs). `node marketing/render.mjs --styles` shows the
 * others side by side.
 */
export const STYLE = "soft";

export const CAROUSELS = [
  /* ------------------------------------------------------------------ */
  {
    slug: "not-getting-interviews",
    tint: "peach",
    slides: [
      {
        type: "cover",
        eyebrow: "If you’re applying right now",
        grey: "Sent 100 applications and heard nothing back?",
        ink: "Your CV might be the reason.",
        sub: "4 things to check before you send the next one.",
      },
      {
        type: "statement",
        grey: "There’s no such thing as a strong CV.",
        ink: "Only a strong CV for this job.",
      },
      {
        type: "point",
        n: 1,
        title: "You send the same CV everywhere.",
        body: "Every listing asks for different things. One version can’t prove all of them, so it proves none of them well.",
        examples: [
          { tone: "do", label: "Do this", text: "Before you apply, copy the job’s top 5 requirements and find each one on your CV." },
        ],
      },
      {
        type: "point",
        n: 2,
        title: "Your skills are listed, not shown.",
        body: "“Excel” in a skills box is a claim. A line that says what you built with it is proof.",
        examples: [
          { tone: "bad", text: "Skills: Excel, Python, SQL" },
          { tone: "good", text: "Built the Excel model the team used for its monthly forecast" },
        ],
      },
      {
        type: "point",
        n: 3,
        title: "You describe duties, not results.",
        body: "“Responsible for” tells them your job description. They want to know what changed because you were there.",
        examples: [
          { tone: "bad", text: "Responsible for the society’s social media" },
          { tone: "good", text: "Grew the society’s Instagram from 800 to 3,200 followers in one term" },
        ],
      },
      {
        type: "point",
        n: 4,
        title: "Their top requirement is buried.",
        body: "If the first thing the job asks for only shows up on page 2, it’s easy to miss. Put the proof for it in your most recent role, near the top.",
      },
      {
        type: "checklist",
        title: "The 60-second check before you hit send",
        items: [
          "I know the job’s top 5 requirements",
          "Each one is **shown in a role**, not just listed",
          "Every line says **what changed**",
          "The most important one is **on page 1**",
        ],
      },
      {
        type: "cta",
        grey: "Want to know what your CV is missing for one specific job?",
        ink: "Paste the job and your CV.",
        body: "HireLens shows what your CV proves, what’s missing, and what to change before you send it.",
        pill: "Free to try · link in bio",
        shot: "analysis",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "cv-points",
    tint: "mint",
    slides: [
      {
        type: "cover",
        eyebrow: "Inside a CV score",
        grey: "Your degree is worth 5% of the score.",
        ink: "Here’s where the other 95% comes from.",
        sub: "We built a CV scorer. These are its real weights.",
      },
      {
        type: "bars",
        title: "What each part of your CV is worth",
        bars: [
          { label: "Skills", value: 30 },
          { label: "Relevant experience", value: 25 },
          { label: "The work itself", value: 15 },
          { label: "Seniority", value: 10 },
          { label: "Industry", value: 10 },
          { label: "Education", value: 5, highlight: true },
          { label: "How it’s written", value: 5 },
        ],
        note: "The HireLens score, always measured against one specific job. Education only counts when the job asks for it.",
      },
      {
        type: "states",
        title: "Skills are 30%. But the same skill can earn three different amounts.",
        rows: [
          { tone: "good", label: "Shown in a role", example: "“Built the forecast model in Excel”", credit: 1, creditLabel: "Full points" },
          { tone: "mid", label: "Only in your skills list", example: "“Skills: Excel”", credit: 0.35, creditLabel: "About a third" },
          { tone: "bad", label: "Not on your CV", example: "—", credit: 0, creditLabel: "Zero" },
        ],
        note: "Same skill, nearly 3× the points, just by showing where you used it.",
      },
      {
        type: "point",
        kicker: "Rule 2",
        title: "Required beats “nice to have”.",
        body: "A skill the job lists as **required** counts **2.5× more** than one it lists as preferred. Cover every required one before you polish the extras.",
      },
      {
        type: "point",
        kicker: "Rule 3",
        title: "Only relevant experience counts.",
        body: "Years in an unrelated job don’t add up the same as time doing this kind of work. Make the relevance obvious in your job titles and first bullet points.",
      },
      {
        type: "point",
        kicker: "Rule 4",
        title: "Say you’ve done their job before, in their words.",
        body: "15% is about overlap with what the role is responsible for. If the listing says “build financial models” and you have, write it that way.",
      },
      {
        type: "point",
        kicker: "Rule 5",
        title: "How it’s written is only 5%…",
        body: "…but it decides how much of the other 95% you get. A vague line can’t prove a skill. A specific one can.",
        examples: [
          { tone: "bad", text: "Helped with financial analysis" },
          { tone: "good", text: "Built the model the team used to compare 3 suppliers" },
        ],
      },
      {
        type: "cta",
        grey: "Want to see your own score for a real job?",
        ink: "Paste the job and your CV.",
        body: "You get the score in seconds, the reason behind every point, and how many points rewording could win back.",
        pill: "Free to try · link in bio",
        shot: "analysis",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "goldman-sachs-cv",
    tint: "sky",
    slides: [
      {
        type: "cover",
        eyebrow: "Save this before you apply",
        grey: "Applying to Goldman Sachs?",
        ink: "Your CV has 4 jobs to do.",
      },
      {
        type: "flow",
        title: "How it usually works",
        steps: [
          { title: "Online application", body: "Your CV, a few questions, sometimes a cover letter." },
          { title: "Video interview or online test", body: "Often recorded, with nobody on the other end." },
          { title: "Superday", body: "Several interviews back to back, usually in one day." },
        ],
        note: "Steps change by programme, region and year. Check the careers page for yours.",
      },
      {
        type: "statement",
        grey: "Your CV gets the shortest look of all.",
        ink: "In one study, a recruiter’s first look averaged 7.4 seconds.",
        note: "Ladders eye-tracking study, 2018. It wasn’t about any one bank.",
      },
      {
        type: "point",
        n: 1,
        title: "Prove you’re good with numbers.",
        body: "“Strong analytical skills” proves nothing. Show a number you worked out, and what it changed.",
        examples: [
          { tone: "bad", text: "Strong analytical skills" },
          { tone: "good", text: "Built a DCF for our investment society’s pitch; the fund took the position" },
        ],
      },
      {
        type: "point",
        n: 2,
        title: "Prove you’re careful.",
        body: "Attention to detail is on almost every analyst listing. Show work where a mistake would have cost something.",
        examples: [
          { tone: "bad", text: "Detail-oriented" },
          { tone: "good", text: "Reconciled 2,000 transactions a month in my internship, with no errors found at audit" },
        ],
      },
      {
        type: "point",
        n: 3,
        title: "Prove you work well in a team.",
        body: "Deals are run by small teams under pressure. Show the team, your part in it, and how it ended.",
        examples: [
          { tone: "bad", text: "Team player" },
          { tone: "good", text: "Led a 4-person team in a case competition; we placed 2nd of 40" },
        ],
      },
      {
        type: "point",
        n: 4,
        title: "Prove you actually follow markets.",
        body: "“Passionate about finance” is on half these CVs. Show what you did about it.",
        examples: [
          { tone: "bad", text: "Passionate about financial markets" },
          { tone: "good", text: "Write a weekly markets brief for 300 students in the finance society" },
        ],
      },
      {
        type: "statement",
        grey: "The rule:",
        ink: "if a line could be on anyone’s CV, it isn’t helping yours.",
        note: "The examples are illustrative. Use your own real numbers.",
      },
      {
        type: "cta",
        grey: "Got the listing open?",
        ink: "Check your CV against it.",
        body: "Paste the listing and your CV. HireLens shows which requirements your CV proves, which it doesn’t, and what to change.",
        pill: "Free to try · link in bio",
        shot: "analysis",
        disclaimer: "Not affiliated with Goldman Sachs.",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "jp-morgan-interview",
    tint: "lavender",
    slides: [
      {
        type: "cover",
        eyebrow: "Banking interviews",
        grey: "Interview at J.P. Morgan coming up?",
        ink: "Prepare these 6 questions first.",
      },
      {
        type: "question",
        n: 1,
        q: "“Walk me through your CV.”",
        checking: "Can you tell a clear story in 90 seconds?",
        answer: "Three beats: where you started, what you did, why this role is next. End on the role, not your hobbies.",
      },
      {
        type: "question",
        n: 2,
        q: "“Why banking?”",
        checking: "Is this a real choice, or a default?",
        answer: "One real moment that pulled you in, then what you’ve done since: a course, a society, an internship. Skip “fast-paced environment”.",
      },
      {
        type: "question",
        n: 3,
        q: "“Why J.P. Morgan and not another bank?”",
        checking: "Did you do your research?",
        answer: "Name something specific (a business, a recent deal, a part of the programme) and connect it to you. Praise anyone could give doesn’t count.",
      },
      {
        type: "question",
        n: 4,
        q: "“Tell me about a time you worked under pressure.”",
        checking: "What do you actually do when it gets hard?",
        answer: "The situation in one line, what you did in three, the result in one. Say “I”, not “we”.",
      },
      {
        type: "question",
        n: 5,
        q: "A technical question.",
        checking: "Do you know the basics cold?",
        answer: "For most front-office roles, expect “walk me through the three financial statements” or “how would you value a company?”. If you don’t know, say how you’d find out. Don’t guess.",
      },
      {
        type: "question",
        n: 6,
        q: "“Any questions for us?”",
        checking: "Are you curious about the actual work?",
        answer: "Always have two. Ask about the team’s work or what first-years learn fastest. Save pay and holidays for later.",
      },
      {
        type: "statement",
        grey: "Then say every answer out loud.",
        ink: "Answers that sound fine in your head fall apart when you speak them.",
      },
      {
        type: "cta",
        grey: "Not sure what they’ll ask for your role?",
        ink: "Paste the listing.",
        body: "HireLens predicts the questions that job is most likely to ask. Free: your top 5. Pro: practise them out loud and get feedback on every answer.",
        pill: "Free to try · link in bio",
        shot: "interview",
        disclaimer: "Not affiliated with J.P. Morgan.",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "interview-stress",
    tint: "pink",
    slides: [
      {
        type: "cover",
        eyebrow: "Read this the night before",
        grey: "Stressed before your interview?",
        ink: "Most of it is not knowing what they’ll ask.",
        sub: "So shrink the unknown. 5 steps.",
      },
      {
        type: "point",
        n: 1,
        title: "Write down the 5 questions you’re most likely to get.",
        body: "Start with the classics: tell me about yourself, why this company, why this role. Then add two from the listing itself. **Its top requirements become its questions.**",
      },
      {
        type: "point",
        n: 2,
        title: "Give each one a story, not a script.",
        body: "What was happening, what you did, what changed. 60 to 90 seconds. Memorised scripts crack at the first follow-up. Stories don’t.",
      },
      {
        type: "point",
        n: 3,
        title: "Say them out loud. Twice.",
        body: "Record yourself on your phone. You’ll hear the rambling bits straight away, and the second take is always better than the first.",
      },
      {
        type: "point",
        n: 4,
        title: "Have your “I don’t know” ready.",
        body: "Prepare the sentence now, so the hard question can’t freeze you:",
        examples: [
          { tone: "do", label: "Say", text: "“I haven’t done that exact thing. Here’s the closest thing I have done.”" },
        ],
      },
      {
        type: "point",
        n: 5,
        title: "10 minutes before: breathe out longer than you breathe in.",
        body: "Two short breaths in through your nose, then one long, slow breath out. Repeat for a minute. It’s one of the quickest ways to slow yourself down.",
      },
      {
        type: "statement",
        grey: "And remember:",
        ink: "they invited you. Your CV already got you in the room.",
      },
      {
        type: "cta",
        grey: "Want to know what they’ll ask?",
        ink: "Paste the job listing.",
        body: "HireLens predicts the questions that role is most likely to ask, free. On Pro, practise them out loud and get feedback on every answer.",
        pill: "Free to try · link in bio",
        shot: "interview",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "stop-responsible-for",
    tint: "lime",
    slides: [
      {
        type: "cover",
        eyebrow: "CV rewrites",
        grey: "Your CV says “responsible for”.",
        ink: "The job asks for proof.",
        sub: "4 before-and-afters you can copy the shape of.",
      },
      {
        type: "point",
        title: "“Responsible for” describes the job, not what you did in it.",
        body: "Recruiters already know what an intern does. They want to know **what changed because you were there.**",
      },
      {
        type: "formula",
        title: "The shape of a strong line",
        parts: [
          { label: "What you did", example: "Cut" },
          { label: "To what", example: "month-end reporting" },
          { label: "What changed", example: "from 8 days to 5" },
        ],
      },
      {
        type: "rewrite",
        n: 1,
        of: 4,
        before: "Responsible for the society’s social media",
        after: "Grew the society’s Instagram from 800 to 3,200 followers in one term",
        why: "A number anyone can check.",
      },
      {
        type: "rewrite",
        n: 2,
        of: 4,
        before: "Helped with financial analysis",
        after: "Built the Excel model the team used to compare 3 suppliers. The one we chose saved £18k a year",
        why: "Your part, and what it was used for.",
      },
      {
        type: "rewrite",
        n: 3,
        of: 4,
        before: "Worked on a client project in a team",
        after: "Ran the weekly client calls on a 5-person consulting project. The client adopted our plan",
        why: "What you owned, and how it ended.",
      },
      {
        type: "rewrite",
        n: 4,
        of: 4,
        before: "Handled customer complaints",
        after: "Answered 40+ complaints a week and wrote an FAQ that cut repeat questions by a third",
        why: "The volume, plus the thing you improved.",
      },
      {
        type: "list",
        title: "No numbers? Use one of these.",
        items: [
          { label: "Scale", text: "how many: “for 300 students”" },
          { label: "Speed", text: "how fast: “in 2 weeks, not 6”" },
          { label: "Reach", text: "who used it: “adopted by the whole team”" },
        ],
      },
      {
        type: "statement",
        grey: "One rule:",
        ink: "never invent a number.",
        note: "If you can’t explain it in the interview, it doesn’t go on the CV. The examples here are illustrative.",
      },
      {
        type: "cta",
        grey: "Want this for every job you apply to?",
        ink: "HireLens rewrites your own lines.",
        body: "For each job it suggests rewrites of what you already wrote, and throws away any that add a fact you didn’t give it.",
        pill: "Check your CV free · rewrites on Plus",
        shot: "analysis",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "mckinsey-cv",
    tint: "mint",
    slides: [
      {
        type: "cover",
        eyebrow: "Consulting applications",
        grey: "Applying to McKinsey?",
        ink: "Here’s what your CV has to show.",
      },
      {
        type: "flow",
        title: "How it usually works",
        steps: [
          { title: "Online application", body: "Your CV, and sometimes a cover letter." },
          { title: "Problem-solving test", body: "An online assessment, often game-based." },
          { title: "Interviews", body: "Case questions, plus questions about things you’ve actually done." },
        ],
        note: "Steps change by office and year. Check the careers page for yours.",
      },
      {
        type: "statement",
        grey: "The interviews dig into",
        ink: "how you solve problems, and times you led, started or changed something.",
        note: "So your CV needs lines they can ask about.",
      },
      {
        type: "point",
        n: 1,
        title: "Show a problem you cracked.",
        body: "The problem, what you did, and the number that moved.",
        examples: [
          { tone: "bad", text: "Strong problem-solving skills" },
          { tone: "good", text: "Found why event sign-ups dropped 40% and fixed the form; sign-ups doubled the next term" },
        ],
      },
      {
        type: "point",
        n: 2,
        title: "Show you moved people.",
        body: "Leadership isn’t a title. It’s getting other people to act.",
        examples: [
          { tone: "bad", text: "President of the debate society" },
          { tone: "good", text: "Persuaded the uni to fund a new debate league; 12 teams joined in its first year" },
        ],
      },
      {
        type: "point",
        n: 3,
        title: "Show something you started.",
        body: "A project, a club, a small business. Something that wasn’t there before you.",
        examples: [
          { tone: "bad", text: "Entrepreneurial mindset" },
          { tone: "good", text: "Started a tutoring service with 3 friends; 40 students signed up in the first term" },
        ],
      },
      {
        type: "point",
        n: 4,
        title: "Keep it to one page.",
        body: "Consulting CVs are short and sharp: results first, no paragraphs, nothing they can’t ask you about.",
      },
      {
        type: "statement",
        grey: "Every line should answer:",
        ink: "so what changed?",
        note: "The examples are illustrative. Use your own real numbers.",
      },
      {
        type: "cta",
        grey: "Got the listing open?",
        ink: "Check your CV against it.",
        body: "Paste the listing and your CV. HireLens shows which requirements your CV proves, which it doesn’t, and what to change.",
        pill: "Free to try · link in bio",
        shot: "analysis",
        disclaimer: "Not affiliated with McKinsey & Company.",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "no-experience-cv",
    tint: "pink",
    slides: [
      {
        type: "cover",
        eyebrow: "For students",
        grey: "No experience to put on your CV?",
        ink: "You have more than you think.",
      },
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
        n: 1,
        title: "Your part-time job is experience.",
        body: "Serving 150 people a shift is volume. Training new starters is responsibility. Write it like that.",
        examples: [
          { tone: "bad", text: "Waiter at a café" },
          { tone: "good", text: "Served 150+ customers a shift and trained 3 new starters" },
        ],
      },
      {
        type: "point",
        n: 2,
        title: "Your society role is experience.",
        body: "Being a member isn’t. What you did while you were there is.",
        examples: [
          { tone: "bad", text: "Member of the marketing society" },
          { tone: "good", text: "Ran the society’s Instagram and grew it from 800 to 3,200 followers in one term" },
        ],
      },
      {
        type: "point",
        n: 3,
        title: "Your coursework can be experience.",
        body: "Pick the project closest to the job. Say what you did and what it showed.",
        examples: [
          { tone: "bad", text: "Dissertation on housing markets" },
          { tone: "good", text: "Analysed 10 years of house prices in Python and found where rents rose fastest" },
        ],
      },
      {
        type: "checklist",
        title: "Then put it in the right order",
        items: [
          "Education at the top **while you’re studying**",
          "The **most relevant** thing first, not the most recent",
          "**One page**",
          "Every line says **what changed**",
        ],
      },
      {
        type: "statement",
        grey: "Nobody expects a student to have a career.",
        ink: "They look for proof you learn fast and get things done.",
      },
      {
        type: "cta",
        grey: "Not sure what counts for a specific job?",
        ink: "Paste the job and your CV.",
        body: "HireLens shows which of the job’s requirements your CV already proves, and which lines could prove more.",
        pill: "Free to try · link in bio",
        shot: "analysis",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "tell-me-about-yourself",
    tint: "sky",
    slides: [
      {
        type: "cover",
        eyebrow: "Interview prep",
        grey: "“Tell me about yourself.”",
        ink: "Here’s a 60‑second answer.",
        sub: "It’s usually the first question. Get it right and the rest feels easier.",
      },
      {
        type: "flow",
        title: "Three parts, in this order",
        steps: [
          { title: "Now", body: "What you do or study, in one sentence." },
          { title: "Before", body: "Two things you’ve done that fit this job, each with a result." },
          { title: "Next", body: "Why this role is the obvious next step." },
        ],
      },
      {
        type: "point",
        title: "Like this:",
        examples: [
          {
            tone: "do",
            label: "Example",
            text: "“I’m a final-year economics student. Last summer I built the pricing model for a small online shop, and I write the finance society’s weekly markets brief. I want to do that kind of analysis every day, which is why I applied for this role.”",
          },
        ],
      },
      {
        type: "point",
        title: "What to leave out",
        body: "Your whole timeline, your hobbies, and anything they can already read on your CV.",
      },
      {
        type: "point",
        title: "End on the job, not on you.",
        body: "Your last sentence should be the reason you’re in the room. Then stop talking.",
      },
      {
        type: "statement",
        grey: "Then say it out loud",
        ink: "until it sounds like you, not like a script.",
      },
      {
        type: "cta",
        grey: "Want the other questions they’ll ask?",
        ink: "Paste the listing.",
        body: "HireLens predicts the questions that job is most likely to ask. Free: your top 5. Pro: practise them out loud with feedback.",
        pill: "Free to try · link in bio",
        shot: "interview",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "biggest-weakness",
    tint: "peach",
    slides: [
      {
        type: "cover",
        eyebrow: "Interview prep",
        grey: "“What’s your biggest weakness?”",
        ink: "Answers that don’t sound rehearsed.",
      },
      {
        type: "statement",
        grey: "They’re not hunting for a flaw.",
        ink: "They’re checking you can see yourself clearly.",
      },
      {
        type: "point",
        n: 1,
        title: "Pick a real one that won’t sink you.",
        body: "Not a core skill for this job. Not a humble-brag either.",
        examples: [
          { tone: "bad", text: "“I’m a perfectionist.”" },
          { tone: "good", text: "“I used to say yes to everything and end up stretched too thin.”" },
        ],
      },
      {
        type: "point",
        n: 2,
        title: "Show what you’re doing about it.",
        body: "This is the part they actually remember.",
        examples: [
          { tone: "do", label: "Then say", text: "“Now I plan my week on Monday and say no to what doesn’t fit. Last term I dropped one society role so I could do the other one properly.”" },
        ],
      },
      {
        type: "point",
        n: 3,
        title: "Keep it under a minute.",
        body: "The weakness, one example, what you changed. Then stop. No apologising.",
      },
      {
        type: "list",
        title: "Weaknesses that usually work",
        items: [
          { label: "Delegating", text: "“I used to do everything myself.”" },
          { label: "Saying no", text: "“I took on too much at once.”" },
          { label: "Asking", text: "“I stayed stuck too long before asking for help.”" },
          { label: "Speaking", text: "“Big rooms made me nervous, so I joined debate.”" },
        ],
        note: "Pick one that isn’t central to the job you’re applying for.",
      },
      {
        type: "cta",
        grey: "Want to practise it out loud?",
        ink: "Paste the job listing.",
        body: "HireLens predicts the questions that job is most likely to ask. On Pro, answer them out loud and get feedback on every answer.",
        pill: "Free to try · link in bio",
        shot: "interview",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "follow-up-email",
    tint: "lavender",
    slides: [
      {
        type: "cover",
        eyebrow: "After the interview",
        grey: "Interview done?",
        ink: "Send this email within 24 hours.",
        sub: "Copy it, change the highlighted bits, send.",
      },
      {
        type: "email",
        title: "The thank-you email",
        subject: "Thank you: [role] interview",
        body: [
          "Hi [name],",
          "Thank you for taking the time to talk to me today about the [role]. I especially enjoyed hearing about [something they said].",
          "It made me even keener on the role, particularly [one part of the work].",
          "Please let me know if you need anything else from me.",
          "Best wishes,\n[your name]",
        ],
      },
      {
        type: "point",
        n: 1,
        title: "Make one line specific.",
        body: "Mention something they actually said. It shows you listened, and it’s the line they remember.",
      },
      {
        type: "point",
        n: 2,
        title: "Keep it short.",
        body: "Five lines. This isn’t the place to sell yourself again.",
      },
      {
        type: "email",
        title: "Heard nothing by the date they gave?",
        subject: "[role]: checking in",
        body: [
          "Hi [name],",
          "I wanted to check in on the [role]. I’m still very interested. Is there any update on the next steps?",
          "Thank you,\n[your name]",
        ],
      },
      {
        type: "statement",
        grey: "Wait two working days past their date, send it once,",
        ink: "then keep applying while you wait.",
      },
      {
        type: "cta",
        grey: "Applying to lots of jobs?",
        ink: "Keep every one in one place.",
        body: "HireLens checks your CV against each job and tracks every application you send.",
        pill: "Free to try · link in bio",
        shot: "analysis",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "tailor-your-cv",
    tint: "lime",
    slides: [
      {
        type: "cover",
        eyebrow: "Applying smarter",
        grey: "Sending one CV to every job?",
        ink: "Tailor it in 10 minutes instead.",
      },
      {
        type: "statement",
        grey: "The same CV sent to 50 jobs",
        ink: "is a weak CV for all 50.",
      },
      {
        type: "flow",
        title: "The 10-minute version",
        steps: [
          { title: "Find their top 5", body: "Read the listing. Copy the 5 things it asks for most." },
          { title: "Find your proof", body: "For each one, find the line on your CV that shows it." },
          { title: "Move it up", body: "Put the strongest proof first in each role." },
          { title: "Use their words", body: "If they say “stakeholders”, don’t write “clients”. Only where it’s true." },
        ],
      },
      {
        type: "point",
        title: "Missing one of the five?",
        body: "If you’ve done it, add a line that shows it. If you haven’t, don’t pretend. Apply anyway if you have the rest.",
      },
      {
        type: "point",
        title: "Keep a master CV.",
        body: "One long document with every line you’ve ever written. Each application is a copy, cut down to what **this** job wants.",
      },
      {
        type: "cta",
        grey: "Want the first two steps done for you?",
        ink: "Paste the job and your CV.",
        body: "HireLens pulls out the job’s requirements and shows which ones your CV proves, in seconds.",
        pill: "Free to try · link in bio",
        shot: "analysis",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "final-round-rejection",
    tint: "sky",
    slides: [
      {
        type: "cover",
        eyebrow: "If you got the email",
        grey: "Made it to the final round and still got a no?",
        ink: "Here’s what to do next.",
      },
      {
        type: "statement",
        grey: "Getting to the final round",
        ink: "means your CV and your story already work.",
      },
      {
        type: "point",
        n: 1,
        title: "Ask for feedback, once.",
        body: "Short and polite. Some firms can’t share any, so don’t take silence personally.",
        examples: [
          { tone: "do", label: "Send", text: "“Thank you for letting me know. If you have any feedback on how I could improve, I’d really appreciate it.”" },
        ],
      },
      {
        type: "point",
        n: 2,
        title: "Write down every question they asked.",
        body: "Today, while you still remember. Mark the ones you’d answer differently next time.",
      },
      {
        type: "point",
        n: 3,
        title: "Stay in touch.",
        body: "Thank the people you met. Many firms let you apply again in the next cycle, and they may remember you.",
      },
      {
        type: "point",
        n: 4,
        title: "Apply to the next one this week.",
        body: "Keep your momentum. The next interview is the best practice you’ll get.",
      },
      {
        type: "statement",
        grey: "A final-round no",
        ink: "is the closest you’ve been. Not proof you can’t.",
      },
      {
        type: "cta",
        grey: "Want to be sharper next time?",
        ink: "Practise the questions first.",
        body: "HireLens predicts the questions a job is most likely to ask. On Pro, answer them out loud and get feedback.",
        pill: "Free to try · link in bio",
        shot: "interview",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "cv-mistakes",
    tint: "peach",
    slides: [
      {
        type: "cover",
        eyebrow: "Before you hit send",
        grey: "Small CV mistakes",
        ink: "that make a big impression.",
      },
      {
        type: "point",
        n: 1,
        title: "Dates that don’t match.",
        body: "Pick one format and use it everywhere.",
        examples: [
          { tone: "bad", text: "Sept 2023 – 06/24" },
          { tone: "good", text: "Sep 2023 – Jun 2024" },
        ],
      },
      {
        type: "point",
        n: 2,
        title: "Paragraphs instead of bullet points.",
        body: "Nobody reads a block of text on a first look. One line per point, starting with what you did.",
      },
      {
        type: "point",
        n: 3,
        title: "An email address from school.",
        body: "Use a plain, grown-up one.",
        examples: [
          { tone: "bad", text: "cutiepie2003@…" },
          { tone: "good", text: "firstname.lastname@…" },
        ],
      },
      {
        type: "point",
        n: 4,
        title: "The wrong file.",
        body: "Send a PDF unless they ask for Word, and give it a proper name.",
        examples: [
          { tone: "bad", text: "CV_final_FINAL2.pdf" },
          { tone: "good", text: "Alex-Morgan-CV.pdf" },
        ],
      },
      {
        type: "point",
        n: 5,
        title: "The company’s name, spelled wrong.",
        body: "Check it. Then check the job title too. It’s the easiest way to look careless.",
      },
      {
        type: "checklist",
        title: "The 30-second check",
        items: [
          "Same date format everywhere",
          "No paragraphs",
          "A grown-up email address",
          "A PDF with **your name** in the file name",
          "Company and job title **spelled right**",
        ],
      },
      {
        type: "cta",
        grey: "Then check the bit that matters most:",
        ink: "does it prove what the job asks?",
        body: "Paste the job and your CV. HireLens shows what your CV proves, what’s missing, and what to change.",
        pill: "Free to try · link in bio",
        shot: "analysis",
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    slug: "questions-to-ask",
    tint: "mint",
    slides: [
      {
        type: "cover",
        eyebrow: "End of the interview",
        grey: "“Any questions for us?”",
        ink: "Ask one of these.",
      },
      {
        type: "list",
        title: "5 questions that land well",
        items: [
          { label: "1", text: "What does a great first year look like in this team?" },
          { label: "2", text: "What is the team working on right now?" },
          { label: "3", text: "What do the people who do well here have in common?" },
          { label: "4", text: "What’s the hardest part of this role?" },
          { label: "5", text: "What are the next steps, and when should I expect to hear?" },
        ],
      },
      {
        type: "point",
        title: "Why these work",
        body: "They’re about the work. They show you’re already picturing yourself in the job. And number 5 tells you when to follow up.",
      },
      {
        type: "point",
        title: "Ask about them, too.",
        body: "People like being asked about themselves.",
        examples: [{ tone: "do", label: "Try", text: "“What do you enjoy most about working here?”" }],
      },
      {
        type: "point",
        title: "Save these for later rounds:",
        body: "Pay, holidays and working from home. Ask once they’ve shown they want you.",
      },
      {
        type: "point",
        title: "Never say “No, you’ve covered everything.”",
        body: "Have two ready. If they already answered both, say so, and ask a follow-up on something they said.",
      },
      {
        type: "cta",
        grey: "Want to walk in prepared?",
        ink: "Paste the listing.",
        body: "HireLens predicts the questions that job is most likely to ask, with the best example from your CV for each on Plus.",
        pill: "Free to try · link in bio",
        shot: "interview",
      },
    ],
  },
];

/**
 * Covers for the two videos you film yourself (VIDEO-SCRIPTS.md, A and B).
 * The ten ready-made videos make their own covers (video.mjs).
 */
export const VIDEO_COVERS = [
  { n: 1, slug: "goldman-listing-test", tint: "sky", eyebrow: "I tried it", grey: "I checked my CV against a real", ink: "Goldman Sachs listing." },
  { n: 2, slug: "one-application", tint: "peach", eyebrow: "Apply with me", grey: "One application,", ink: "start to finish." },
];
