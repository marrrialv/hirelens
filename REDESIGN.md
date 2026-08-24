# HireLens — full-app redesign

Audit completed 2026-08-15. Phase 1 of the six-phase brief. **No Phase 2 work has
started**, deliberately: a half-migrated type scale is worse than no migration.

---

## Scope

**20 routes**

```
/  /pricing  /example  /onboarding  /signin  /signup
/dashboard  /analyze  /compare  /profile  /settings
/applications  /applications/[id]  /applications/board
/interview  /interview/[id]
/analysis/[id]  …/company  …/cv  …/interview
```

**66 components** — `analysis/` 21 · `marketing/` 19 · `app/` 13 · `ui/` 4 ·
`interview/` 3 · `motion/` 3 · `theme/` 2 · `auth/` 1

**4 API routes** — `/api/analyze` `/api/cv` `/api/interview` `/api/search`

---

## Findings, ordered by leverage

### 1. There is no type scale — 29 distinct hard-coded sizes

Measured across 77 app-side `.tsx` files (marketing excluded):

| size | uses |
|---|---|
| `text-[14.5px]` | 113 |
| `text-[14px]` | 106 |
| `text-[13.5px]` | 49 |
| `text-[13px]` | 40 |
| `text-[16px]` | 20 |
| `text-[34px]` | 15 |
| `text-[20px]` | 13 |
| `text-[15px]` | 12 |
| `text-[12px]` | 12 |
| …plus 20 more | |

`14.5px`, `14px` and `13.5px` are three sizes doing one job. This is the main
reason pages read as independently designed. The Display / H1 / H2 / H3 / Body /
Secondary / Caption / Metadata hierarchy does not exist — every size is a local
decision, made 400+ times.

**Fix:** eight named tokens in `tailwind.config.ts`, then migrate. Mechanical
and safe; touches every route.

### 2. Colour is already healthy — do not rebuild it

- **851** token-based colour uses vs **38** raw literals
- **32** CSS variables already defined in `globals.css` (`--ink-strong`,
  `--accent`, `--positive`, `--line`, `--shadow-float`, …)
- Most raw literals were introduced late (the orb, the `.panel` gradients) and
  are intentional one-offs

The palette in the brief is largely already implemented and close to target.
Phase 2 should **not** touch colour beyond promoting a few literals to tokens.

### 3. Radius — 6 values

`rounded-full` 77× (pills/dots, legitimate) · `lg` 21× · `xl` 15× · `md` 3× ·
`2xl` 2× · `sm` 1×. Real problem is `lg` vs `xl` on equivalent surfaces.

### 4. Padding — 10 values

`p-5` 32× and `p-4` 12× compete for the same card role.

### 5. Component duplication

- **Five** components render score data: `score-display`, `score-breakdown`,
  `score-composition`, `score-waterfall`, `dimension-summary`
- **Two** answer the requirement question: `match-explorer` (older) and
  `coverage-grid` (newer). Only `coverage-grid` is wired in; `match-explorer`
  is now dead
- `reveal.tsx` exists in **both** `analysis/` and `motion/`

---

## Phase order

1. ~~**Type scale**~~ — **DONE.** See "Step 1 outcome" below.
2. ~~**Spacing + radius**~~ — **DONE.** See "Step 2 outcome" below.
3. ~~**Consolidate** duplicated components~~ — **DONE.** See "Step 3 outcome".
4. ~~**Global shell**~~ — **DONE.** See "Step 4 outcome".
5. ~~**Route by route**~~ — **DONE.** See `Step 5 outcome`.
6. ~~**Consistency pass**~~ — **DONE.** See `Step 6 outcome`.

---

## Step 1 outcome — the type scale

Ten tokens in `tailwind.config.ts`, each carrying its own line-height and
tracking so a size and its leading can never drift apart again:

| token | size | replaced |
|---|---|---|
| `display` | clamp 44→76 | marketing 76/64/58/54/52/44/40 |
| `figure` | 56 | app score numerals 64/56 |
| `figure-sm` | 44 | app numerals 46/44/40 |
| `h1` | 34 | 34, 32 |
| `h2` | 26 | 30, 28, 26, 24 |
| `h3` | 20 | 22, 20, 19 |
| `lead` | 17 | 18, 17, 16.5, 16 |
| `body` | 14.5 | 15.5, 15, 14.5, 14 |
| `caption` | 13 | 13.5, 13, 12.5 |
| `meta` | 11.5 | 12, 11.5, 11, 10.5 |

`hero` and `section` (marketing, pre-existing, still used) were kept and given
the tracking they lacked. `2xs` had zero uses and was deleted.

**`figure` is deliberately separate from `display`.** Both are large, but a
marketing headline should scale with the viewport and a score inside a fixed
188px ring must not — clamping it pushes the number out of its own container on
a narrow screen.

Measured result:

- hard-coded `text-[Npx]`: **572 → 0**
- distinct sizes in source: **33 → 12**
- overrides fighting the scale (`leading-[]`/`tracking-[]`): **14 → 1**
- Tailwind default-scale classes (`text-sm`/`lg`/`xl`/`2xl`): **23 → 0**
- distinct sizes *rendered* on the landing page: **12 → 10, none off-scale**

Two sources were missed by a naive JSX-only migration and are worth remembering
for later phases:

1. **`globals.css`** — `.eyebrow` hard-coded `12.5px` and survived, because the
   migration only walked `.tsx`.
2. **`body` had no font-size**, so any unclassed text fell back to the browser's
   16px. It is now `text-body`.

New `.overline` utility replaces a six-site duplication of
`text-meta font-medium uppercase tracking-[…]` that used **four different
tracking values** for one idea.

## Step 2 outcome — spacing and radius

The radius steps were already product-specific. What was missing was a rule for
*which* to use, so `rounded-lg` (17×) and `rounded-xl` (11×) were both being
applied to the same bordered-surface role. The rule, now in
`tailwind.config.ts`:

```
2xl (20)  hero surface — at most one per page
xl  (16)  top-level panel or card
lg  (12)  a surface *inside* a panel — quote well, inset row
md  (8)   controls — buttons, inputs, square chips
sm  (4)   incidental marks
```

**A nested surface is always one step tighter than its parent.** That is why
`lg` and `xl` both survive at 25× and 24× — they were never wrong, only wrong
when used interchangeably at the same depth.

Measured:

- padding values: **12 → 9** (`p-3.5` was a 14px nudge, not a step; `p-7`/`p-9`
  were three values for one hero role)
- `3.5` half-steps across padding/gap/space-y: **10 → 0**
- arbitrary `rounded-[…]`: **2 → 0**
- off-scale radii *rendered*: **2 → 0** (`48px`, `22px`)
- hard-coded radii in CSS: **2 → 0** (`.panel` and `.panel-hero` now call
  `theme(borderRadius.*)` instead of restating 16px and 22px)
- pill radius spellings: `999px` and `9999px` → one

Rendered radii on the landing page are now exactly `9999px`, `20px`, `16px`,
`6px` — every one on the scale.

**Left alone deliberately.** `gap-1.5` (42×) and `gap-2.5` (26×) look like drift
and are not: 6px is the correct icon-to-label gap and 10px the correct chip gap.
Merging them to `gap-2` would have been consistency for its own sake. `p-5`
(41×) vs `p-4` (21×) likewise map to two real roles — standard card and compact
tile.

## Step 3 outcome — consolidation

**Analysis components: 21 → 13.** Eight deleted after verifying zero importers
by resolved path (not by filename, which is ambiguous — six files are called
`page.tsx`):

`dimension-summary` · `evidence-map` · `match-explorer` · `score-waterfall` ·
`threshold-gauge` · `analysis/reveal` · `score-display` · `skill-match`

### The `/example` drift — the real find

`/example` is the public "see a full analysis" page, and it was rendering
`ScoreDisplay` and `SkillMatchTable` — components the product itself had
replaced. **A prospect was being shown an interface that no longer existed.**

It now renders `Verdict`, `ScoreComposition`, `CoverageGrid` and `Risks` off the
same `buildDiagnostic` the app uses. This is what made `score-display` and
`skill-match` dead: they were only alive because one stale page still pointed at
them. The page can no longer drift — it breaks if the product changes.

### The two `Reveal`s

Both exported a component named `Reveal`. Alongside them sat `RevealGroup`,
`RevealItem`, `HoverLift` and `RevealList` — **zero call sites between them.**

The merge kept the CSS implementation, and that was the point rather than a
detail. The version in `motion/` used `initial="hidden"` + `whileInView`, which
hands opacity to the animation library: if the observer never fires — hidden
tab, suspended frame loop, failed hydration — content stays at `opacity: 0`
permanently. The landing page has **41** of these. A CSS transition inverts the
failure: the resting state is the visible one.

Also dropped `as`, a four-way polymorphic prop with zero call sites whose only
lasting effect was a ref type nothing could satisfy.

### Gotcha for later phases

Deleting a component leaves Tailwind's watcher holding a stale path and every
route 500s with `ENOENT … match-explorer.tsx`. The production build is fine —
it is dev-server cache only. Fix: stop the server, `rm -rf .next`, restart.

## Step 4 outcome — the global shell

### `PageHeader`

Eight routes had each rebuilt the page header by hand. The `h1` was already
identical everywhere (`display text-h1 text-ink-strong`) — **the wrapper was
not**: `mb-7` on one, `mb-8` on four, nothing on two, an action slot on some.
So the one measurement that should be identical on every route in the product,
the distance from page title to content, was the thing that varied.

