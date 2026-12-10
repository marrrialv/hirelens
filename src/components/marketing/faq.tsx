import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { cn } from "@/lib/utils";
import { FREE_ANALYSES_PER_MONTH, PLAN_LIMITS, PRICING_PLANS } from "@/lib/pricing";
import { ACCEPTED_EXTENSIONS, MAX_UPLOAD_BYTES } from "@/lib/parsing/extract-text";
import { isModelConfigured } from "@/lib/ai/provider";

/**
 * The questions a first visit actually has, answered from the code.
 *
 * Figures (plan limits, file types, sizes) are read from the modules that
 * enforce them, so the answer here is the answer the product gives. The same
 * goes for AI: whether it writes anything is a setting of the deployment, so
 * the two answers that depend on it read that setting instead of assuming it.
 *
 * An accordion of native <details>: the questions scan in one column on a
 * phone, open with a tap, and work without script.
 */
export function Faq() {
  const plus = PRICING_PLANS.find((plan) => plan.id === "plus")!;
  const pro = PRICING_PLANS.find((plan) => plan.id === "pro")!;
  const ai = isModelConfigured();
  const items: { q: string; a: React.ReactNode }[] = [
    {
      q: "Does the score tell me if I will get the job?",
      a: "No. It only measures how well your CV shows what this one job asks for. We cannot see how the employer chooses, who else applied, or what they decide. That is why we say how strong your application is, not what your chances are.",
    },
    {
      q: "Where does the number come from?",
      a: "Seven parts: your skills, your experience, the work itself, your level, your industry, your education, and how your CV is written. Each part is scored by our own code, and each one shows you why. The big number is just those seven added up, and every analysis lets you check the maths.",
    },
    ai
      ? {
          q: "What does the AI actually do?",
          a: "It only writes words, in three places: the short summary, the suggested rewrites of your own lines, and the interview feedback. It never writes a number. If a rewrite adds a fact you did not write, we throw it away. Turn the AI off and everything still works, just in simpler language.",
        }
      : {
          q: "Does it use AI?",
          a: "Not at the moment. The score, the gaps, the suggested rewrites and the interview feedback all come from our own code, which follows fixed rules. That is why every point can show you the line it came from. If we turn AI on later, it will only write words. It will never set a number.",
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
      a: "Paste the link and we will open the page. Some job sites block us. If that happens, copy the text of the job ad and paste that instead. It works just as well.",
    },
    {
      q: "What is free, exactly?",
      a: `${FREE_ANALYSES_PER_MONTH === 1 ? "One job" : `${FREE_ANALYSES_PER_MONTH} jobs`} a month, with the score and the full list of what the job asks for. No card needed. Plus costs $${plus.monthly} a month ($${plus.yearlyMonthly} if you pay for the year) and gives you ${PLAN_LIMITS.plus.analysesPerMonth} jobs a month plus the CV rewrites. Pro costs $${pro.monthly} ($${pro.yearlyMonthly} yearly) and gives you unlimited jobs plus interview practice.`,
    },
    {
      q: "How long does it take?",
      a: ai
        ? "Reading your CV and scoring it takes a few seconds, and the score appears straight away. The written parts — the summary, the rewrites and the interview questions — take about two minutes more."
        : "A few seconds. The score, the gaps, the suggested rewrites and the interview questions all arrive together.",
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

  return (
    <section id="faq" className="relative scroll-mt-20 py-14 sm:py-24">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow mb-3">FAQ</p>
            <h2 className="display-lg text-balance text-[2rem] leading-[1.08] tracking-[-0.025em] text-ink-strong sm:text-section">
              Questions? <span className="text-ink-subtle">Answered.</span>
            </h2>
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <div className="glass glass-deep mx-auto mt-8 max-w-3xl rounded-2xl px-5 py-1 sm:mt-12 sm:px-7">
            {items.map((item, i) => (
              <details key={item.q} className={cn("group", i > 0 && "border-t border-line")}>
                <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-4 text-body font-semibold leading-snug text-ink-strong [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <Plus
                    className="size-4 shrink-0 text-ink-subtle transition-transform duration-200 ease-out group-open:rotate-45"
                    aria-hidden
                  />
                </summary>
                <div className="faq-answer pb-5 pr-8 text-caption leading-relaxed text-ink-muted">{item.a}</div>
              </details>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
