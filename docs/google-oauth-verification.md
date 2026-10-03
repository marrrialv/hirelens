# Google OAuth verification — the only thing still outstanding

The Calendar integration is built and tested. What is not done, and cannot be
done from here, is Google verifying the app — until that completes, only
accounts on your own test-user list can grant these scopes.

That review is wall-clock time you cannot compress by working harder, which is
why it was worth starting before the code existed. If it has not been started
yet, start it now: everything below is unchanged.

## The scopes to request, and no others

| Scope | Why | Class |
| --- | --- | --- |
| `.../auth/calendar.events.readonly` | Read events to find interviews. | Sensitive |
| `.../auth/calendar.app.created` | Later: write prep blocks the app itself created. | Sensitive |
| `openid`, `email`, `profile` | Identify which Google account is connected. | Basic |

Two things to be deliberate about:

- **`calendar.app.created`, never `calendar` or `calendar.events`.** It lets the
  app manage only the events it created itself. Requesting write access to the
  whole calendar to add a prep block would be asking for a capability the
  product does not need, and reviewers read it that way too. Do not request it
  at all until the write feature is actually being built.
- **Sensitive, not Restricted.** Calendar scopes are sensitive, which means
  verification and a demonstration video — not the third-party security
  assessment that Gmail and Drive restricted scopes require, which costs tens of
  thousands and months. Adding a restricted scope later changes that, so do not.

## What Google checks, and what has to be true first

The review is mostly about whether the app is what it says it is. Have these in
place before submitting:

1. **A verified domain.** The OAuth client's origins and redirect URIs must be
   on a domain verified in Google Search Console under the same account.
2. **A privacy policy on that domain, reachable without signing in.** HireLens
   already has one at `/privacy`. It must explicitly name Google user data:
   what is read (calendar event times, titles, attendees), why (to find
   interviews and prepare for them), how long it is kept, and how to delete it.
   A generic policy that does not mention Google data is the most common reason
   a submission comes back.
3. **The Limited Use disclosure.** The policy must state that the app's use of
   information received from Google APIs adheres to the Google API Services User
   Data Policy, including the Limited Use requirements — and link it. This is a
   specific sentence reviewers look for.
4. **A homepage that explains the app** to someone who has never seen it, on the
   same domain.
5. **A demonstration video** — unlisted YouTube is fine — showing: the OAuth
   consent screen with the scopes visible, what the app does with the data once
   granted, and the disconnect flow. Record it against the real deployment.
6. **An in-product way to disconnect.** Settings already has the shape of this
   for browsers; Calendar needs the same, and it must revoke at Google rather
   than only deleting the local row.

## The order to do it in

1. Create the Google Cloud project and configure the OAuth consent screen as
   **External**. Add the scopes above.
2. Add yourself and a colleague as test users. **In this state the integration
   is fully functional for those accounts** — which means Phase 5 can be built
   and tested end to end while verification is pending. That is why starting the
   paperwork early costs nothing.
3. Verify the domain in Search Console.
4. Update `/privacy` with the Google-specific section and the Limited Use
   sentence.
5. Submit for verification. Expect it to take weeks and to come back at least
   once with a question.
6. Record the video against the deployed app once the flow is real.

## Environment variables

These are read now — the integration is built. Without them the Settings page
reports that calendar sync is not configured and offers nothing, which is the
correct behaviour for a deployment that has not set Google up.

```
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
# Must exactly match a redirect URI registered on the OAuth client.
GOOGLE_REDIRECT_URI=https://your-domain/api/integrations/google/callback
```

`TOKEN_ENCRYPTION_KEY` encrypts the refresh tokens. It is required in
production: the app refuses to write a token without it rather than storing one
in the clear.

**Everything else is done.** The OAuth flow, incremental sync, interview
classification, application matching, the confirmation UI, revocation on
disconnect and on account deletion are all implemented and covered by
`npm run test:calendar`. What remains is Google's review.

## One design decision already made

**Matching an event to an application is always user-confirmed.** The
`calendar_events` table carries `match_state` (`suggested` / `confirmed` /
`ignored`) and `match_confidence` for exactly this reason. A wrong automatic
match writes into someone's application timeline, which is their own record of
their job search — so the product suggests, and the person confirms.

The reasons behind a suggestion are shown in the user's own words — "someone
from a monzo.com address is on the invitation" — rather than as a confidence
percentage. One can be checked in a second; the other can only be taken on
faith.