`PageHeader` now lives in `ui/primitives.tsx` beside `SectionHeading` and
mirrors its API deliberately — same prop names, same action slot, one level up.
A page has one; a section has the other. Description size also unified: it was
`text-body` on seven pages and `text-lead` on one; `lead` (17px) is correct for
a page intro.

Migrated: dashboard · applications · applications/board · compare · analyze ·
interview · profile · settings.

### The type-scale blind spot

Step 1 cleared 572 hard-coded sizes and reported zero remaining. It had missed
**five arbitrary `clamp()` headings**, because the migration regex matched
`text-[Npx]` and these were `text-[clamp(…)]`:

`/pricing` · `error.tsx` · `not-found.tsx` · a marketing `page.tsx` ·
`ambient.tsx` · `engine-pipeline.tsx`

All now on `section` or `display`. **Arbitrary text sizes across the codebase:
0** — this time verified against `text-\[(?!hsl|var|#)` rather than a px pattern.

### Container widths

Four widths for app routes collapsed to three real roles:

| role | width | routes |
|---|---|---|
| overview / data | full container | dashboard, applications, board, compare, interview |
| focused / form | `max-w-3xl` | analyze, settings, profile, interview/[id] |
| detail | `max-w-5xl` | applications/[id] |

`profile` was the outlier at `max-w-4xl` while being the same kind of page as
`settings`. Now aligned.

### Verified

All 20 routes respond. Public: `/` `/example` `/pricing` `/signin` `/signup` =
200. Signed in, all eight migrated app routes = 200 with an identical `h1`
class, and the dashboard / applications / board action buttons survived the
move into the `action` prop.

## Step 4 outcome — the global shell

**New `PageHeader` primitive**, mirroring `SectionHeading`'s API. Eight routes
had each rebuilt this by hand. The `h1` was identical everywhere; the wrapper
was not — `mb-7` on one, `mb-8` on four, nothing on two, with the action slot
present on some. So the one distance that should be identical on every route in
the product, page title to content, was the thing that varied.

Migrated: dashboard, applications, board, compare, analyze, interview, profile,
settings. All eight verified 200 with `display text-h1 text-ink-strong`, and the
action buttons (Analyze a job / Board view / List view) confirmed intact.

**Type-scale blind spot found.** Step 1 matched `text-[Npx]` only, so five
`clamp()` sizes survived — in `/pricing`, `error.tsx`, `not-found.tsx`, and two
marketing components. All now on the scale. **Arbitrary text sizes: 0.**

**Container widths: 4 roles → 3.** `profile` sat at `max-w-4xl` while `settings`
— the same kind of form page — sat at `max-w-3xl`. Roles now:

- full width — dashboard, applications, board, compare, interview
- `max-w-3xl` — forms and focused reading: analyze, settings, profile, interview/[id]
- `max-w-5xl` — detail: applications/[id]

## Step 5 outcome — route by route

The highest-leverage change in the whole redesign was one file.

`Card` is used **35× across 16 files** and rendered
`rounded-xl border border-line bg-surface` — flat — while the analysis page had
`.panel` with its gradient, lit top edge and violet-tinted depth. Sixteen files
were one class away from matching, and the fix was never to visit sixteen files.
`Card` now *is* `.panel`.

`tone="filled"` deliberately does **not** inherit the gradient: it is a tinted
surface sitting *on* a panel, and two gradients at the same depth cancel out.

Also converted, all top-level or floating surfaces: the applications table
(header row no longer tints; rows lift into `accent-soft` on hover instead of
grey), the pricing comparison table, board cards, the command palette, toasts,
and the score-outcome chart frame.

Verified: every route renders panel surfaces, **zero flat cards remain**.

## Step 6 outcome — consistency pass

Re-ran every check the earlier steps established:

| check | result |
|---|---|
| hard-coded px font sizes | **0** |
| arbitrary `text-[…]` | **0** |
| Tailwind default text classes | **0** |
| arbitrary `rounded-[…]` | **0** |
| distinct type tokens in use | **12** |
| off-scale text on any rendered route | **0** |

Two apparent failures were **false positives from an over-broad regex**, and
were left alone rather than "fixed" to make a number go green:

1. **31 `3.5` steps** — `py-3.5` (22×), `px-3.5` (9×). Step 2 removed `p-3.5`
   because 14px *box* padding competed with the `p-4`/`p-5` card roles. `py-3.5`
   is a different role: row rhythm in tables and lists, used consistently. Not
   drift.
2. **14 "flat bordered surfaces"** — nearly all are *nested* surfaces at
   `rounded-lg`, which is exactly what step 2's nesting rule prescribes. The
   check flagged any bordered surface; the rule says a nested one stays one step
   tighter. One genuine case hid among them (the pricing table, a top-level
   surface still flat while the applications table had been converted) and that
   one was fixed.

All 11 routes verified 200 with panel surfaces and zero off-scale text.

## Phase 2 — the visual direction

Steps 1–6 were plumbing: one type scale, one spacing scale, one surface, shared
components. Phase 2 is the character that sits on top.

### A tension worth naming

Step 5 made **every** `Card` a bordered, shadowed panel. The visual direction
says *"stop designing everything as a grid of boxes"* and *"use borders very
sparingly."* Unifying the surface was right; making everything a box is not the
same thing, and the two pull against each other. Phase 2 starts undoing the
second without giving up the first.

### What changed

**The type scale's top end.** `h1` 34→**40**, `h2` 26→**30**, `h3` 20→**22**,
`lead` 17→**18**. An editorial voice comes from the *step* between a title and
its body, and 34→14.5 is a nudge, not a step. Tracking tightens as size grows —
optical, not decorative: the letter-spacing that makes 14px readable makes 40px
look loose.

**Whitespace.** Page containers `py-9` (36px) → `py-12 sm:py-16` (**48/64px**)
across all 12 routes, and section rhythm `space-y-10` → `space-y-14`. "Too
compressed" was the specific complaint; 36px of page padding was the specific
cause.

**The dashboard KPI strip — the most dashboard-looking thing in the product.**
Four numbers, each in its own cell of a bordered grid. Now an editorial row:
figures at 44px, labels beneath, separated by `gap-x-16` and a single hairline
rule rather than four containers. The numbers were never hard to find; they were
just wearing a box each.

### Second pass — motion system + de-boxing

**One easing curve, one duration scale.** `lib/motion.ts` already declared the
house curve for anything animated in JS, but CSS could not read it — so every
transition written in a stylesheet or `style` prop picked its own. Three
different ease-outs were doing one job: `0.16/1/0.3/1` ×10, `0.23/1/0.32/1` ×5,
`0.22/1/0.36/1` ×3, plus a dozen ad-hoc durations.

CSS custom properties now mirror the module exactly — `--ease-out`,
`--ease-in-out`, `--dur-instant` through `--dur-deliberate`. **Competing curves:
3 → 0.**

> Worth remembering: the migration regex rewrote the curve *inside its own token
> definition*, producing `--ease-out: var(--ease-out)` — circular, resolving to
> empty, silently removing easing from every transition that used it. Caught by
> reading the computed value in the browser rather than trusting the diff.

**De-boxing, by judgement not by rule.** For each surface: *does this border
communicate grouping or hierarchy?*

Removed — the border duplicated a grouping that already existed:

- settings **Account** and profile **Roles detected** — `divide-y` already
  separates the rows; a box around them is a second, redundant signal. Now a
  top rule and dividers, which reads as a table of values rather than a card.
- settings **Appearance**, profile **CV upload** and **Your search** — single
  widgets under their own headings. The heading already separates them.

Kept — the border does real work:

- profile's **side-by-side pair** — two parallel objects; the border is what
  distinguishes them from each other.
- profile's **caution callout** — the border carries semantic meaning.

Measured: settings **7 → 3** panels, profile **5 → 2**, with divider rules
taking over the grouping.

### Third pass — repetitive panels become lists

The heaviest routes were not the ones with complicated content; they were the
ones repeating one card shape. `/interview` rendered **16 identical panels**,
each restating company / role / badge / metadata / two buttons.

**`/interview` — 16 panels → 0.** Now a divided list: the company leads at
`h3`, the role sits beside it, everything else recedes to `caption`, and the
best-answer score is the only figure so it carries weight instead of a badge.
A rule between rows groups them exactly as well as sixteen borders did, and the
eye can run down the column of company names.

**Dashboard "Do this next" — 3 cards → a list.** These opened with the company
name, so the first thing read on the most important block of the dashboard was
its least useful part. The action sentence now leads at `lead`; company and
stage become the context they always were. The arrow shifts on hover.

Cumulative, this pass and the last:

| route | panels before | after |
|---|---|---|
| `/interview` | 16 | **0** |
| `/settings` | 7 | **3** |
| `/dashboard` | 7 | **4** |
| `/profile` | 5 | **2** |

Divider rules went up as borders came down — grouping moved from boxes to
whitespace and hairlines, which is the whole point.

### Fourth pass — the colour system, and the cause of the boxing

**`--canvas` and `--surface` were both `0 0% 100%`.** Identical. So a panel
sitting on the page was invisible unless something drew a line around it.

That single fact is the root cause of everything the de-boxing passes have been
undoing: **the border was never a design choice — it was the only way to make a
surface exist.** No amount of removing borders would have worked while the page
and the things on it were the same colour.

