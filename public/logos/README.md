# Employer logos

Artwork for the marquee under the hero (`components/marketing/employer-marquee.tsx`).

Drop a file in here and that employer switches to it on the next build. Leave it
out and the component falls back to a library, or to the name set in type. There
is no broken-image state either way — the folder is read at build time, not by
the browser.

## Only four brands actually need a file

Ten of the fourteen employers are already drawn from maintained libraries:

| Source | Brands |
| --- | --- |
| **SVG Logos** — full-colour lockup, symbol *and* name | Stripe, Spotify, Airbnb, Microsoft, Adobe, Meta |
| **Simple Icons** — official single-colour mark | Goldman Sachs, Uber, Nike, Palantir |

These four are in **no** maintained library and are the only ones a file here
would improve:

```
jpmorgan.svg    mckinsey.svg    blackstone.svg    bloomberg.svg
```

That was established rather than assumed. All twenty-one logo and brand
collections on the Iconify registry — Simple Icons, SVG Logos, theSVG, theSVG
Color, CoreUI Brands, Font Awesome Brands, Boxicons, Streamline, selfh.st,
Custom Brand Icons and the rest, roughly 50,000 icons between them — return
**zero** results for McKinsey, Blackstone and JPMorgan. The only Bloomberg hit
is a pixel-art redraw in a HackerNoon UI set, which is an approximation rather
than the mark.

Two near-misses exist and are deliberately unused, because each is a different
company: `chase` is JPMorgan Chase's consumer bank, and `morgan-stanley` is not
JPMorgan at all.

## Naming

`<slug>.svg`, matching the `slug` in `employer-marquee.tsx`:

```
stripe.svg          goldman-sachs.svg   spotify.svg
mckinsey.svg        microsoft.svg       blackstone.svg
airbnb.svg          jpmorgan.svg        meta.svg
bloomberg.svg       uber.svg            adobe.svg
nike.svg            palantir.svg
```

`.png` and `.webp` also work, in that order of preference. SVG is strongly
preferred: these render at 26–35px on desktop and 20–27px on mobile, and a
raster mark at that size looks soft on any high-density screen.

## What the artwork should be

- **Horizontal lockup** where the brand has one, otherwise the glyph. Height is
  fixed and width is free, so a long wordmark and a square glyph sit on the same
  optical line.
- **Trimmed — this one matters more than it looks.** Every library mark here is
  sized from its *measured ink box*, so dead space inside the viewBox is
  compensated for. A supplied file gets no such correction: it is drawn at the
  row's base height as-is, so built-in padding will render it smaller than
  everything around it. Crop to the ink.
- **Single colour or full colour, either is fine.** At rest every mark is
  flattened to one ink — black on the light theme, white on the dark one — and
  returns to its true colours on hover. Artwork with white ink in it is the one
  thing that will not survive that: it flattens to a solid blob. Use transparent
  knockouts instead.

## Where to get them

Use each company's own brand or press page — they publish approved artwork and
the terms it may be used under. Do not scrape marks off a homepage, and do not
recreate them by hand: an approximated logo is both worse-looking and a bigger
problem than no logo.

## Before this ships

These are third-party trademarks shown to identify **target employers**, not
customers, partners or endorsers. The section states that above the row, and
that sentence is what makes the usage defensible — it should not be removed or
softened. Some companies' brand guidelines restrict third-party use even in this
form, so it is worth a check against each one's terms before launch, and worth a
lawyer's glance if this becomes a prominent part of the marketing.
