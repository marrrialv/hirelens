import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/*
 * `next lint` was removed in Next 16, so `npm run lint` had been a dead
 * command — the script existed and nothing ran. This is the configuration the
 * Next docs prescribe for 16, plus the project's own decisions below.
 */
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    /* The browser extension is plain MV3 JavaScript with its own globals. */
    "extension/**",
    "public/**",
    /* Vendored tooling for the editor's design skills — not shipped, not ours. */
    ".claude/**",
    ".agents/**",
  ]),
  {
    rules: {
      /*
       * Warnings, not errors, for two React 19 rules.
       *
       * `set-state-in-effect` fires on every hydration gate in the codebase
       * (`useEffect(() => setMounted(true), [])`) and on the observer hooks
       * that degrade to "visible" when no IntersectionObserver answers. Both
       * are the documented pattern for what they do; the rule's concern —
       * cascading renders — does not apply to a one-shot boolean. Kept as a
       * warning so a *new* instance is still noticed in review.
       *
       * `refs` flagged four sites, three of them ref reads inside callbacks
       * rather than during render. The one genuine render-time write (the
       * interview orb) was fixed; the rule stays on as a warning for the rest.
       */
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
]);