| token | before | after |
|---|---|---|
| `--canvas` | `0 0% 100%` (pure white) | `264 24% 99.2%` — off-white, faint violet cast |
| `--surface` | `0 0% 100%` | unchanged — true white |
| `--raised` | `0 0% 97.6%` neutral | `264 18% 97.6%` — same cast |
| `--line` | `0 0% 93.7%` neutral grey | `264 18% 92.5%` |

A surface now reads as raised because it is **lighter than its background**,
which is how paper works and how a premium light interface separates content
without outlining it. The cast is violet-leaning to sit with the accent and the
already-tinted shadows; a neutral grey line on a violet-cast page reads faintly
yellow-green, which is the same reason the shadows were tinted in the first
place.

**Dark mode was already correct** on the canvas/surface distinction (8% vs
10.5%) — only light mode was broken. Its cast was hue 120 (green) against a
violet accent, so it now shares the 264 cast: two themes, one product.

**Left as-is deliberately.** `--accent` stays at `265 62% 52%` rather than the
brief's `#8B5CF6` (≈`262 83% 68%`). It carries body-size link text and badge
labels, where it must clear 4.5:1 on white and on its own soft tint; the
brief's lighter violet does not. The brief called these values directional.

Verified: **0 contrast failures in light and dark**, compositing through
translucent layers rather than stopping at the first background — the naive
check reported a false failure on the glass nav, where near-black text on a 55%
white film actually measures 19:1.

### Fifth pass — typography, and a bug the scale itself created

**`cn()` was silently deleting the type scale.**

`tailwind-merge` resolves conflicts by class *group*, inferring the group from
the name. It knows `text-lg` is a size and `text-red-500` is a colour. It had
never heard of `text-figure`, so it guessed — and guessed colour, putting it in
the same group as `text-caution`.

`cn("text-figure", "text-caution")` therefore emitted only `text-caution`. The
score on the analysis hero — the largest number in the product — was rendering
at the inherited **15px instead of 56px**. Nothing errored; the class was simply
absent from the DOM. Every `cn()` call pairing a scale token with a text colour
had the same hole.

Fixed by declaring the scale to `extendTailwindMerge` in `lib/utils.ts`. Verified
the class now survives: `display tabular absolute text-figure leading-none
text-caution`, computed **56px**.

This is a hazard the scale introduced in step 1 and nothing caught for five
passes, because a missing size is invisible in source — it only exists in the
rendered DOM. Any new token added to `fontSize` must also be added there.

**Type distribution, measured on the dashboard**

`body` was 14.5 and `caption` 13 — 1.5px apart, producing 77 nodes at one size
and 76 at the other, reading as one undifferentiated tier. `body` moved to
**15**, opening a 2px step. The scale now renders as seven distinct tiers:

```
44  figures        40  h1        30  h2        18  lead
15  body           13  caption   11.5 meta
```

**Not chased:** 45% of dashboard text sits at or below 13px, and it stayed
there. Those nodes are KPI labels under 44px figures and metadata lines under
action sentences — text that *should* be small. Inflating them to improve the
number would have flattened the hierarchy, which is the opposite of the brief.

**The score as focal point.** The band label rendered at 44px beside the score;
close enough that the eye had two focal points and settled on neither. Band
moved to `h2` (30px), giving a **1.87:1** ratio to the score. It remains the
page's `h1` semantically — visual weight and heading level are different
questions.

### Sixth pass — spacing

Measured on the rendered page rather than from source classes, which the
`cn()` bug proved unreliable.

| | before | after |
|---|---|---|
| page container | `py-9` → 36px | **64px** top and bottom |
| between major sections | `mt-8` → 32px | **64px**, uniform across all six |
| card interior | `p-5` → 20px | **24px** |

32px between two major sections is a paragraph break, not a section break —
which is most of why the app read as compressed even after the type scale
landed.

**The scale is genuinely consistent.** The whole dashboard renders with **five
distinct spacing values** — 12, 16, 20, 24, 64 — every one on the 4px base.

`<Card p-5>` reached **0 occurrences**, marketing included, so a card interior
is 24px everywhere in the product rather than 20 in the app and 20-or-something
on the landing page.

**Fixed in passing:** de-boxing the profile roles list left its rows inset
`px-5` from a box that no longer existed, while its header sat at `px-0` — the
two were misaligned by 20px. Both now sit flush.

### Not finished

Routes still carry **14–20 bordered surfaces each**. The dashboard strip was the
clearest single offender and is done; the systematic pass — deciding per section
whether a box is earning its keep — is not. Settings and profile are the next
candidates: `SectionHeading` + `Card` repeated, where the heading and whitespace
already separate the content.

### Seventh pass — borders and shadows

Borders sparingly; soft shadows; separation by contrast and spacing rather than
by enclosure.

**Measured first.** Every border was already 1px and there were zero
panels-inside-panels at the top level — but the analysis page rendered **98
bordered elements**, because separation was being drawn by outline in places
where nothing needed outlining.

**The canvas was doing no work.** `--canvas` and `--surface` were both
effectively white, so a panel was invisible without its border — the border was
load-bearing by accident. Deepening the canvas to `264 26% 98.4%` produced a
**4.09%** luminance step (was 0.8%), which let `.panel`'s border drop to half
opacity and still read.

That threshold, **~1.041 contrast ratio**, became the bar for every surface: if
a surface clears it against what it sits on, it does not need a line around it.

| | before | after |
|---|---|---|
| bordered elements, `/example` | 98 | **67** |
| nested boxed surfaces | 15 | **10** (all pills and chart fills — no cards) |
| distinct border widths | 1px, 2px | unchanged — no heavy outlines existed |

**What lost its box, and why:**

- **Verdict stats** — three `.panel` tiles inside the verdict panel. Now three
  columns divided by one hairline. The reader already knew they belonged
  together, because they were together.
- **Coverage tiles** — sixteen outlined rectangles is sixteen lines to cross
  before the first word, and the outline was never what carried the state. Now
  tint + dot + ticks, with the ring reserved for the selected tile.
- **Risk excerpts** and the **coverage advice callout** — quotations marked the
  way prose marks them, with a rule down the left margin.
- **`ScoreBreakdown`** — was hand-rolling `border + bg` instead of `.panel`,
  which is exactly why it drifted out of theme when the tokens moved.
- **`ScoreComposition` readout** — had a rule sitting on top of a tint. Two
  separators for one edge.

**The systemic fix: `Note`.** Nine screens had each hand-built the same aside —
`rounded-lg border border-<tone> bg-<tone>-soft p-4` — almost always inside a
`Card` that was itself an outlined rectangle. Two boxes to deliver one sentence.
`Note` (in `primitives.tsx`) draws it as a left rule with a wash that fades to
transparent, so it has no right or bottom edge and cannot read as a second card.
All nine converted; `rounded-lg border …-soft` callouts now number **0**
app-wide. The two marketing mockups showing the same content were converted too,
so the advertisement still matches the interface.

**Two real bugs surfaced, both invisible in source:**

1. `.panel` hard-coded `hsl(0 0% 100%)` with no dark override. Since `Card` uses
   `.panel`, **every surface in the app was white in dark mode** with light text
   on it. Fixed to `hsl(var(--surface))`, plus a `.dark` gradient reversal —
   `--raised` is *lighter* than `--surface` in dark, so the direction must flip
   or panels light from below.
2. Nine more hard-coded light values (`bg-white/60`, literal light-HSL tile
   gradients) that could not adapt to theme at all.

Together these were **32 dark-mode AA failures**. Both themes now audit at **0**
on `/` and `/example`, contrast composited through translucent ancestors rather
than read off the nearest opaque parent.

**One deliberate trade.** The deeper tile tints dropped the Required/Preferred
label from 4.6:1 to **4.21:1**. It moved to `ink-muted` rather than lightening
the tint — the tile needed the contrast more than that label needed to be quiet,
and it is a label worth reading.

### Eighth pass — motion and micro-interaction

The headline finding was not a missing animation. It was that **every transition
in the product was disabled**.

`.theme-switching` puts `transition: none !important` on every element and
pseudo-element, correctly, for the one frame a theme swap takes. Its removal was
scheduled on `requestAnimationFrame` — and rAF does not fire in a hidden tab. A
page loaded in a background tab kept the class for the life of the document.
Measured on `/dashboard`: **0 of 688 elements could transition**. Every hover,
lift, chevron and progress bar in the app was dead, and nothing errored.

Fixed by not suppressing on first mount at all (nothing is mid-transition when
the pre-paint script has already set the theme) and by adding a `setTimeout`
backstop, which fires in hidden tabs where rAF does not. Verified: **688 of 688**
elements can transition, suppression still engages on a real swap and releases
afterwards, 0 elements left disabled.

**Then the actual work:**

| | before | after |
|---|---|---|
| `Button` states | hover, disabled | hover, **press**, **loading**, disabled |
| hand-rolled `Loader2` spinners | 3 files | **0** |
| route transitions | none | `(app)/template.tsx` |
| `Improvements` at rest | all 5 fully expanded | ranked list, first open |

`Button` gained `active:scale-[0.97]` and a real `loading` prop — it disables,
sets `aria-busy`, and centres the spinner *over* an invisible copy of the label
so the button keeps its exact width and the text never jumps.

`Improvements` was the wall of text the brief names: five recommendations each
rendering a quotation, two paragraphs and a full evidence trail at once. It now
uses the same disclosure grammar as `Risks` — header toggles, first item open,
evidence one level deeper behind "Show the evidence (n)" — so two adjacent
sections of one page teach one gesture rather than two.

