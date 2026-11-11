---
name: HireLens
description: A job-match report drawn as a pre-printed scorecard, in two inks.
colors:
  stock: "#F3F4F3"
  field: "#FBFCFB"
  printed-panel: "#EEEFED"
  track: "#E2E5E1"
  ink-figure: "#131612"
  ink: "#292E28"
  ink-muted: "#51594F"
  ink-quiet: "#656E63"
  print: "#5B6A58"
  print-faint: "#7E8E7B"
  rule-hair: "#D7DCD5"
  rule: "#B3BFB0"
  rule-heavy: "#6D8268"
  blue: "#0455EC"
  blue-pressed: "#0348C9"
  blue-wash: "#EDF3FF"
  red-pen: "#C12F25"
  green: "#1E714A"
  amber: "#935B1A"
  stamp-dark: "#161915"
  on-dark: "#F7F8F6"
typography:
  figure:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(4.5rem, 12vw, 7rem)"
    fontWeight: 600
    lineHeight: 0.84
    letterSpacing: "-0.04em"
  h1:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(2rem, 4vw, 2.5rem)"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "-0.026em"
  h3:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.3125rem"
    fontWeight: 600
    lineHeight: 1.19
    letterSpacing: "-0.018em"
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.47
    letterSpacing: "-0.013em"
  microlabel:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.1em"
rounded:
  edge: "2px"
  card: "3px"
spacing:
  row: "12px"
  card: "24px"
  section: "20px"
components:
  button-primary:
    backgroundColor: "{colors.blue}"
    textColor: "#FFFFFF"
    rounded: "{rounded.edge}"
    padding: "0 17px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.blue-pressed}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink-figure}"
    rounded: "{rounded.edge}"
    padding: "0 17px"
    height: "36px"
  card:
    backgroundColor: "{colors.printed-panel}"
    rounded: "{rounded.card}"
    padding: "24px"
  field:
    backgroundColor: "{colors.field}"
    rounded: "{rounded.edge}"
  badge:
    rounded: "{rounded.edge}"
    padding: "3px 8px"
    typography: "{typography.microlabel}"
---

## Overview

**The Scorecard.** A golf or cricket card: a total earned stroke by stroke,
written down as you go, and auditable by anyone afterwards.

The product's promise is that every figure resolves to a quoted line, so a
reader can check the verdict instead of trusting it. The interface is that
promise made into an object. The score is not a verdict handed down; it is a
card you can add up yourself.

Everything follows from **two inks**:

- **Printed** — the card's own structure: rules, column heads, row labels, the
  available-points values. Graphite-green. It was on the card before this
  round and will be there after it.
- **Filled-in** — what *this* round produced: the figures, the marks, the
  total. Near-black for the fact, blue for the thing to act on, red pen for
  what was lost.

Keeping those two apart is the system's whole discipline. The moment they
converge the register reads as a spreadsheet, which is this direction's own
stated risk. `print` exists as a separate token rather than a lighter grey for
exactly this reason: a column head set in faded body ink is the same pen.

Anti-reference, confirmed by the user: the previous HireLens — a drifting
pastel mesh, six tinted card colours, rounded white rectangles with drop
shadows, glass pill navigation, activity rings. Also refused: the SaaS
dashboard this category always ships (sidebar, score donut, green and amber
status chips), and the sparse editorial treatment — the user named "too empty
/ arty" as the failure mode, so **density is a requirement, not a risk**.

## Colors

Restrained: a grey-green neutral ramp plus one accent, which is the brand's
fixed `#0455EB`. Colour is spent on primary actions, the current selection and
state. It is never decoration, and there are no tints.

**The stock is cool, not cream.** 100° at 6% — the colour of a scorebook page
and accounting stock. Warm paper is where generated "paper" interfaces land,
and this world is printed, not bookish.

| Role | Token | Use |
| --- | --- | --- |
| Card stock | `stock` | The page. The page *is* the card. |
| Field | `field` | Where a value is written. The lighter the area, the more recent the ink. |
| Printed panel | `printed-panel` | A register's ground; column heads, totals. |
| Figure | `ink-figure` | The number itself. |
| Printed | `print` | Row labels, column heads, available-points, units. |
| Rules | `rule-hair` / `rule` / `rule-heavy` | Between rows / under a head / above a total. |
| Blue | `blue` | The one action, the current selection, a state indicator. |
| Red pen | `red-pen` | A correction — what this round lost or left on the table. |

**Nothing below `ink-muted` sits directly on the stock.** `ink-quiet` is a
token for a field or a printed panel; on the stock it falls under 4.5:1.
Verify with `node scripts/audit-contrast.mjs`, which samples the painted pixel
— a DOM walk cannot see a fixed background layer and will report a false pass.

