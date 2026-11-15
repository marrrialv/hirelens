import * as React from "react";
import { Reveal } from "@/components/motion/reveal";
import { Phone } from "./window";
import { cn } from "@/lib/utils";
import analysis from "../../../public/screens/phone-analysis.png";
import dashboard from "../../../public/screens/phone-dashboard.png";
import interview from "../../../public/screens/phone-interview.png";

/**
 * "See it in action."
 *
 * Three phones in a row, upright, evenly spaced: the dashboard, the
 * analysis, the interview coach. The middle one stands a little taller and
 * casts the deeper shadow so the eye lands on it first; the two beside it
 * are the same size, level with each other, and nothing overlaps or is
 * cropped. An earlier version tilted and stacked them the way a marketing
 * mockup does, and at this size that read as three screens falling over.
 *
 * All three are real screens of the product on a demo account at phone
 * width. Below `lg` the flanking phones drop and the analysis stands
 * alone; three phones on a phone is a thumbnail strip.
 */
const PHONES = [
  { src: dashboard, alt: "Home on a phone: a welcome back, buttons to upload a CV or add a job, and every job you have checked on one dial, at its match.", lead: false },
  { src: analysis, alt: "The analysis on a phone: the match score, how many points rewording the CV would gain, and what the job asks for.", lead: true },
  { src: interview, alt: "The interview coach on a phone: ready to practise, out loud, the questions this employer is most likely to ask.", lead: false },
];

export function InAction() {
  return (
    <section id="today" className="relative scroll-mt-16 overflow-hidden py-24 lg:py-32">
      <div className="container">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow mb-4">See it in action</p>
            <h2 className="display-lg text-balance text-section text-ink-strong">
              The whole thing works{" "}
              <span className="text-ink-subtle">on your phone.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-body leading-relaxed text-ink-muted">
              The score, the changes, the questions and what to do today. The
              full app on a phone, not a smaller version of it.
            </p>
          </div>
        </Reveal>

        <div className="mt-16 flex items-end justify-center gap-6 lg:mt-20 lg:gap-8">
          {PHONES.map((phone, index) => (
            <Reveal
              key={phone.alt}
              delay={0.08 + index * 0.08}
              className={cn("shrink-0", phone.lead ? "w-[min(100%,300px)]" : "hidden w-[270px] lg:block")}
            >
              <Phone src={phone.src} alt={phone.alt} className={phone.lead ? "shadow-lift" : undefined} />
            </Reveal>
          ))}
        </div>

        <Reveal delay={0.3}>
          <p className="mt-10 text-center text-caption text-ink-subtle">
            Screens of the shipping product on a demo account. The person is invented; the screens are not.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
