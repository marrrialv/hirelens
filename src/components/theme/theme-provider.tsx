"use client";

import * as React from "react";

/**
 * Theme.
 *
 * Three states, not two: `system` is a real choice and the default, so the app
 * follows the OS until the user overrides it. The resolved theme is applied by
 * an inline script before first paint (see `ThemeScript`), so there is never a
 * flash of the wrong theme — the usual failure of hand-rolled theming.
 */

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "hirelens-theme";

interface ThemeContextValue {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

/**
 * Runs before paint. Kept deliberately tiny and dependency-free because it is
 * inlined into the document head and blocks rendering.
 */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem(${JSON.stringify(
  STORAGE_KEY,
)});var m=window.matchMedia("(prefers-color-scheme: dark)").matches;var d=p==="dark"||((!p||p==="system")&&m);document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}

function systemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = React.useState<ThemePreference>("system");
  const [resolved, setResolved] = React.useState<ResolvedTheme>("light");

  // Adopt whatever the pre-paint script already decided.
  React.useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
    const initial = stored ?? "system";
    setPreferenceState(initial);
    setResolved(initial === "system" ? systemTheme() : initial);
  }, []);

  // Follow the OS while the preference is "system".
  React.useEffect(() => {
    if (preference !== "system") return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setResolved(query.matches ? "dark" : "light");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [preference]);

  /*
   * The theme-switch transition suppression, and why it is written defensively.
   *
   * `.theme-switching` puts `transition: none !important` on every element and
   * pseudo-element in the document. That is correct for the one frame a theme
   * swap takes and catastrophic for any longer — it does not merely disable the
   * theme fade, it disables *every transition in the product*: button hovers,
   * card lifts, accordion chevrons, progress bars. The app renders perfectly and
   * responds to nothing.
   *
   * Which is exactly what was happening, because removal was scheduled on
   * `requestAnimationFrame` and **rAF does not fire in a hidden tab**. Open the
   * app in a background tab — a restored session, a cmd-clicked link — and the
   * class is applied before paint and then never removed for the entire life of
   * the page. Nothing errors. Nothing looks broken in a screenshot.
   *
   * Two changes make that unreachable:
   *
   * 1. The first run does not suppress at all. There is nothing to suppress on
   *    mount — the pre-paint script already set the theme, so no property is
   *    mid-transition. Suppression is only meaningful for an actual *change*.
   * 2. Removal has a timer backstop as well as the frames. `setTimeout` fires in
   *    hidden tabs; rAF does not. Whichever wins, the class comes off.
   */
  const firstRun = React.useRef(true);

  React.useEffect(() => {
    const root = document.documentElement;
    const suppress = !firstRun.current;
    firstRun.current = false;

    if (suppress) root.classList.add("theme-switching");
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved;

    if (!suppress) return;

    const release = () => root.classList.remove("theme-switching");

    // Two frames: one to flush the class change, one to let styles settle.
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(release);
    });
    // The backstop. Cheap, and the only path that survives a hidden tab.
    const timer = window.setTimeout(release, 120);

    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
      window.clearTimeout(timer);
      // Never leave the document with transitions disabled, whatever the reason
      // this effect is being torn down.
      release();
    };
  }, [resolved]);

  const setPreference = React.useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    setResolved(next === "system" ? systemTheme() : next);
    try {
      if (next === "system") localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private browsing — the choice just won't persist.
    }
  }, []);

  const value = React.useMemo(
    () => ({ preference, resolved, setPreference }),
    [preference, resolved, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = React.useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
