"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemePreference } from "./theme-provider";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

const OPTIONS: { key: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { key: "light", label: "Light", Icon: Sun },
  { key: "system", label: "System", Icon: Monitor },
  { key: "dark", label: "Dark", Icon: Moon },
];

/**
 * A three-state segmented control with a shared indicator.
 *
 * The pill is a single element animated between positions via `layoutId`,
 * rather than three elements fading in and out — so the movement reads as one
 * object relocating, which is what actually happened.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { preference, setPreference } = useTheme();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border border-line bg-raised p-0.5",
        className,
      )}
      role="radiogroup"
      aria-label="Colour theme"
    >
      {OPTIONS.map(({ key, label, Icon }) => {
        // Before hydration nothing is marked active — the stored preference
        // isn't known on the server, and guessing would flash the wrong pill.
        const active = mounted && preference === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setPreference(key)}
            className="focus-ring relative rounded-full p-1.5 transition-colors"
          >
            {active ? (
              <motion.span
                layoutId="theme-indicator"
                className="absolute inset-0 rounded-full bg-surface shadow-card"
                transition={
                  reduced
                    ? { duration: 0 }
                    // Was the bounciest control in the product at damping 34,
                    // well under the ~41 this stiffness needs. Now it settles.
                    : { type: "spring", stiffness: 420, damping: 44 }
                }
              />
            ) : null}
            <Icon
              className={cn(
                "relative size-3.5 transition-colors",
                active ? "text-ink-strong" : "text-ink-subtle",
              )}
              strokeWidth={1.75}
            />
          </button>
        );
      })}
    </div>
  );
}

/** Compact single-button variant for tight surfaces like the marketing nav. */
export function ThemeToggleCompact({ className }: { className?: string }) {
  const { resolved, setPreference } = useTheme();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  return (
    <button
      type="button"
      onClick={() => setPreference(resolved === "dark" ? "light" : "dark")}
      aria-label={`Switch to ${resolved === "dark" ? "light" : "dark"} theme`}
      className={cn(
        // The circle stays 32px; the target around it is 44 on a phone, where
        // a thumb has to find it. A cursor never had trouble, so desktop keeps
        // the tighter box.
        "focus-ring relative grid size-11 place-items-center rounded-full text-ink-muted transition-colors hover:bg-raised hover:text-ink-strong sm:size-8",
        className,
      )}
    >
      <motion.span
        key={mounted ? resolved : "initial"}
        initial={reduced || !mounted ? false : { rotate: -90, opacity: 0 }}
        animate={{ rotate: 0, opacity: 1 }}
        transition={{ duration: DURATION.base, ease: EASE_OUT }}
        className="grid place-items-center"
      >
        {mounted && resolved === "dark" ? (
          <Moon className="size-4" strokeWidth={1.75} />
        ) : (
          <Sun className="size-4" strokeWidth={1.75} />
        )}
      </motion.span>
    </button>
  );
}
