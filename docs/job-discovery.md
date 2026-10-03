# Job discovery — which sources, and why only three

## Three adapters, not the six that were planned

The architecture note named six platforms with public job-board APIs. Three
shipped.

| Source | Endpoint | Status |
| --- | --- | --- |
| Greenhouse | `boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true` | **Verified** against a live board |
| Lever | `api.lever.co/v0/postings/{token}?mode=json` | **Verified** |
| Ashby | `api.ashbyhq.com/posting-api/job-board/{token}` | **Verified** |
| Workable | `apply.workable.com/api/v1/widget/accounts/{token}` | Not shipped — no live board reached |
| Recruitee | `{token}.recruitee.com/api/offers/` | Not shipped — every slug tried returned 404 |
| Personio | `{token}.jobs.personio.de/xml` | Not shipped — returned 429 |

Verified means the request was made, the response was read, and the field names
in `sources.ts` are the ones that response actually uses.

The other three could have been written from documentation in an afternoon. They
were not, because a normaliser reading `job.description` from a payload that
calls it something else does not throw — it returns an empty string, the posting
is dropped by the minimum-length check, and the feature reports "no matching
roles" forever while looking completely healthy. Three sources that work beat
six that might.

**To add one:** find a company that uses it, call the endpoint, read the JSON,
write the adapter against what came back, and add it to `DISCOVERY_SOURCES` and
the live half of `tests/discovery-report.ts`. The test is the part that matters
— it is what will tell you when the shape changes.

## These endpoints are meant to be read

Every URL above is the platform's own public job-board API: unauthenticated by
design, existing so job boards can list a customer's open roles. This is not
scraping a careers page — it is the documented interface for exactly this
purpose.

Requests are still made politely, because "allowed" and "considerate" are
different things:

- one board per queued job, never a burst
- a real user agent that identifies the product
- a 15-second timeout and a 400-posting ceiling
- daily by default; the interval matches how often a board actually changes

## Two response shapes that cost real debugging

**Greenhouse double-encodes its HTML.** `content` arrives as
`&lt;div&gt;&lt;p&gt;…`, so one pass through `htmlToText` strips no tags — there
are none yet — and merely decodes the entities into real markup, which then
ships to the analyser as a wall of `<div>`s. The adapter decodes twice. There is
a test for it, because this is invisible until someone reads an imported
listing.

**A Lever posting is in three pieces.** `descriptionPlain` is the intro, and the
requirements and responsibilities live in `lists` — which is exactly the part
the analyser scores against. Importing the description alone produces a listing
with no requirements and therefore a meaningless score. The adapter concatenates
`descriptionPlain`, every `lists[].text` and `lists[].content`, and
`additionalPlain`.

## Company-first, and why

Onboarding already asks which employers someone is aiming at, so the first
useful version of discovery needs no new input from anybody — the suggested
companies on the inbox screen are the person's own answers handed back.

A general keyword search is the obvious next step and would have been a much
worse first one: it needs a query language, a relevance model, and a way to
explain why a result appeared. Company-first needs a slug and a title filter.

**Resolution** is a probe: each candidate slug is tried against each platform
until one answers with a non-empty board. An empty board is deliberately *not*
a match — every ATS answers 200 with an empty list for slugs that exist but
belong to someone else, so accepting zero postings would bind a company to a
stranger's board and then report "no jobs found" forever.

The answer is stored on the search, so this happens once per company.

## Filtering, and its deliberate coarseness

A posting is kept if its title contains one of the search's keywords, seeded
from the target role in onboarding. `senior`, `staff`, `principal` and `lead`
are dropped from those keywords: seniority in a title is the least reliable word
in job advertising, and filtering on it would discard exactly the stretch roles
this product exists to evaluate.

Substring matching is coarse and predictable, and that is the trade being made.
This runs unattended, where a wrong call goes unseen — a smarter filter that
silently dropped the one role someone wanted would be far worse than a few extra
rows they dismiss in one click.

At most 15 leads are written per run, so a company with four hundred open roles
cannot bury the inbox on its first poll.

## Nothing is analysed automatically

Discovery writes leads. It never analyses. An analysis costs a model call and,
on the free plan, a month's allowance — spending that on a job nobody has looked
at would be taking a decision that belongs to the user.

## Scheduling

`sweepDiscovery()` runs from the cron route, finds due searches, and enqueues one
`discovery.poll` per company. One job per board rather than one job for all of
them: a single unit of work fails as a unit, so one company timing out would
cost the other nineteen their run.

The schedule advances in the sweep, *before* the poll runs. If it advanced on
success, a search whose polls kept failing would stay due forever and be
re-enqueued on every sweep — a slow board would become a request loop against
it.

## The one thing that will scale into real cost

Every saved search across every user, on a cadence, is the part of this design
that grows into meaningful outbound traffic and real rate-limit exposure. Daily
per search is comfortable. Anything faster needs a shared rate limiter across
instances — the current one counts in process memory, which is honest about
being approximate but would not hold a global budget.