### Eighth pass, completed — the analysis sub-tabs

The eighth pass had stopped at the Overview tab. `Reveal` count on
`company`/`cv`/`interview` was **0**, `aria-expanded` was **0**.

**Bars that never revealed.** Three components hand-rolled a track instead of
using `Meter`, and each carried a `transition-[width]` while rendering at its
*final* width — so there was nothing to transition from and they only animated
if the score changed, which it never does. `score-breakdown`, `EvidenceStrength`
and the simulator rubric now all use `Meter`: they grow from zero on scroll and
carry the `progressbar` role and value text they were missing. `/example` audits
at **7 progressbars, 7 with accessible names**.

**CV tab.** Every suggestion rendered all four of its parts at once — original,
replacement, reasoning, and the figure the candidate must supply — inside a card,
stacked. Now an accordion keyed on the *recommended line*, because that is the
deliverable; what it replaces and the argument for it open on demand. Same
grammar as `Risks` and `Improvements`.

**Company tab.** Deliberately *not* made expandable: these claims are single
sentences, so collapsing them would hide the content and reveal nothing. The
interaction it wanted was the distinction it already made — every claim is
`observed` (traceable to public material) or `inferred`, and that labelling sat
in a badge doing nothing. A shared filter across all three claim groups now
answers "what do you actually *know* about this company?" in one click, with
counts on the controls so the choice is informed. Six bordered card headers
became headings over divided lists.

**A hardcoded light gradient, found in passing.** The analysis header band was
three literal light HSL gradients with no dark variant — in dark mode a
near-white strip across the top of every analysis page. Same class of bug as
`.panel` and `.panel-interactive`. Rebuilt from `--accent` and the surface
tokens.

**The audit method itself had to be fixed.** Two false readings came out of this
pass, both worth recording:

1. `bgOf` only walked `background-color`, so any element sitting on a *gradient*
   was measured against the page background instead. That is what reported the
   header band as passing before, and as failing at 1.04:1 after.
2. More subtly: **fixing the stuck `.theme-switching` bug broke the dark-mode
   audit.** While transitions were globally disabled, toggling `.dark` changed
   colours instantly and measurements were accurate. With transitions live, and
   `document.timeline` frozen in a non-rendered tab, every `transition-colors`
   element sits at its *starting* colour forever — so the audit read light-theme
   text on a dark-theme background and reported failures that do not exist.

   The audit now adds `.theme-switching` before toggling, which is exactly what
   the product does during a real swap. Both sub-tabs: **0 failures, both
   themes.**

### Tenth pass — the dashboard

Six sections, every one an `h2` with 64px above it. A chart about conversion
rates arrived with the same authority as the one thing to do today, so the page
answered "where do I stand" only if you read all of it.

**Three weights now, not one:**

1. **What needs your attention** — the primary block. The most space, the only
   accent CTA above the fold, the only surface that lifts on hover.
2. **Your applications** — the list.
3. **How your search is going** — pipeline, score validity, recurring gaps and
   patterns were four top-level sections; they are one, with `h3` subheadings,
   below a rule. Same information, correctly ranked.

**`Attention` replaces the "Do this next" list.** That list rendered three
`nextAction` strings — "Follow up with the recruiter" — true, generic, and
identical to what any job-search app would say. The new block shows the real
finding for the weakest *live* analysed application: the listing's own words, the
closest line in the CV or the stated absence of one, the strength score, and the
modelled delta. Everything in it is quoted from `buildDiagnostic` on the stored
analysis — the same call the analysis page makes, so the two cannot disagree.
Where there is no CV line it says so in those words rather than paraphrasing a
near-match into something that sounds like evidence. Returns `null` and renders
nothing when there is no finding.

**`ApplicationsList` replaces `ApplicationsTable`** at both call sites
(`/dashboard`, `/applications`); the old component is deleted. A list that aligns
like a table rather than a table drawn like one — the alignment survives, because
scanning a column for the weakest application is what a table was actually doing
for us; the bordered panel, header rule, per-row divider and filled stage pill do
not. Stage is a 6px dot plus a label instead of a badge, so six saturated shapes
stop competing with the score that actually ranks these rows.

| | before | after |
|---|---|---|
| markup | `<table>` in a bordered panel | `<ul>` of `<a>` rows on a grid |
| mobile | `min-w-[640px]`, scrolls sideways | stacks; **0px** horizontal overflow |
| hover | background tint | tint + accent edge scales in + arrow slides |
| fields | 5 | 6 (adds last activity) |

Header and row grids measure identically (`680px 80px 120px 96px 16px`), so the
hybrid genuinely aligns. Both themes audit at **0** contrast failures, and the
page has **0px** horizontal overflow at 375px.

### The applications list was showing stale numbers (schema 9)

Chasing "why does the dashboard say Unknown company" found something much worse.

`company`, `role`, `location` and `score` are denormalised onto the application
row so the list can render without loading twenty analyses. Nothing was
refreshing those copies when `migrate()` rebuilt the analyses beneath them — so
**seven schema versions of parser and scoring fixes reached the analysis page and
stopped there.**

On the development dataset, **13 of 19 applications disagreed with their own
analysis.** Three by around 50 points:

| application row | its analysis |
|---|---|
| 27 | 79 |
| 27 | 82 |
| 27 | 74 |
| company `"Senior Counsel, Registered Funds"`, role `"Role"` | company `"Unknown company"`, title `"Senior Counsel, Registered Funds"` |

That last row is an old parser's output preserved for weeks after the parser was
fixed. And the 27-vs-79 pairs were being rendered as "application strength" a few
hundred pixels apart on the same screen.

`migrate()` now refreshes the derived fields from the rebuilt analysis and
`SCHEMA_VERSION` is 9. `stage`, `nextAction`, `notes`, `appliedAt` and `timeline`
are the user's own and are untouched — `nextAction` especially, since it is
seeded from the analysis but editable afterwards. Verified after the migration
ran: **0 of 19 drifted**, average strength corrected 56 → 68.

This is the same failure mode as the requirement-parser fix that "changed
nothing": the fix was real, the stored copy was not updated. It is worth assuming
that any derived value written into a second table has this bug until proven
otherwise.

**"Unknown company" was never a parse failure.** Both listings genuinely contain
no employer — the pasted text starts at the job title and runs to the EEO
boilerplate. The parser returned its sentinel and recorded an honest warning
("Company name was not stated in the text provided"). The defect was that the UI
rendered the sentinel in the slot where real names go, at the same weight as
"Spotify". `UNKNOWN_COMPANY` and `hasNamedCompany()` now live in `types.ts`, the
three literal comparisons point at them, and the list leads with the role and
states the absence quietly underneath.

**`Risk.title` is a bare noun by design** — "the thing at risk", with the
instruction kept in `fix`. That reads correctly in the analysis accordion beside
an impact badge, and as a fragment when promoted to a standalone heading
("financial services industry"). Fixed in `Attention`, not in the builder.

### Eleventh pass — the analysis hero

The hero was a 188px animated arc in the left column with the band, prose and
three stats in the right. Two problems, and they compound:

**The arc and the number encode the same quantity.** The hero spent its largest
element repeating its second-largest — and a circle is a poor scale to read a
value off, which is exactly why the number had to be printed in the middle of it.
It also fixed the composition into two columns, so the reading order was
"picture, then words" when the words are the answer.

Now typographic. `Application strength` → the figure → the scale → the band → one
plain sentence → the two calls to action.

