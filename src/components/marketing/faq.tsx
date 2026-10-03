import * as React from "react";
import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";
import { FREE_ANALYSES_PER_MONTH, PLAN_LIMITS, PRICING_PLANS } from "@/lib/pricing";
import { ACCEPTED_EXTENSIONS, MAX_UPLOAD_BYTES } from "@/lib/parsing/extract-text";

/**
 * The questions a first visit actually has, answered from the code.
 *
 * Figures (plan limits, file types, sizes) are read from the modules that
 * enforce them, so the answer here is the answer the product gives. Every
 * answer is visible at once — a wall of cards, not an accordion — so nothing
 * has to be opened to be read.
 */
export function Faq() {
  const plus = PRICING_PLANS.find((plan) => plan.id === "plus")!;
  const pro = PRICING_PLANS.find((plan) => plan.id === "pro")!;
  const items: { q: string; a: React.ReactNode }[] = [
    {
      q: "Does the score tell me if I will get the job?",
      a: "No. It only measures how well your CV shows what this one job asks for. We cannot see how the employer chooses, who else applied, or what they decide. That is why we say how strong your application is, not what your chances are.",
    },
    {
      q: "Where does the number come from?",
      a: "Seven parts: your skills, your experience, the work itself, your level, your industry, your education, and how your CV is written. Each part is scored by our own code, and each one shows you why. The big number is just those seven added up, and every analysis lets you check the maths.",
    },
    {
      q: "What does the AI actually do?",
      a: "It only writes words. Three of them: the short summary, the suggested rewrites of your own lines, and the interview feedback. It never writes a number. If a rewrite adds a fact you did not write, we throw it away. Turn the AI off and everything still works, just in simpler language.",
    },
    {
      q: "Does it work for jobs outside tech?",
      a: "Yes. When we do not already know a requirement by name, we match the job ad's own words against your CV's own words. That is how nursing registrations, teaching qualifications and trade certificates are read. We test it on nursing, teaching, construction, hospitality, legal and finance jobs on purpose.",
    },
    {
      q: "What can I upload?",
      a: `${ACCEPTED_EXTENSIONS.join(", ")} up to ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB, or just paste the text in. We never save the file itself — we read the words out of it and keep those in your account.`,
    },
    {
      q: "What if I only have a link?",
      a: "Paste the link and we will open the page. Some job sites block us. If that happens, paste the text instead, or use our browser add-on, which sends the page straight from the tab you are reading.",
    },
    {
      q: "What is free, exactly?",
      a: `${FREE_ANALYSES_PER_MONTH === 1 ? "One job" : `${FREE_ANALYSES_PER_MONTH} jobs`} a month, with the score and the full list of what the job asks for. No card needed. Plus costs ${plus.monthly} a month (or ${plus.yearlyMonthly} if you pay for the year) and gives you ${PLAN_LIMITS.plus.analysesPerMonth} jobs a month plus the CV rewrites. Pro costs ${pro.monthly} (or ${pro.yearlyMonthly} yearly) and gives you unlimited jobs plus interview practice.`,
    },
    {
      q: "How long does it take?",
      a: "Reading your CV and scoring it takes a few seconds, and the score appears straight away. The written parts — the summary, the rewrites and the interview questions — take about two minutes more.",
    },
    {
      q: "Will it email an employer or apply for me?",
      a: "Never. It reads the job you give it and your CV, and saves the result to your account. Applying is always yours to do. The tracker only records what you did — it never does anything itself.",
    },
    {
      q: "Can I delete everything?",
      a: (
        <>
          Yes, from Settings, in one form. Your account, your CV and every analysis are removed. No email to write, no waiting period. The{" "}
          <Link href="/privacy" className="text-accent underline-offset-4 hover:underline">
            privacy policy
          </Link>{" "}
          lists exactly what is stored and where it goes.
        </>
      ),
    },
  ];

  /*
   * Three rows of cards, drifting sideways in alternate directions — the
   * reference page's FAQ. Each row is the same list twice so the loop is
   * seamless; hovering a row stops it so a card can be read, and reduced
   * motion stops all three, which leaves a legible static wall. The cards
   * are also the phone layout, where a drifting row is what a phone does
   * best with eight questions.
   *
   * The second copy is `aria-hidden` so a screen reader hears each answer
   * once.
   */
  const rows = [items.slice(0, 4), items.slice(4, 7), items.slice(7)];

  return (
    <section id="faq" className="relative scroll-mt-16 overflow-hidden py-24 lg:py-32">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow mb-4">FAQ</p>
            <h2 className="display-lg text-balance text-section text-ink-strong">
              Questions?{" "}
              <span className="text-ink-subtle">Answered.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-body leading-relaxed text-ink-muted">
              Everything worth knowing before you upload anything, with the
              numbers read from the same code that enforces them.
            </p>
          </div>
        </Reveal>
      </div>

      <div className="faq-wall mt-12 grid gap-4">
        {rows.map((row, rowIndex) => (
          <div key={rowIndex} className="group/row overflow-hidden">
            <div
              className={cn("marquee-track flex w-max gap-4", rowIndex % 2 === 1 && "marquee-track--reverse")}
              style={{ "--marquee-duration": `${70 + rowIndex * 12}s` } as React.CSSProperties}
            >
              {/*
                The loop slides the track by half its width, so each half must
                be at least as wide as any viewport or the far end shows
                through as a blank. A half is the row repeated until it holds
                six cards (~2,200px). Only the first pass is exposed to
                assistive tech; the rest is the same text again.
              */}
              {[0, 1].map((half) =>
                Array.from({ length: Math.max(1, Math.ceil(6 / row.length)) }, (_, pass) => (
                  <ul
                    key={`${half}-${pass}`}
                    className="flex gap-4"
                    aria-hidden={half === 0 && pass === 0 ? undefined : true}
                  >
                    {row.map((item) => (
                      <li
                        key={item.q}
                        className="w-[min(22rem,80vw)] shrink-0 rounded-2xl bg-surface p-5 shadow-card ring-1 ring-ink/[0.05]"
                      >
                        <p className="text-body font-semibold leading-snug text-ink-strong">{item.q}</p>
                        <div className="mt-2 text-caption leading-relaxed text-ink-muted">{item.a}</div>
                      </li>
                    ))}
                  </ul>
                )),
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
