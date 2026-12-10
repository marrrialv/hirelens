/**
 * What the narrator says: one line per scene, in order, for every video in
 * video-content.mjs. `node marketing/voice-content.mjs` checks that the counts
 * match.
 *
 * Written to be heard, so it is not always the words on screen, but it never
 * claims more than the screen does. Spell out numbers and say "Hire Lens":
 * the voice reads what it is given.
 *
 * `mood` picks the music when --music is used (see audio.py). "calm" also means
 * softer effects and a slightly slower read.
 */
export const VOICE = {
  "goldman-three-rounds": {
    mood: "steady",
    lines: [
      "Getting into Goldman Sachs usually comes down to three rounds.",
      "The first one is the online application, which is your CV and a few questions, and it's where most applications end.",
      "The second is a video interview or an online test, and it's often recorded, so there's nobody on the other end.",
      "And the third is called the Superday, where you have several interviews back to back, usually all in one day.",
      "Now, everyone prepares for round three, but it's round one that decides if you ever get there.",
      "So your CV has to prove that you're good with numbers, that you're careful, that you work well in a team, and that you actually follow markets.",
      "You can check yours against the real listing with Hire Lens. The link's in our bio.",
    ],
  },
  "jp-morgan-first-answer": {
    mood: "steady",
    lines: [
      "If you're interviewing at J P Morgan, practise this answer first.",
      "It often comes right at the start, and it's simply: walk me through your CV.",
      "Begin with where you started, and keep that to one sentence.",
      "Next, go through what you've done, which should be two or three things, each with a result.",
      "Finish on why this role is next. Then stop talking.",
      "You've got ninety seconds at most, so don't read your CV back to them. Tell them why it leads here.",
      "And if you want the questions for your own role, put the job listing into Hire Lens.",
    ],
  },
  "interview-stress": {
    mood: "calm",
    lines: [
      "If you can't sleep before your interview, try this.",
      "Most of those nerves come from not knowing what they're going to ask.",
      "So write down five questions. Tell me about yourself, why this company, why this role, and two that come straight from the job listing.",
      "Then give each one a real story, with what happened, what you did, and what changed.",
      "Say them out loud once, and then stop. You're already more ready than you were ten minutes ago.",
      "Tomorrow, ten minutes before, take two short breaths in through your nose, and then one long breath out.",
      "Just remember that they invited you.",
      "If you'd like to know what they're likely to ask, put the job listing into Hire Lens.",
    ],
  },
  "cv-points": {
    mood: "bright",
    lines: [
      "In our CV score, your degree is only worth five percent.",
      "Skills are worth thirty, relevant experience is twenty five, and the work itself is fifteen. Then seniority and industry are ten each, and education and how it's written are just five.",
      "But there's a catch, because the same skill can score three different ways. If you show it in a role you get full points, if you only list it you get about a third, and if it isn't there you get nothing.",
      "So don't just list a skill. Show where you used it, and it's worth nearly three times as much.",
      "If you want to see your own breakdown, put the job and your CV into Hire Lens.",
    ],
  },
  "three-phrases": {
    mood: "bright",
    lines: [
      "There are three phrases you should delete from your CV tonight.",
      "The first is responsible for. Say what changed instead, like cutting month end reporting from eight days to five.",
      "The second is helped with. Say what your part was, like building the model the team used to compare three suppliers.",
      "And the third is passionate about. Show what you did about it, like writing a weekly markets brief for three hundred students.",
      "So be honest, which one is on your CV?",
      "And if you want to know what else it's missing, put it into Hire Lens with the job.",
    ],
  },
  "rewrite-with-me": {
    mood: "bright",
    lines: [
      "This line says responsible for social media, so let's fix it.",
      "Here's how it starts: responsible for social media for the university society.",
      "The first thing it needs is a real verb, so now it's: ran the society's Instagram.",
      "Next it needs to say what changed, and that's going from eight hundred followers to three thousand two hundred.",
      "And then it needs to say how, which was in one term, by posting three reels a week. And that's a result.",
      "Just use your own numbers, and never make one up.",
      "If you'd like this for every line, Hire Lens suggests new wording for your own lines, for each job.",
    ],
  },
  "zero-interviews": {
    mood: "steady",
    lines: [
      "If you've sent a hundred applications and had zero interviews, here's why that might be.",
      "You might be sending the same CV everywhere, when every job asks for different things.",
      "Or your skills are listed but never shown. So instead of just writing Excel, say what you built with it.",
      "Or you're describing your duties and not your results, so nobody can see what changed because you were there.",
      "Or the thing they want most is buried on page two, where it's easy to miss.",
      "You can check all four at once. Just put the job and your CV into Hire Lens.",
    ],
  },
  "tell-me-about-yourself": {
    mood: "steady",
    lines: [
      "When they say tell me about yourself, here's a sixty second answer.",
      "Start with now, which is what you do or study, in one sentence.",
      "Next, go back to before, and pick two things you've done that fit this job, each with a result.",
      "And then say what's next, which is why this role is the obvious step. And stop there.",
      "So it might sound like this. I'm a final year economics student, and last summer I built the pricing model for a small online shop. I want to do that kind of analysis every day, which is why I applied.",
      "You can leave out your whole timeline, because they've already read your CV.",
      "And for the other questions they're likely to ask, put the listing into Hire Lens.",
    ],
  },
  "questions-to-ask": {
    mood: "bright",
    slow: [2], // clipped at full speed
    lines: [
      "When they ask if you have any questions, ask one of these.",
      "You could ask what a great first year looks like in this team, or what the team is working on right now. You could ask what the people who do well here have in common. And always ask about the next steps, and when you should expect to hear.",
      "Keep pay and holidays for a later round.",
      "Whatever you do, never tell them they've covered everything.",
      "If you want to walk in prepared, put the listing into Hire Lens.",
    ],
  },
  "no-experience": {
    mood: "bright",
    lines: [
      "If you think you have no experience, you have more than you think.",
      "A society role counts, and so does a part time job. So does a project you built, made or ran, and even a competition.",
      "You just have to write them like a job. So instead of member of the marketing society, say you ran its Instagram and grew it from eight hundred followers to three thousand two hundred.",
      "Nobody expects a student to have a career. They're looking for proof that you learn fast.",
      "And if you're not sure what counts for a specific job, put it into Hire Lens with your CV.",
    ],
  },
  "hundred-applications": {
    mood: "story",
    lines: [
      "So imagine this. He applies to a hundred jobs and gets two interviews. And then he changes one thing.",
      "Every night it was the same. He'd find a job, attach his CV, and hit send.",
      "Six weeks in, he's had sixty one rejections, two interviews, and thirty seven companies that never even replied.",
      "And then he actually looks at what he's been sending. It's the same CV, all one hundred times.",
      "So he picks one job, and for once he checks his CV against it properly.",
      "And it turns out the leadership was there. The modelling and the Excel were only sort of there. And the client presentations weren't on it at all.",
      "So he changes one line. It's the same experience he always had, only now you can see it.",
      "Maybe you don't need a hundred more applications. Maybe you need to understand the ones you're already sending.",
      "You can start with just one. Put the job and your CV into Hire Lens.",
    ],
  },
  "recruiter-pov": {
    mood: "steady",
    lines: [
      "Imagine you're a recruiter, and you have three hundred CVs to review before Friday.",
      "That's a lot of CVs, so let's just open three of them.",
      "The first one says hardworking, motivated team player, with a passion for results.",
      "The second one says responsible for managing projects.",
      "And the third says they managed twelve projects across four departments, and delivered a seventeen percent reduction in costs.",
      "So pause there. Which one gave you something concrete to evaluate?",
      "It's only the third you can actually check, because you know how many, where, and what changed. The other two could describe anyone.",
      "So write your CV for the job you're applying to, and not for every job in existence.",
      "You can make yours the one with something to check, using Hire Lens.",
    ],
  },
  "graduate-story": {
    mood: "story",
    lines: [
      "So imagine this. She graduates top of her class, and her CV still isn't getting any interviews.",
      "And she'd done a lot. She had a first class degree, a final year pricing study, two years at a food bank, and an internship.",
      "But all her CV had on it was her education, and a list of generic skills.",
      "So everything she'd actually done was missing from the page.",
      "So the project became something you could see. She surveyed four hundred students and recommended new prices to a local cafe, which adopted two of them.",
      "And the volunteering did too, because she'd run Saturday shifts for two years, and coordinated twelve volunteers.",
      "So your first job might be closer than you think. Start by showing what you've already done.",
      "You can see what your CV already proves with Hire Lens.",
    ],
  },
  "ai-said-yes": {
    mood: "bright",
    lines: [
      "An AI might tell you that you're a perfect fit, but here's what it can miss.",
      "If you ask a chatbot whether you're a good fit, you might get an answer a bit like this one.",
      "And that sounds great, but now check each requirement against the CV.",
      "The backend engineering is there, shown in a role. But A W S and Kubernetes are only in the skills list, and system design isn't shown anywhere.",
      "That's what the Hire Lens X Ray does. It checks every requirement against a line of the CV.",
      "So don't just ask an AI if you're qualified. Ask it to show you the evidence.",
      "You can see the evidence for your own CV with Hire Lens.",
    ],
  },
  "case-files-001": {
    mood: "mystery",
    lines: [
      "This is case number one, the candidate who listed twelve skills but only proved three.",
      "Exhibit A is the CV itself. There are three lines with real results in them, two without, and then a list of twelve skills.",
      "Exhibit B is those skills. Out of all twelve, only copywriting, Canva and email marketing are actually proved.",
      "So we checked it against the job listing. Email marketing came out strong, Google Ads and Google Analytics are listed but never shown, and paid social is missing.",
      "Which gives us a verdict of three skills proved, and nine only claimed.",
      "The solution is to take a skill out of the list, and put it into a line that proves it.",
      "And with that one line, the score goes from forty five percent to fifty three.",
      "So that's one case closed, but your CV might need an investigation too.",
      "You can open your own case with Hire Lens.",
    ],
  },
  "job-description": {
    mood: "steady",
    lines: [
      "This job description is secretly telling you exactly what your CV needs to prove.",
      "So read it again. They want five years in marketing, someone to run campaigns from start to finish, own a budget, use analytics, and lead a team of three.",
      "That gives you five things your CV has to prove.",
      "Now here's one candidate. The experience and the campaigns are strong, but analytics is only in the skills list, and the budget and the team aren't there at all.",
      "So that's two out of five, and the other three were never written down.",
      "A job description isn't just telling you what the company wants. It's telling you what your CV needs to prove.",
      "So read your next listing with Hire Lens.",
    ],
  },
  "job-hunt-feelings": {
    mood: "calm",
    lines: [
      "The hardest part of job hunting isn't writing your CV. It's slowly starting to believe that you're not good enough.",
      "It's another week, and another rejection, and then you send another application.",
      "And after a while you stop questioning your CV, and you start questioning yourself.",
      "But a rejection doesn't define your worth.",
      "And a CV that doesn't show your experience doesn't mean you have none.",
      "So try to understand what your CV is communicating, before you judge yourself.",
    ],
  },
  "fifteen-minute-fix": {
    mood: "bright",
    slow: [0], // clipped at full speed
    lines: [
      "Can a single change, done in fifteen minutes, move your CV score? We tried it.",
      "We took our demo CV, which scored seventy two percent against a senior engineering job.",
      "And the best fifteen minute fix was to move A W S out of the skills list and into a role, because no job on the CV showed it.",
      "So we named the services in a line that was already there. And you should only do this if it's true.",
      "And that took it to seventy three percent, with the same CV and one line changed.",
      "So A W S now counts as shown in a role, and there were about seven points of rewording in total.",
      "Your CV doesn't always need a complete rewrite. Sometimes it just needs the right improvements.",
      "You can find your own best quick fix with Hire Lens.",
    ],
  },
  "employer-message": {
    mood: "story",
    lines: [
      "If your future employer could send you one message before you applied, it would say this.",
      "Dear candidate. We don't know that you're bad at your job, and we don't know that you're inexperienced. We only know what you've shown us.",
      "You say you can manage projects, so show us the projects. You say you understand data, so show us how you've used it. You say you can lead, so show us what you've led.",
      "So please, don't make us guess.",
      "Your experience should be impossible to overlook.",
      "You can see what your CV is showing them with Hire Lens.",
    ],
  },
  "cv-challenge": {
    mood: "steady",
    lines: [
      "You have thirty seconds to find out why this CV isn't getting interviews.",
      "Here's the job, and here's the CV, and your time starts now.",
      "Okay, time's up, so here's what's wrong with it.",
      "S Q L and Python are only in the skills list. Helped with doesn't say what you owned. And presenting findings isn't there at all.",
      "So how many did you catch? Comment your score.",
    ],
  },
  "case-files-002": {
    mood: "mystery",
    lines: [
      "This is case number two, the candidate who wrote results driven, and then showed zero results.",
      "Exhibit A is the CV, and it opens with a results driven analyst who has a proven track record of success.",
      "Exhibit B is what's underneath. There are four claims here, and not one of them says what changed.",
      "So we checked it against the listing. Process improvement is missing, supplier management is only partial, and how it's written scores six out of a hundred.",
      "Which means that zero out of four lines show a result.",
      "The solution is just one line with a real number in it, so you can see how many, how fast, and what changed.",
      "And with that one line, the score goes from forty seven percent to fifty two.",
      "Because results driven is a claim, and a number is a result. So, case closed.",
      "You can open your own case with Hire Lens.",
    ],
  },
};

/* Run directly: check every video has one line per scene. */
if (process.argv[1]?.endsWith("voice-content.mjs")) {
  const { VIDEOS } = await import("./video-content.mjs");
  let bad = 0;
  for (const v of VIDEOS) {
    const got = VOICE[v.slug]?.lines.length ?? 0;
    if (got !== v.scenes.length) { bad++; console.error(`! ${v.slug}: ${v.scenes.length} scenes, ${got} lines`); }
  }
  console.log(bad ? `${bad} video(s) need attention` : `✓ ${VIDEOS.length} videos, every scene has a line`);
  process.exitCode = bad ? 1 : 0;
}