| | before | after |
|---|---|---|
| score | 56px inside a ring | **76px**, the page's single focal point |
| score : band ratio | 1.87 : 1 | **2.53 : 1** |
| `/100` | removed (it pushed the figure off the arc's centre) | back, at 30px — with no ring, nothing else states the scale |
| scale | 188px arc | 1px track, `role="progressbar"`, fills to the score |
| CTAs | outside the panel, below it | inside the hero |

**A plain sentence, from the band alone.** `BAND_SENTENCE` is written per band so
it can never contradict the score above it, and it describes the *document*
rather than the candidate — this product reads a CV against a listing and has no
basis for a claim about anyone's ability.

**The specifics moved below a rule.** Counts and the headline finding are the
evidence for that sentence, not competitors to it; a reader who only wanted the
answer has already had it.

**Fixed while here:** the "Why this score" section was labelled *"The three
dimensions that moved it most"* and rendered all seven. A label that miscounts
what sits directly beneath it is worse than no label on a page whose whole
purpose is to be auditable.

Verified on `/example`: 0 contrast failures in both themes, 0px horizontal
overflow, track fills to 67% with correct `progressbar` semantics, and the two
CTAs lay out on one row (12px gap, 44px tall) with room to spare.

### Twelfth pass — "Why this score" explains itself

The section rendered a seven-column weighted chart. It was accurate and it
answered the wrong question: it showed *how the number was computed* when a
reader wants to know *why it came out low*. The reason is that the listing asks
for a set of things and the CV evidences some of them.

`Reasoning` now says exactly that:

> This role states **28 requirements**, 16 of them required. Your CV clearly
> evidences **2**.

then the split three ways — Strong 2 (7%), Partial 8 (29%), Missing 18 (64%),
bar length *is* the count — and every group opens to the requirements inside it.
Selecting one gives four things in a fixed order: what it is, what the listing
said (verbatim, with locator), what the CV says or the stated absence, and what
would strengthen it. The order is the argument, and the layout enforces it — a
reader cannot reach the fix without first seeing what it fixes.

Five match states collapse to three buckets. A reader does not need "adjacent
only" and "claimed only" as separate columns; that distinction belongs in the
detail, and collapsing is what makes the opening sentence sayable. The bucket
that most explains the score opens by default, so the section says something
before it is touched.

The weighted chart moved into "How this score is calculated" beside
`ScoreBreakdown` — both halves of the arithmetic, in the appendix, which is where
an appendix goes.

**The component exposed a parser problem (schema 10).** Rendering requirement
names as chips made bad extractions far more visible than the old table did:

| produced | from |
|---|---|
| `Compensation`, `Competitive`, `based on level`, `location` | "Compensation" / "Competitive, based on level and location." |
| `around consistency` | "…particularly around consistency, idempotency and failure handling" |

All five were scored as gaps the candidate had failed to evidence. Compensation
and benefits lines are no longer mined for requirements, and the existing
leading-word stripper — which already removed articles and conjunctions — now
also removes prepositions. A listing asks for "consistency", never for "around
consistency".

**Over-filtering is a failure too.** The first version used `^compensation\b`,
which also dropped "Compensation analysis for executive pay bands" — a genuine
requirement on a compensation-analyst listing. Tightened to the bare heading and
covered with a 10-case check, including the non-regressions that matter:
"Bonus: experience with Rust" and "Equity research experience" both survive.

**"Requirement by requirement" is folded in.** It rendered the same `skillRows`
as a tile field with the same select-for-evidence drill-down, one screen below a
section that had just said the same thing — the reader met every requirement
twice, in two visual languages, and the second pass added a colour and cost a
screen.

`Reasoning` carries what it was for: the proportions it opened with are now
three labelled bars instead of one stacked strip, and the per-requirement
evidence is the same trail plus the "what would strengthen this" line the tiles
never showed. What is genuinely lost is seeing every requirement at once as a
field of colour; the three bars state that shape more legibly, which is the
trade.

`coverage-grid.tsx` is deleted — no call sites remained. The rail's
`Requirements` entry went with it, since a link to an id that no longer exists
scrolls nowhere; every remaining rail id was checked against the `Stage` ids
actually rendered (5 for 5). Both themes still audit at 0 failures with 0px
horizontal overflow.

### Thirteenth pass — "What could cost you this"

The chain was already right — Requirement → Evidence → Gap → Recommendation, in
that order, with the layout enforcing it. Three things were not.

**It was not an ordered list.** A `div` of `div`s with the rank painted on as
text. These are ranked by modelled impact and the numbers are load-bearing — 01
is what to fix first — so the one thing the section is built around was visible
only to people who could see it. Now `<ol>` / `<li>`.

**The rank was 13px grey type**, the same weight as a timestamp, for the number
that says which of these to do first. At `figure-sm` (44px, `ink/15`) it becomes
the entry point to the row and its column aligns the three titles. It is
`aria-hidden`: the `<ol>` already conveys order, and reading "zero one" before
every finding is noise.

| | before | after |
|---|---|---|
| markup | `div` > `div` | `ol` > `li` |
| rank | 13px | **44px** |
| title | 18px | **22px**, `display` |
| row padding | `px-5 py-4` | `px-6 py-6` |

**Impact moved below the title.** It had been sitting above, so the eye hit
"Critical" before "AWS" — a severity before the thing it was a severity of. The
finding leads; the chip labels it.

**`IMPACT_LABEL` was inconsistent.** `critical: "Critical"` beside
`medium: "Medium impact"` — one label naming a severity, the others naming a
severity *of something*, in the same column. Now all four say "impact".

Verified: `<ol>` with 3 `<li>`, accordion opens one at a time, and the expanded
chain still reads `THE LISTING ASKS FOR → YOUR CV CURRENTLY SAYS → THE PROBLEM →
HOW THIS IS LIKELY TO READ → WHAT TO DO`. Both themes 0 failures, 0px overflow.

### Fourteenth pass — the requirement map

Built into `Reasoning` rather than as a restored section, because
"Requirement by requirement" had just been folded into "Why this score" and
re-adding it would have recreated the duplication that fold removed. One
instrument: the sentence and the state bars answer *why*, the map underneath is
where the requirements are worked.

**Four states, not three.** The previous version collapsed the scorer's five
match strengths into Strong / Partial / Missing, which threw away the most
actionable distinction in the set:

| scorer | reader | means |
|---|---|---|
| `strong` | Strong match | evidenced by a line in the CV |
| `partial`, `weak` | Partial match | something close, not the thing |
| `needs-evidence` | **Unclear** | claimed in the CV, nothing demonstrates it |
| `missing` | Missing | nothing addresses it |

"Unclear" earns its place immediately: on the example, AWS sits there — listed in
the skills section, absent from every role bullet — and the advice is *don't*
move it unless you really did use it in production. Folded into "Partial" that
read as a near-miss to improve rather than a claim to substantiate.

**The bars are the filter.** A separate All/Strong/Partial/Missing control row
beside four proportion bars would be two sets of buttons doing one job. Clicking
a state narrows the map; clicking it again, or "Show all", clears it. Verified:
Strong → 2 rows, Unclear → 4, all → 27.

**Not a grid of boxes.** The tile field this replaces was two dozen identical
rounded rectangles, mostly red — the density that made it unreadable. Rows now
carry a 3px state mark, the name, required/preferred, and evidence strength as
five ticks. Nothing is boxed, so twenty rows do not shout.

Opens filtered to Missing rather than to All: "All" is the neutral default and
the wrong one, because on a weak application it hands the reader twenty rows to
triage themselves.

Evidence chain unchanged and verified: `THE LISTING SAYS → YOUR CV → WHAT WOULD
STRENGTHEN THIS`. Both themes 0 failures, 0px overflow.

### Fifteenth pass — "How it reads to someone else"

Two icon-bulleted panels side by side became one numbered reading, in the same
grammar as the risks list — so "01 is what lands first" means the same thing in
both places.

**The data changed shape, not just the layout.** `FirstImpression` held
`positives: string[]` and `concerns: string[]` — full sentences that were
impressions and evidence welded together. It now holds `ImpressionSignal[]`,
each carrying a short characterisation and the fact that produced it:

| signal | detail |
|---|---|
| Enough experience on paper | 6.8 years, against the 5+ the listing asks for. |
| Performance engineering, demonstrated in a role | Required by the listing, and evidenced by a line in your experience rather than a skills list. |
| Skills claimed but not shown | 4 skills sit in your skills list without appearing in any role. |

Those do different work: the signal is what someone takes away, the detail is
why and is the part that has to be checkable. Every signal is a **fixed phrase
selected by a condition** on data the engine already computed — there is no path
that generates a characterisation, which is what keeps this section from
becoming invented recruiter psychology.

**The framing is an instruction, not a claim.** "Imagine you're the hiring
manager, reading this for the first time" asks the reader to change seats. "The
hiring manager will think…" would be a statement about somebody this product has
never met. The section lives or dies on that distinction, and the caveat under
the open questions still says so outright.

**Fixed drift on `/example`.** The page computes `buildDiagnostic` and was
throwing `firstImpression` and `advantages` away — so the public example was
missing one of the product's strongest sections while its own docstring claimed
it could not drift. Both now render there, which is also the only way this
section can be verified without signing in.

Verified: `<ol>`, six signals in reading order, three open questions, both
themes 0 failures, 0px overflow.

### Sixteenth pass — "Change these first", and the score projection

Each recommendation now leads with the finding at `h3`, an impact chip,
**Estimated improvement +N points**, the effort in minutes, and two controls —
one to model it, one to *See why*.

**The score animates between projections.** `Now 67 → 90`, counting, with the
delta and the total effort beside it. The readout is sticky, because a figure
that scrolls away cannot respond to anything.

**The interaction had to respect how the deltas were built.** `improvement.from`
is the previous item's `to` — the list is a plan modelled *in order*, and the
second figure already assumes the first change was made. Independent checkboxes
would therefore have been wrong: selecting item three alone would show a
projection silently assuming two changes the reader had not selected, and the
arithmetic would not add up under any reading.

So the selection is a **depth, not a set**. Choosing an item means "everything
down to here", the buttons say so — `Model this change`, `Model the first 3` —
and the projected figure is that item's own `to`, a number the model actually
produced rather than one assembled by summing deltas that were never meant to be
summed.

Verified: `67 → 75 (+8, 1 change, 10 min)` → `67 → 90 (+23, 3 changes, 50 min)` →
reset to `67`. Both themes 0 failures with a plan active, 0px overflow.

**Nothing is applied.** This product does not edit anyone's CV, and a score that
moved because a checkbox was ticked would be exactly the fabrication the rest of
the analysis exists to avoid. Every figure is labelled modelled, and the caveat
states that each one assumes the changes above it.

### Seventeenth pass — CV improvement

Already inside the product's design language — `panel`, `overline`, left-rule
quotations, the same accordion grammar as `Risks` and `Improvements`. Two things
the brief asked for were genuinely missing.

**Change highlighting.** Two paragraphs of similar prose side by side leave the
reader to find the difference, which is the work the product should be doing.
`lib/text/diff.ts` is a plain LCS over words — deterministic, local, no model —
tagging each token kept, added or removed. Word-level rather than character:
a character diff on "delivered" → "shipped" marks a scatter of letters and reads
as noise.

Marked quietly, per the restraint pass: removed words struck and dimmed, added
words on a 12% positive tint. A highlighter-yellow diff would make every
suggestion look like a tracked-changes document.

Verified on real data — `Worked on the event pipeline…` → `Built and maintained
the event pipeline…, serving [requests per month].` marks `Worked on` removed and
`Built and maintained` / `serving [requests per month].` added. The tokens
round-trip to the exact input strings, so no text can be dropped by the diff.

**Accept / reject.** Each suggestion takes a decision: *Use this version* or
*Keep mine*. Accepted lines collect into a "Your revised lines" block with a
copy-all button; rejected rows dim and strike.

**Accepting does not edit anything, and says so.** HireLens never touches the
user's document — the suggestions are careful never to invent a metric, and
silently applying them would undo that care at the last step. The block states
"Paste these into your own CV — HireLens does not edit the file."

**Known gap, stated in the UI rather than hidden:** decisions live in component
state and are lost on reload. The panel says so. Persisting them needs a store
field and a server action; inventing one silently would be worse than the honest
gap.

Verified through a temporary route against the example data, since the real page
sits behind both auth and the Pro gate — **route deleted afterwards**. Both
themes 0 failures with an accepted row active; comparison stacks to one column
at 375px with 0px overflow.

### Eighteenth pass — the interview room

The room was already immersive — `panel-hero`, the audio-reactive orb, the
question at heading size, voice as the primary action. Three things were not.

**`company` and `role` were accepted as props and never rendered.** The room
asked eight questions without once saying what the job was. Dead parameters, and
the immersion gap at the same time: an interview is *for* something, and the
screen should not make you remember which tab you came from. The room now opens
`INTERVIEW PREPARATION / Senior Software Engineer, Payments Infrastructure ·
Stripe`.

**Progress was a bare count.** `01 / 08` as an overline. Now a segmented track —
answered, current, remaining — with `Question 01 / 08` under it, so how much is
left is felt rather than calculated. The track is a real `progressbar` with
`aria-valuenow`/`max`.

**The debrief was three stacked cards** — overall, what worked, what to change —
which is the dashboard shape this screen is specifically not meant to have.
After an interview answer nobody wants three containers; they want to be told
how it went, in order. One panel, sections divided by a rule. "What to change"
became "What was missing" per the brief, and the transcript disclosure lost its
bordered box for the left rule the rest of the product uses for quotations.

**A content bug the room made impossible to miss.** The opening question was:

> "How have you worked with **Bachelor's degree in Computer Science or equivalent
> practical experience**, and where are the edges of your experience with it?"

`generateQuestions` templates `row.skill` into a sentence, and `skillRows`
contains credentials and multi-word phrases as well as technologies. Two fixes:
credentials are excluded from technical questions (a degree is held or not —
there is no interview answer to give about it), and the requirement is now
**quoted** rather than inlined, so "Demonstrated ownership of production systems"
stays grammatical. Verified: `This role asks for "comparable backend language".
What is the closest thing you have actually done…`

The pending schema-10 migration regenerates questions, so this reaches stored
analyses when it runs.

**On verification.** The room sits behind auth and the Pro gate, so it was
checked through a temporary route against the example data — **deleted
afterwards**, confirmed absent, with a clean `.next` rebuild and typecheck to
prove nothing referenced it.

One measurement caution recorded for next time: after the machine slept the
browser pane collapsed to `innerWidth: 0`, which reported a phantom 66px
overflow. Geometry from a zero-width viewport is meaningless — a fresh tab gave
`1280px` and **0px** overflow. Colour audits were unaffected (0 failures, both
themes), because contrast does not depend on layout.

### Nineteenth pass — applications as a command centre

The list itself was already right from the tenth pass — aligned like a table,
six fields, hover, no bordered chrome. Two things were not.

**The filters were a state machine rendered as navigation.** Nine chips, one per
stage plus All, most carrying a count of zero or one. Nobody thinks "show me my
assessments"; they think "what am I waiting on" and "what is live". Five groups
now:

| group | stages |
|---|---|
| Not sent | `saved`, `preparing` |
| Waiting | `applied` |
| Interviewing | `assessment`, `interview`, `final` |
| Offers | `offer` |
| Rejected | `rejected` |

Checked mechanically that every one of the eight stages belongs to **exactly
one** group — an uncovered stage would silently disappear from every filter,
which is the kind of bug that only shows up when someone's application reaches
it.

The header now reads "**4 active applications**, 2 closed" rather than a flat
total. Active means still in play: a rejection is closed, an offer very much is
not.

**Stages had no sense of progress.** The label said where an application *is*;
nothing said how far along that was, which is what you want when scanning eight
of them. Seven hairlines under the stage label, filled to the current step.
Verified across the pipeline: `saved 1/7 · preparing 2/7 · applied 3/7 ·
interview 5/7 · offer 7/7`.

`rejected` draws **no track at all** — it is a terminal state, not a further
step, and putting it at the end of a progress bar would say a rejection is what
an application progresses towards.

Verified through a temporary route with fixtures spanning the pipeline, since
the real page needs a session — **deleted afterwards**, with a clean `.next`
rebuild and typecheck to prove nothing referenced it. Both themes 0 failures,
0px overflow at 1280.

### Twentieth pass — one card system

The brief was "don't introduce a different card system", and the audit found the
product was already running two.

**Bordered header bars.** `Card` with an internal `border-b border-line px-5 py-*`
strip above the content — a pattern removed from the main column and from
`ScoreBreakdown` several passes ago, and left in six other places. The company
page rendered surfaces *both* ways on the same screen. All six converted to the
established grammar: heading in the padding, separation by space.

| file | what it headed |
|---|---|
| `company/page.tsx` | "What this listing asks for" |
| `applications/[id]/page.tsx` | Timeline |
| `analyze/analyze-form.tsx` | The job |
| `application-controls.tsx` | This application |
| `question-browser.tsx` | Questions to ask them |
| `example/page.tsx` | What separates you |

`skeletons.tsx` keeps its `border-b` — that one is a row divider in a loading
placeholder, not a card header.

**Two filter-chip styles.** The requirement map, company claims and applications
list all used a borderless pill that fills only when active; `QuestionBrowser`
used an outlined, filled one. Four filter rows, three identical and one not —
the same problem at control scale. Normalised, and the plan pills in
`Improvements` aligned from `px-3` to `px-3.5` so every filter and action pill
in the product is now one shape. Measured on the rendered page: **one distinct
pill geometry**, `0px` border, `14px` padding.

The remaining padding variants are deliberate — `Badge` is smaller because a
badge is not a control, and the two `px-3` cases are `flex-1` segmented toggles
where padding does not set the width.

**Progressive disclosure.** Sources on the company page fold into a `details` —
they have to stay, because a claim labelled "observed" that cannot be traced is
not observed, but they are what you open when you doubt something, not what you
read on arrival. No state, no JavaScript, works before hydration.

Both themes 0 failures, 0px overflow.

### Twenty-first pass — navigation

**Labels cut to one word.** "Analyze job" → "Analyze", "Interview prep" →
"Interview". In a nav the second word is read once and occupies the bar forever.

**The right side went from four controls to two.** It carried a search trigger,
a three-segment theme radiogroup, a plan badge and the avatar. The theme control
is a bordered radiogroup — the single heaviest object in a bar made of glass —
and a plan badge is a status, not an action. Both moved into the account menu,
which is where something touched twice a month belongs. What remains is the
control used constantly and the one that identifies you.

The theme control sits in the menu as plain children rather than a
`DropdownMenu.Item`, because an Item closes the menu when chosen — and choosing
a theme you can immediately see is exactly when you do not want the surface
showing it to disappear. Verified: picking Dark applies it **and the menu stays
open**.

**Two items in the sketch do not exist, and were not added.** There is no
`/companies` route — company research is per-analysis at
`/analysis/[id]/company`, not a standalone section — and no `/help`. A nav link
to a 404 is worse than an absent link, so `Compare`, which is real, stayed.

Active states were already a 6% ink pill with a shared sliding indicator; left
alone, since "subtle" is what it already is.

Verified through a temporary route (the bar renders only on authenticated
routes) — **deleted afterwards**, clean `.next` rebuild and typecheck to prove
nothing referenced it. Both themes 0 failures across the bar and the open menu.

A note on driving Radix in tests: `element.click()` does not open a
`DropdownMenu` — it listens on `pointerdown`. The first two attempts reported a
false "menu did not open"; a real pointerdown/pointerup/click sequence opened it
immediately.

### Twenty-second pass — two more primitives

Most of the system was already centralised across earlier passes — colour and
type tokens, `Card`, `Button`, `Badge`, `Input`/`Textarea`/`Select`/`Field`,
`Meter`, `EmptyState`, `PageHeader`, `SectionHeading`, `Note`, `Skeleton`,
`Caveat`, toasts. The audit found two controls still written per page, including
ones added earlier in this session.

**`FilterPill` — seven implementations became one.** The analysis tab bar, the
applications stage filter, the requirement map, the company claim filter, the
question browser and the pricing toggle had each written the same control. The
twentieth pass reconciled their *styling* by hand, which is not the same as
fixing it — seven copies means the eighth diverges the moment someone adds a
filter. Renders a `Link` when given `href` and a `button` otherwise, because a
filter that belongs in the URL should be shareable while transient component
state should not push a history entry per click.

**`Segments` — progress through a countable sequence.** Distinct from `Meter`,
which shows a proportion: this shows position where the *number of steps is
itself information*. Question three of eight and pipeline stage three of seven
are the same object, and I wrote them twice, at different sizes, within an hour
of each other in this session.

Measured after migration: **one pill geometry** across all nine on the page
(`0px` border, `14px` padding, full radius), the segmented track defined in
exactly **one** file, and no `StageChip`/`FilterChip` left anywhere. Filtering
still works, both themes 0 failures, 0px overflow.

**Still page-specific, and deliberately so:**

- **Charts** — `PositioningChart`, `ScoreComposition`, `PipelineFunnel`,
  `ScoreOutcome` each encode a different relationship. A shared chart primitive
  over four one-off encodings would be abstraction for its own sake.
- **Tables** — there is one list (`ApplicationsList`, used twice). A `Table`
  primitive with a single caller is not a system.

**Genuinely absent, not approximated:** tooltips and modals. The command palette
is the only dialog in the product and is bespoke; nothing uses a tooltip. Both
are worth building when a second caller appears, not before.

### Twenty-third pass — consistency audit

Measured every category before changing anything. Most came back clean, which is
worth recording as much as the failures:

| category | result |
|---|---|
| grey / neutral colours | **0** literals — every grey from a token |
| font sizes | **0** off-scale — no `text-sm`/`text-lg`/`text-2xl` anywhere |
| border radii | 6 steps, all from the config scale; **0** arbitrary `rounded-[…]` |
| button heights | one source — `h-8`/`h-10`/`h-11` in `Button`; inputs match `md` deliberately |
| modals | one in the product; nothing to unify |
| tables | one list, used twice; nothing to unify |

Four real inconsistencies, all fixed at the shared component:

**Two badge shapes, and a table duplicated byte-for-byte.** `risks.tsx` and
`improvements.tsx` each carried an identical `IMPACT_STYLE` map rendering a chip
at `px-2 py-0.5 text-meta` with a border, while every other badge in the product
is `px-2.5 py-1 text-caption` with none. The four colour pairs already existed as
`Badge` tones, so only the mapping was ever needed — it now sits in
`diagnostic.ts` beside `IMPACT_LABEL`, because both answer "how do we present an
impact level" and splitting them is how they drifted. Measured after: **21
badges, one geometry** (10px/4px/13px), the only variance being the 1px on the
`outline` tone, which is meant to have one.

**One button, two elevations.** The landing page's primary CTA carried
`shadow-float` in the hero and `shadow-lift` at the foot — the same button doing
the same job at either end of a page, on different rungs of the scale. The two
tokens themselves are a legitimate `.glass` / `.glass-deep` pair and were left
alone.

**A `Card` restyled into a `Note`.** `profile/page.tsx` rendered CV parse
warnings as a card with a caution border and caution fill — an approximation of
the component built for exactly that, showing content `CvUpload` already passes
through `Note` one screen away.

**A loading skeleton that did not match its page.** Every `(app)` route is
`container py-12 sm:py-16`; `analysis/[id]/loading.tsx` was `py-8`, so content
jumped vertically the moment the real page resolved.

**Deliberately not "fixed":** the orb's iridescent gradient (258°/222°/280°/232°)
is not a drifted accent — it is one decorative object with its own palette, like
a logo, and flattening it to `--accent` would destroy the effect the interview
brief asked for. Small `p-3`/`p-4` panels (drag cards, toasts, link tiles) are
smaller because they hold less, not because they diverged.

Both themes 0 failures, 0px overflow.

### Twenty-fourth pass — empty, loading, error, success

The staged analysis loader the brief describes already existed and matches it
closely — real stage names in real pipeline order, ticks behind, a pulsing dot
on the current one, dimmed ahead. Its docstring is honest that stages advance on
a timer because the request is a single round trip.

**It had a bug: the last stage never completed.** `advance()` returned at
`index >= length` *before* calling `setActive`, so the final stage stayed
"current" forever — a pulsing dot that never resolved into a tick. Any request
outrunning the timeline sat on a checklist that looked stalled on its last step.
`setActive` now runs before the return, so the list completes.

**No error boundary inside the app.** Only `src/app/error.tsx` existed, which
sits *above* the `(app)` layout — so any failure on a signed-in page replaced the
whole shell, navigation included, and the only way out of a broken settings page
was the browser's back button. `(app)/error.tsx` renders below the layout: the
bar stays, every route is one click away, and a failure reads as one screen
having a problem rather than the product falling over. It leads with the fact
that nothing was lost, because the pages most likely to fail are the ones
holding someone's CV.

Audited the rest rather than assuming:

| state | finding |
|---|---|
| loading | `(app)/loading.tsx` cascades to every route; `analysis/[id]` has its own |
| empty | 6 routes use the shared `EmptyState`; the rest have no empty case |
| error | root + **new** group boundary |
| success | toasts on the two mutating surfaces (board drag, plan change) |

**A verification note worth keeping.** Timers are clamped in a non-foreground
tab, which stretched the 6.0s stage timeline well past its nominal length — the
same throttling that froze `requestAnimationFrame` earlier in this work. Five
stages were observed transitioning to done, which demonstrates the mechanism;
the sixth follows the identical code path. Before the fix `setActive` was never
called with the final index at all, so it could not complete under any timing.

### Twenty-fifth pass — responsiveness

Audited `/example` and `/` at 1440, 1024, 768 and 375, checking page overflow,
elements past the viewport edge, sub-32px touch targets and sub-11.5px text.
1440 / 1024 / 768 were clean. 375 was not, and both failures were **invisible** —
clipped by an ancestor's `overflow-hidden`, so nothing scrolled sideways and
nothing looked broken. The content was simply gone.

**The landing hero was being cut off.** The hero grid had no base column
definition — only `lg:grid-cols-[…]` — so below `lg` the implicit track was
`auto`, which is `minmax(min-content, max-content)` and refuses to shrink below
its content. On a 375px phone the container measured 327px while its single
column computed to **458px**. The 44px headline ran past the edge and was
clipped by the section.

`grid-cols-1` is `repeat(1, minmax(0, 1fr))`, and the `0` is the load-bearing
part: it lets the column be narrower than its longest line, which is what makes
the text wrap. Hero now measures 327px and reads "Know where / you stand."

**Twelve more grids had the same latent structure** — a responsive column
definition with no base. None were overflowing yet, because their content
happened to be short; the hero broke only because display type raised its
min-content width. All now carry an explicit base column, which removes the
class of bug rather than the one instance.

**`ScoreBreakdown` needed recomposing, not shrinking.** Five fixed columns — a
176px label, 48px weight, meter, 32px score, chevron — plus gaps and padding need
**374px** inside the 325px a phone gives them, so the chevron was pushed past the
panel edge. Below `sm` the label now takes its own line and the weight, meter,
score and chevron share the next; the meter keeps a real `min-w-[80px]`. Desktop
verified unchanged: 176px label, 704px meter, single line.

Result at 375px: **0 page overflow, 0 elements past the edge, 0 text under
11.5px** on both pages. The two remaining out-of-bounds elements on the landing
page are a decorative `-inset-10` glow and a hero mockup deliberately bleeding
off the right edge at 90% visible — composition, not breakage.

**Environment caution, recorded again:** the browser pane collapses to
`innerWidth: 0` after some resizes, which reported a phantom 239px overflow. Any
geometry from a zero-width viewport is meaningless — a fresh tab gave 1265px and
0. This is the third measurement artifact in this work worth distrusting on
sight, after frozen rAF and clamped timers.

### Twenty-sixth pass — the final route sweep

Ran the design test across all **20 routes**. The per-route source audit gave a
false negative worth recording: `/signin`, `/signup` and `/onboarding` scored
zero on every axis — shared components, type tokens, motion — because they are
thin delegates that render `AuthForm` and `OnboardingFlow`. Checking rather than
trusting the number is what found the real problem underneath.

**A third header treatment, on the pages a first-time user meets first.** Four
surfaces — the auth layout, onboarding, the error boundary and the 404 — each
wrote `<header className="border-b border-line">` with a wordmark. A flat drawn
rule, in a product where every other bar is glass. That is the "redesigned
homepage surrounded by old screens" failure in its purest form, and it was
sitting on sign-in.

`MinimalHeader` now carries the same translucent material, hairline and lit edge
as both navs. Deliberately *not* the full nav — these pages have nowhere to
navigate, and a floating pill containing one link would be costume rather than
structure. What they share is the material, so signing in looks like the product
you are signing in to.

Verified: `nav-glass` present with `blur(16px) saturate(1.7)` on `/signin`,
`/signup`, the 404 and `/pricing`; **zero** flat brand headers left anywhere;
both themes 0 contrast failures; 0px overflow.

### Twenty-seventh pass — the getonespace.com reference

Measured the reference directly rather than describing it. What it actually does:

| | OneSpace | HireLens (before) |
|---|---|---|
| section rhythm | **96px** | 64px |
| section heading | **48px** / 600 / −0.025em | 30px |
| body / UI text | 15px / 14px / 13px | 15px / 13px / 11.5px |
| dominant card radius | **18px** | 16px |
| card shadow | **none** on 74 of 76 surfaces | soft two-layer on every panel |
| border | 1px at ~5% black | 1px tinted grey |
| accent | `rgb(123,108,247)`, on ~3 elements | deep violet, similar restraint |

The headline finding is that its calm is **not** a colour or a shadow choice —
it is air and type scale. 96px between sections and a 3.2× jump from body to
heading let the eye find structure without reading. Everything else is nearly
absent: no shadows, hairlines at 5%, one accent used on three spans.

Changed, all at token level so it propagates to every route:

- **Section rhythm 64 → 96px** (`mt-16` → `mt-24`, group spacings widened).
- **`h2` 30 → 44px, `h1` 40 → 52px**, both clamped so they scale down rather
  than wrapping to three lines on a phone — `h2` renders 44px at 1265 and 31px
  at 375, one line at both.
- **Radius scale 4/6/8/12/16/20 → 5/7/10/14/18/24**, matching the reference's
  18px card and 14px control.
- **`.panel` shadow removed entirely.** The border carries separation alone.
  Verified: **18 panels on `/example`, 0 with a shadow.** Subtle per element is
  cumulative across a page — twenty softly-shadowed cards is a hazy page, and
  haze is the opposite of calm. Depth is now spent only where it means
  something: `panel-interactive` on hover, and the primary CTA.

Both themes still audit at **0 contrast failures**, 0px overflow at 1265 and 375.

**Two deliberate departures from the reference, and why.** It is pure white; the
earlier brief specified a warm off-white canvas explicitly, so `--canvas` stays.
And its accent is a bright `hsl(247 88% 70%)`, which cannot carry body-size link
text at 4.5:1 — ours stays deep enough to be a *text* colour, which is a
constraint the reference does not have because it uses violet only on display
words.

### Twenty-eighth pass — the reference's motion

Measured what actually animates on getonespace.com rather than describing it:

| | duration | count |
|---|---|---|
| colour transitions | **150ms** | 24 elements |
| transform transitions | **200ms** | 6 elements |
| `fadeInUp` entrance | **700ms** | 2 |
| `gradient`, `shine`, `scroll-horizontal` | 8s / 10s / 46–64s, infinite | 6 |

**The pattern this system had inverted.** Their *interactions* are fast — 150ms
colour, 200ms transform, so a hover answers immediately. Their *entrances* are
slow — 700ms, deliberate enough to read as the page composing itself.

Ours was the wrong way round: a **320ms** panel hover, long enough to feel like
lag on something you moved a mouse over, against a **360ms** entrance, short
enough to read as a flicker rather than an arrival. Added `--dur-react` (170ms)
for anything answering direct input, `--dur-enter` (620ms) for entrances, and
repointed `.panel` and `.stack-in` at them. Verified: panel now transitions at
**0.17s**.

**The word rotator.** Their hero cycles one slot — "Your whole ⟨calendar /
inbox / day / workflow / team / world⟩" — and it is the most characterful thing
on the page because it does a job: it states the product's scope in five seconds
without a feature list. Reading the DOM showed how: an `inline-grid` with every
word in the same cell, `overflow: hidden`, inactive words offset **+0.6em** and
faded, so one rises in through the mask as the other leaves.

`WordRotator` does the same, over the dimensions the scoring engine actually
measures — skills, experience, seniority, evidence, fit. Verified: 5 words, all
sharing one grid cell, container sized to the widest so the line never reflows,
masked, 700ms on `cubic-bezier(0.16, 1, 0.3, 1)`.

**Two silent failures caught by measuring rather than trusting the class list.**
`duration-[var(--dur-slow)]` never emitted — the rendered transition came back as
Tailwind's default 150ms, which turns a considered word swap into a flick. After
switching to `duration-700`, `ease-[cubic-bezier(…)]` was *still* being dropped
and the curve stayed on the default ease-in-out. Both now set via `style`, which
is the one place a class cannot be merged away. This is the same class of bug as
the `cn()` font-size collapse recorded in the first pass: the class is in the
source, absent from the output, and nothing errors.

**Conflict worth flagging.** The reference runs three infinite gradients, a
10s shine and three marquees. The ninth pass removed exactly that family of
perpetual motion on instruction ("no constant movement", "no marquee"), so none
of it has been reinstated. That instruction and this reference disagree; the
earlier explicit one wins until told otherwise.

### Twenty-ninth pass — fixing the hero, and the bento

**The hero was genuinely messy, and for three separate reasons.**

1. *The rotator was `inline-grid`.* Sized to its widest word (444px), it dragged
   "on" onto a line by itself. It is `block` now and owns its own line, so the
   phrases above it break where they were written.
2. *Every inactive word parked below the line.* So the outgoing word faded **in
   place** while the incoming one arrived on top of it — two words legible in one
   cell, which is the ghost visible under "experience" in the screenshot.
   Direction is what makes a rotator read as replacement rather than crossfade:
   incoming rises from below, outgoing keeps rising and leaves through the top,
   and it exits faster (`--dur-base`) than the entrance (`--dur-slow`) so the
   cell is clear before the next word lands.
3. *`text-hero` capped at 88px against a 475px column.* "Know where" alone
   measured ~480px, so it wrapped and the hero ran to **five** lines. The
   reference's H1 is 72px against a similar column — capped there, and the hero
   is now exactly **three lines, one phrase each**, 40px and three lines at 375px.

**The bento.** Measured from the reference rather than approximated: a six-column
grid, 16px gap, three cells spanning two columns then two spanning three. That
2·2·2 / 3·3 rhythm is why it reads as composed — the row change breaks the
repetition before it becomes wallpaper. Ours renders at `166.7px × 6`, 16px gap,
cells `349/349/349/532/532` against their `357/357/357/543/543`.

Each cell carries a real capability and a small piece of the product's own output
as its illustration — a coverage field, the score with its dimensions, the
listing-beside-CV gap, the ranked plan with its projection, the interview room —
so the visual is the claim rather than a decoration beside one. Staggered
entrance on scroll, once, 70ms apart. Nothing loops.

Both themes 0 contrast failures, 0px overflow at 1265 and 375.

### Ninth pass — restraint

An audit, not a build. Every animation tested against whether it carries state,
hierarchy, progress, causality or feedback.

**Removed — perpetual motion carrying nothing:**

| | was |
|---|---|
| hero parallax | 70px scroll-linked translate on the first thing anyone sees |
| ambient washes | two full-viewport blurred layers on a 24s drift, forever |
| hero pills | 6s bob, three of them, staggered |
| "Deterministic scoring" badge | ring pulsing every 2.8s beside a static claim |
| "Interview zone" pill | same, on a chart threshold |
| positioning-plot marker | ping repeating forever; now `repeat: 1` |

`drift` and `float` were deleted from `tailwind.config.ts` rather than left
available, so nothing can reintroduce a forever-loop from a class that still
exists. Measured on the rendered pages: `/example` and `/dashboard` at **0**
perpetual animations and **0** elements transforming on scroll; `/` down to
**2**, both of which mean something — a recording dot and a typing caret.

**Damped — three underdamped springs.** The shared layout indicators (nav,
section rail, theme toggle) ran at damping 34–40 against stiffness 420–480,
where critical is ≈41–44. All three overshot and settled back. A bounce on a
navigation marker reads as playful on surfaces that should read as precise.

**Withdrawn — my own addition from the eighth pass.** The staggered `.stack-in`
section entrance was a second entrance layered on top of the route transition,
and it was built on `animation-fill-mode: both` with `opacity: 0` in the first
keyframe — the exact fragile pattern `Reveal` exists to avoid. `document.timeline`
does not advance in a hidden tab, so it stranded **15 of 15** elements at
opacity 0. Deleted; sections use `Reveal`, which is state-driven. `route-in` is
now transform-only, so a frozen timeline leaves the page visible and six pixels
low rather than blank.

**One real bug found while proving that.** `useInViewOnce` documented that "an
observer that never fires resolves to `true`", but only handled
`IntersectionObserver` being *undefined*. A non-rendered page computes no
intersections and returns zeroed rects, so the geometry backstop could not save
it either — every `Reveal` stayed hidden. Now a hidden document reveals
immediately: nobody watches an entrance on a tab they are not looking at.

**Residual, not changed:** `Reveal` still server-renders at `opacity: 0`, so a
total hydration failure hides that content. Fixing it means either a flash of
unstyled content or moving the reveal to CSS-only. It is a deliberate existing
trade-off, flagged rather than silently rewritten.

**Dead code deleted:** `components/marketing/marquee.tsx` — a 46s infinite
horizontal ticker, with no call sites. It was the last banned pattern in the
tree, reachable only if someone imported it. Removed along with its `marquee`
keyframe and animation in `tailwind.config.ts`, so the class no longer exists to
be reached for.

That leaves the system with **no perpetual-motion utilities at all**: `drift`,
`float` and `marquee` are gone, and the two infinite animations that remain are
`shimmer` (loading, where the loop is the message) and `pulse-ring` (one call
site, a live recording indicator).

## Already done (do not redo)

The analysis page and the interview room had substantial work land before this
audit:

- `.panel` / `.panel-hero` surface language in `globals.css` — gradient surface,
  lit top edge, violet-tinted depth, hover lift
- `score-composition.tsx` — column width = dimension weight, fill = score
- `coverage-grid.tsx` — requirement tiles, proportion bar, evidence on select
- `section-rail.tsx` — sticky scroll-spy navigation
- `interview/orb.tsx` + `use-audio-level.ts` — reactive orb driven by a real
  WebAudio RMS envelope, not a CSS loop

## Known-open, not started

- Inline CV editing with live score re-run (`72 → 76`)
- Interview: TTS, conversational follow-ups, modes, report redesign, retry loop,
  progress over time, DB models, landing section
- Four responsibility lines still parsed as requirements on some listings
- `prioritise` still classified hard rather than soft in one path
