# LinkedIn import — why it's a file upload and not a button

Everyone who sees this screen expects "Connect LinkedIn". This documents why
that button does not exist, so the decision does not get relitigated every six
months by someone who assumes it was never tried.

## The API cannot do this

There are two separate blockers, and the second is the one that matters.

**Access.** Sign In with LinkedIn (OpenID Connect) is free and returns name,
email, picture and vanity URL — and nothing else. Positions, skills and
education sit behind approved developer status *and* a paid Consumer Solutions
Platform tier. Expensive, but only money.

**Retention.** LinkedIn's terms cap storage of most member profile data at
**24 hours** (social activity at 48). HireLens needs a profile that persists so
it can strengthen every later analysis. So even with full partner access and the
budget to pay for it, the product could not keep what it fetched.

There is also a use-case restriction: member data must not be used for
recruiting. A job-search product is not a recruiting product, but it is close
enough that a reviewer would reasonably ask, and the answer would need to be
argued rather than assumed.

**Conclusion:** no amount of budget or paperwork makes profile sync compliant.
It is not a "later" — it is a no.

## What replaces it

LinkedIn lets any member download their own archive:
**Settings & Privacy → Data privacy → Get a copy of your data**.

The member owns that file and hands it to us directly, so no API terms attach to
it. It is also richer than the API would have been — full position descriptions,
exact start and end dates, the complete skill list.

Two download options, and the difference matters to the UX:

| Option | Contents | Wait |
| --- | --- | --- |
| "Want something in particular?" | Pick Positions, Skills, Education, Profile | Usually minutes |
| "Download larger data archive" | Everything | Up to 24 hours |

The import screen tells people to use the first one. Left to the default, most
people pick the second and never come back.

## What is read, and what is not

`src/lib/linkedin/archive.ts` reads from an **allowlist of four files**:
`Profile.csv`, `Positions.csv`, `Skills.csv`, `Education.csv`.

The allowlist is applied as fflate's `filter`, which runs *before*
decompression. So `Connections.csv`, `messages.csv`, `Ad_Targeting.csv` and the
login history are never inflated — their contents do not exist in the process's
memory at any point. Skipping them after unzipping would have been a policy;
skipping them at the filter is a property, and
`tests/linkedin-report.ts` asserts it by planting a unique marker in every
skipped file and checking it appears nowhere in the result.

The names of the skipped files *are* collected and shown to the user, so the
claim is checkable rather than something they have to take on trust.

The archive itself is never written to disk. There is no upload directory and no
object store — the request body is the only copy, and it goes away with the
request.

## The comparison is the product

Nothing merges on upload. The import is stored, the difference against the CV is
computed, and the person picks what to take.

That is a deliberate choice against the easier build. People keep a CV and a
profile as two different documents on purpose: the CV is edited for a purpose,
the profile accumulates. Where they disagree — a role with dates the CV dropped,
a skill claimed on one and not the other — is exactly what the analysis engine
scores. Overwriting one with the other would destroy the most useful thing in
the import.

## Merging writes text, not structure

`mergeIntoCv` appends CV-shaped text to `users.cv.text` and re-parses the whole
document through `parseCv`. It does not assemble `ParsedCv` objects by hand.

The schema comment on `users.cv` gives the reason: the raw text is kept "so a
parser improvement can be re-applied to people who uploaded before it landed". A
profile merged as structure would be exempt from that forever, and would drift
from what an ordinary upload produces. Going through the parser means an
imported role and a typed one are the same kind of object, skill
canonicalisation is free, and the next parser improvement reaches both.

One consequence worth knowing: a LinkedIn position with no description imports
as a role with dates and no evidence under it. The analysis engine scores that
as a claim rather than a demonstration — correctly — and the import screen says
so before you tick the box.

## If LinkedIn's terms change

The pieces for an OAuth path already exist: `connections` supports a `linkedin`
provider, and the token encryption and refresh handling are built and tested. If
the retention cap is ever lifted for this use case, the work is the OAuth dance
and a mapper — not a rewrite. Until then, this is the compliant route and the
better one.
