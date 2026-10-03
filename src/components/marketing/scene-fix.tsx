"use client";

import * as React from "react";
import { useSceneProgress } from "@/components/motion/scene";
import { ScoreTransformation } from "@/components/marketing/score-transformation";

/**
 * The fixes, applied by scrolling.
 *
 * `ScoreTransformation` used to play its three changes on a timer when it
 * entered the viewport, then hand the toggles to the reader. Here the scroll
 * is the timer: each change switches on as the reader moves through the
 * scene and the line climbs with it, and once they are through, the toggles
 * are theirs — switch one off and watch the score come back down, which is
 * the causal claim the section exists to make.
 */
export function SceneFix() {
  const progress = useSceneProgress();

  return (
    <div className="container flex flex-1 flex-col [justify-content:safe_center] pt-24 pb-10 sm:pt-28 sm:pb-12">
      <div className="mx-auto w-full max-w-5xl">
        <h2 className="display-lg max-w-4xl text-balance text-h1 text-ink-strong [@media(min-height:860px)]:text-section">
          Don&rsquo;t just see the problem. Fix it.{" "}
          <span className="hidden text-ink-subtle sm:inline">
            Switch one off and the score comes back down.
          </span>
        </h2>

        <div className="mt-6 sm:mt-8">
          <ScoreTransformation driven={progress} />
        </div>
      </div>
    </div>
  );
}