Dark mode is the same card under a safelight: the stock goes near-black and
keeps its green cast, and the two inks swap. The hue separation is what
carries the distinction there, since lightness alone cannot.

## Typography

**Archivo, one family, everywhere** — headings, labels, data and prose. A
grotesque drawn for print and signage, squarer and more mechanical than a
screen-humanist, with tabular figures. Product UI does not need a
display/body pairing, and a second face on a scorecard would be a costume.

- **Figures are tabular and tight.** `-0.03em` to `-0.04em` at display sizes.
  A column of scores has to line up whatever digits it contains.
- **Column heads are `microlabel`:** 12px, 600, uppercase, `0.1em` tracking,
  in `print`. This is the card's printed voice and it is the only place
  positive tracking is used.
- **No eyebrow or kicker above a heading, ever.** A label telling you how to
  read a heading is a heading that is not working. `PageHeader` accepts the
  prop and ignores it so old call sites still compile.
- Prose measure 62–66ch. Data and registers may run denser.

## Layout

- **Desktop:** a 232px spine, then the sheet. The stock draws a single binding
  rule at the spine's edge — the only decorative line in the product, and it
  earns its place by saying which edge is bound.
- **Phone:** a tab strip flush to the bottom edge, full width, ruled along the
  top, safe-area inset paid as padding *inside* the strip. Nothing floats.
- Responsive behaviour is structural — the spine collapses to the bottom
  strip — never fluid typography.
- **More space above a heading than below it.** A register's head is ruled and
  its rows begin immediately under that rule.

## Elevation & Depth

**Flat. There is no elevation system, and that is a decision, not an
omission.** Nothing on a printed card floats above it. Depth is expressed by
*ink weight* and by rule weight:

- A card is bounded by a 1px rule, never by a shadow.
- A total is set off by a 3px double rule (`.rule-total`), because one line is
  a divider and two lines mean "everything above adds up to what is below".
- The primary action is found by weight — a solid inked cell — not by
  altitude. The previous world's floating action button is the specific object
  this refuses.

Drop shadows, glass, backdrop blur and lit rims were all removed. If a surface
needs separating, rule it.

## Shapes

Square, with 2px of relief so corners do not read as a rendering error.

- `edge` (2px): controls, badges, fields, nav items.
- `card` (3px): a register.
- Nothing is round except the account avatar and the brand mark.
- The brand mark is three traced vector paths in
  `src/components/brand/logo.tsx`, in `#0356EB`. Fixed, both themes.

## Components

- **`.panel`** — a register: printed-panel ground, 1px rule, 3px corners.
- **`.tile`** — a field inside a register: the fresh white of somewhere a
  value gets written, inset hairline. Never nested inside another field.
- **`.register`** — rows sharing a hairline, no gaps. Replaces lists of gapped
  tiles: gaps say "separate objects", a shared rule says "rows of one table".
- **`.card-head`** — tracked caps over a rule. The rule is the component; the
  heading is text sitting on it.
- **Score** (`ScoreRing`, name kept): the box the score is written into — a
  ruled square, the figure tabular and centred, and a mark beneath whose
  *width* is the score. A column of these still reads as a column of lengths,
  which is the one thing the ring did well, without pretending to be a chart.
- **Tabs and filters** are marked by a 2px rule beneath the label, in blue.
  The two ways of changing what you are looking at use the same object.
- **Buttons** press *in* (`translate-y-px`), never up.
- Every interactive component ships default, hover, focus, active and
  disabled. Hover is gated behind `@media (hover: hover)` — on a touch screen
  it fires on tap and sticks.

## Do's and Don'ts

**Do**

- Rule it. A register, a head, a total — the rule is how this system separates
  things.
- Keep the two inks apart. If a value and its label are the same colour, the
  label is wrong.
- Use tabular figures for anything in a column.
- Let a register be dense. Twelve rows that scan beat four cards that breathe.
- State available points beside earned points. A figure that cannot be checked
  is an opinion.

**Don't**

- Don't add a tint. There are two inks and a blue.
- Don't add a drop shadow, glass or a backdrop blur.
- Don't round a corner past 3px.
- Don't put a kicker above a heading.
- Don't draw a progress ring, donut or sparkline. If it cannot be added up, it
  does not belong in this product.
- Don't nest a field inside a field.
- Don't put `ink-quiet` or `print` directly on the stock without measuring it.
- Don't orchestrate a page-load sequence. The product loads into a task.

## Not canonized

Two things the build carries that are **not** system rules:

1. The marketing and landing routes still run the previous pastel world — the
   mesh, the tints, the glass nav, `.panel-hero`. The rebuild was scoped by
   the user to "inside the webapp". That is an unconverted area, not a second
   design language to extend.
2. `Tint` is still exported from `src/components/ui/app-card.tsx` as a dead
   type so unconverted call sites compile. It maps to nothing and no new
   surface should reference it.
