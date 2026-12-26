# Track 40: the participant's side

ui-status part 2, group 1: J (browse), K (auction page), L (steps checklist), Q (landing for email links). Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/page.tsx`, `app/(main)/**` except `profile/**`, `components/common/auction/**`, `packages/api/src/auction-public/**`, `apps/web/e2e/40-*`.

**From track 00, already there:** the ten statuses, `Countdown`, `DateTime`, `Money`, polling by status, the file components, the attribute renderer on the backend's property model (L.4), `seed.auction(status)` with two participants.

**Verdict:** fix browse and the email landing in place. Rebuild the logic of the auction page and the steps checklist and keep their layout: the status and participant models changed under them.

**Lane 40** (`README.md`, "Running the lanes"): worktree `../oxneer-ui-40`, branch `ui/40-participant`, web port 3040. It shares the backend and its data with lanes 30 and 50.

**Track 60 builds on this:** payment and checkout (M), the offer panel (N), the result (O) and "my auctions" (P). Leave the action panel's live state and the ended state as named slots with a plain text until those designs arrive.

**Who sees what:** a participant is told less than an auctioneer. They read `status.type` and `changedAt`, the reason of a cancellation, the cause of a failure, nothing of CLOSED. A visitor who is not signed in gets 404 for an ended auction.

## Resume here

- **Next task:** T40-02.
- **Order (2026-12-26):** T40-01 to T40-04, T40-12, T40-07 to T40-11, then T40-05 and T40-06, then T40-13. The two invitation tasks come last: they need the private auction with an invitation that lane 30 seeds in T30-07 (checkpoint 1), which the coordinator merges into this lane's branch. If it is not merged when their turn comes, tell the user and wait for the merge; do not write a second seed.
- **State:** T40-01 done (2026-12-26).
- **The browser of the journeys on this machine:** Playwright's own Chromium is not installed here (`~/Library/Caches/ms-playwright` holds none), so this lane runs its journeys and looks with the machine's Chrome: `PW_CHANNEL=chrome npx playwright test e2e/40-…` from `apps/web`. Nothing was installed.
- **What later tasks find already there (T40-01):** `components/common/auction/{direction-words.ts,own-invitation.ts,auction-unit.ts,browse-timing.ts,PublicStatusBadge.tsx}`, `app/(main)/auctions/_hooks/publicAuctionQueries.ts` (add the auction page's reads to it; the `Reader` in a key), `e2e/40-support.ts` (`publishedAuctionWith`, `join`, the grid's locators). `components/common/auction/auction-timing.ts` and its test are the old helper: `AuctionActionPanel` is its last user, and it goes when T40-03 rebuilds the panel.

## Questions for the user

(none yet)

## Shared changes needed

- `PublicAuctionSections.tsx` imports `WorkflowStepDetails` and `WorkflowStagesTimeline` from the admin area. Track 00 (T00-18) forbids such imports; what this track needs from them is rebuilt here from the step types.
- **1 (T40-01). `apps/web/src/hooks/usePublicAuctions.ts` has no user left** (track 00's folder). It read `GET /auctions/public` through the legacy client; the grid and the preview read `publicAuctionQueries` now. Delete it, at the latest with `legacy` in T00-90.
- **2 (T40-01). `apps/web/src/hooks/useCategories.ts` is still on the legacy client** (track 00's folder; `masterApi.getCategories(true)`, two calls stitched together). The browse grid and the admin auction list use it for their category filters. It works for a visitor (`GET /master/categories` and `/master/sub-categories` answer 200 without a sign-in). Whoever moves the master data to `@oxneer/api` (lane 50 owns `packages/api/src/master`) gives it a query; this track changes nothing in it.
- **3 (T40-01). The contract test reads `packages/api/openapi/answers` only.** A lane records its answers in its own folder (`packages/api/src/auction-public/__tests__/answers`, as track 20 did in `auction-setup`), where nothing holds them against the corrected document. Asked for: the contract test also reads the lanes' `__tests__/answers` folders, or the coordinator moves the lanes' answers into `openapi/answers` at a merge.

## Tasks

Sources name ui-status items (`K.5`), the journey `../oxneer/docs/ui-integration/participant.md` and the brief `../oxneer/docs/UI-DESIGN-BRIEF.md`. Every "done when" is checked in the browser against the running backend, on the lane's own port, in two looks: dark at 1440 wide and light at 390 wide. All four combinations are looked at in the track's ui-review (`README.md`, "Checks").

### T40-01 Browse

- **Status:** done (2026-12-26)
- **Sources:** J.1 to J.3; participant.md, "Visitor or participant", "Discovering auctions"; brief J.
- **Files:** `app/page.tsx`, `components/common/auction/{AuctionGrid.tsx,PublicAuctionCard.tsx}`, `app/(main)/auctions/_hooks/publicAuctionQueries.ts`, `packages/api/src/auction-public/auctions.ts`.
- **Done when:** the grid reads `GET /auctions/visible`, signed in and not; a card shows status, price with `settings.currency`, the picture, and the viewer's own state (invited, taking part); the list polls every 30 seconds, faster while a card is live.
- **Checked first, against the running backend** (a probe spec with a visitor and the seed's two participants, deleted again): the list answers 200 without a sign-in; an item carries `unit` (and so `openingPrice`) and `protocol` without `x-expand`, and `round` with `standingPrice` once it is live; someone who joined a public auction reads `myInvitation: {"status": {"NA": …}}` with no `expiresAt`, the other participant and the visitor read none; `fromTime` with a `Z` is taken, a time without an offset is `bad-request`; `direction=SIDEWAYS` is `bad-request`, six phrases `constraint-violation-exception`; an empty page says `pageSize: 0`; the latest start comes first (BF-40-01); a listing without a picture answers 404 at its thumbnail (BF-40-02).
- **Done:**
  - **The call** (`packages/api/src/auction-public/auctions.ts`): `listVisibleAuctions(api, query)` with the generated query type, `pictureAddressOfListing(listingId)`, and the names `VisibleAuctionQuery`, `AuctionDirection`, `OwnInvitation`, `OwnInvitationStatus`. Five answers recorded from the backend are in `__tests__/answers` (shared change 3).
  - **J.1:** the grid and the preview beside the headline read `GET /auctions/visible` through `publicAuctionQueries.list(query, reader)`. It is read again by `auctionListInterval`: every 30 seconds, every 5 while a card is live or in its last minute before the start.
  - **J.2:** the card reads `status.type`. A published auction says "Upcoming" (`PublicStatusBadge`: the brief's word for a visitor; every other status has the shared pill and the backend's word). What the card says of time follows the status and never the clock (`browse-timing.ts`): "Closes in" with a countdown to `closesAt` while live, "Starts in" with a countdown for a start within a day, "Starts" with the date before that; past its instant a countdown says "Closing…" or "Starting…" until the next read brings the status.
  - **J.3:** the price is `Money` with `settings.currency` ("$10,000.00" for a USD auction), named "Opening bid" or "Opening ask" by the direction.
  - **Not built yet, now built:** the picture (the thumbnail of the unit's first listing, a placeholder when it has none); "Selling" / "Buying" on the card and as a filter (`direction`); "Private"; the scheduled end; the signed-in person's own state from `myInvitation` (`own-invitation.ts`): "Invited: accept by …" (`expiresAt`), "Told about it: join before …" (`entryClosesAt`), "Joined", "Accepted". `takesPart` is true for the last two only: an invitation alone does not count (T40-02 uses it).
  - **Words by direction** are in one table (`direction-words.ts`: side, offer, participant, opening price) for every later screen of the track.
  - **A failed read** is shown as the admin lists show it: `ProblemState` with "Try again" when nothing was read, a line above the cards when a later read fails. The count is not shown while there is no answer.
- **Where the task's files did not fit the rule of T00-18, and what was done instead:** shared code (`components/**`) may not import from `src/app`, so the grid cannot read `app/(main)/auctions/_hooks/publicAuctionQueries.ts` itself. The query stays where the task puts it; `useAuctionBrowse` and `useAuctionPreview` (`_hooks/useAuctionBrowse.ts`) hold the filters and the reads; the home page calls them and hands the result to `AuctionGrid` and `HeroSection`, which only show. The filters and the shape of that state are in `components/common/auction/browse-filters.ts`, so both sides name the same types. Nothing of the rule was bent.
- **Beyond the task's words: who reads is in the query's key.** The same address answers differently for a visitor and for each person (private auctions, `myInvitation`), so the key carries the username or null, and a list waits until the session is read (one read of the list per page load, not two). The journey "signing out on the page" passes with and without it (the app forgets every read on a sign-out and the page reads anew); the key makes that a property of the query and not of how a sign-out happens to be written.
- **Files beyond the task's list:** `components/common/auction/{HeroSection.tsx,BrowseTimingValue.tsx,PublicStatusBadge.tsx,browse-filters.ts,browse-timing.ts,own-invitation.ts,auction-unit.ts,direction-words.ts}`, `app/(main)/auctions/_hooks/useAuctionBrowse.ts`, `e2e/40-support.ts`, `e2e/40-browse.spec.ts`, the tests below.
- **Findings:** BF-40-01 (the list's order puts live auctions last; no status filter), BF-40-02 (nothing says whether a listing has a picture: a 404 per card without one). None blocks.
- **Checked in the browser against the real backend** (Chrome, port 3040; nothing mocked except a held-back answer and a cut connection): `e2e/40-browse.spec.ts`, 7 tests:
  - a visitor: the list answers 200 with nobody signed in; the card of a seeded auction says "Upcoming", "Selling · Electronics · Mobile", "Opening bid ₹10,000.00", "Starts in" with a countdown and the end as a date, no state of the viewer's own; its picture is one the browser read from `…/listings/{id}/thumbnail/content` without a sign-in; the card opens `/auctions/{id}`;
  - a listing without a picture has the placeholder;
  - a participant: "Joined" on the auction they joined, nothing on one they did not; a reverse auction in USD says "Buying", "Opening ask", "$10,000.00"; "Buying" asks the backend with `direction=REVERSE` and keeps the card, "Selling" leaves "No auctions match your search", "Clear filters" empties the search and goes back to "All";
  - signing out on the page: "Joined" is gone from the card, which stays;
  - an auction about to start: "Upcoming" with "Starts in", then "Live" with "Closes in" and a countdown under a minute, then gone from the grid when it fails (an ended auction is never listed), on one load of the page; while live the list is read at least twice (the 5 seconds);
  - the cards' places show while the first answer is held back; with the connection cut the grid says "The server could not be reached" and shows no count, and "Try again" reads the cards;
  - on a phone the cards are one below the other and nothing is wider than the screen.
- **Looked at** dark at 1440 and light at 390, signed in as a participant: the headline with the preview, the grid with twelve cards and its pages, a card with a picture and "Joined", a buying card in dollars, a live card with its countdown, the empty search. Nothing is wider than the screen; the console has no error.
- **Tests:** `packages/api`: `auction-public/__tests__/auctions.test.ts` (7, on recorded answers). Web: `components/common/auction/__tests__/browse.test.ts` (29: filters, own state, timing, unit, words) and `PublicAuctionCard.test.tsx` (16), `app/(main)/auctions/_hooks/__tests__/useAuctionBrowse.test.tsx` (15).
- **Mutations:** 25 wrong lines planted one at a time (the key, the polling, the wait for the session, the debounce, the page of another list, the failed-read states, the own states, the timing rule, the day's end, the direction filter, the bundle's items, the currency, the words, the private mark, the status word): 24 caught at once; one survived (the cards that stay while another page loads) and is caught by a test added for it.
- **Not checked in a browser:** "Invited: accept by …" and "Told about it: join before …" (they need an invitation, which the seed of T30-07 brings at checkpoint 1; component tests until then, and T40-05 looks at them); a soft close moving a card's countdown (component test); a bundle's first listing giving the picture (unit test).
- **Not done here:** the standing price on a live card (the brief's card has the opening price; the price now is the auction page's, T40-03); the server's clock for the cards' countdowns (the list answers no `serverTime`; the admin list counts against the device's clock too).
- **Test data left in the database `oxneer`:** per run of the spec six published auctions `Seeded SCHEDULED auction.*` (one of them reverse, in USD), one that ended FAILED, and one participant `e2e_bidder*` who signed out; from the probe and the looks about a dozen more of the same kinds.
- `npm run typecheck`, `npm run lint` (0 errors; none of the 41 warnings of the web app is in this task's files), `npx jest` in `apps/web` (2,561), `npm test -w @oxneer/api` (597) and `check-ui-rules` on `components/common/auction` and `app/page.tsx` (0) pass.

### T40-02 Auction page: data and the viewer's state

- **Status:** todo
- **Sources:** K.1 to K.4, K.7, K.9; participant.md, "The auction page", "My record and my steps"; guide, "Statuses and who sees what"; brief K.
- **Files:** `app/(main)/auctions/[id]/page.tsx`, `_hooks/usePublicAuction.ts` (replaced by queries), `_lib/viewer-state.ts` with tests, `packages/api/src/auction-public/participant.ts`.
- **Do:** one pure function from (auction, own participant record, session) to the viewer's state: visitor, can join, invited, taking part with steps open, ready, entry closed, live, ended as winner, ended otherwise.
- **Done when:** the page opens for each of the ten seeded auctions as a visitor, as a participant and as someone not taking part, and shows the right state each time; a record that only says "invited" does not count as registered.

### T40-03 Action panel

- **Status:** todo
- **Sources:** K.5, K.8; participant.md, "Joining a public auction"; guide, "Entering an auction after its start"; brief K.
- **Files:** `app/(main)/auctions/_components/AuctionActionPanel.tsx`, `_lib/join-problems.ts`.
- **Done when:** the price comes from the round (standing price, or the clock's price); "Join" is offered until `entryClosesAt`, also for a live auction that still takes entries; each of the five refusals of a join shows its own text by `code`.

### T40-04 Facts, rules, items, files

- **Status:** todo
- **Sources:** K.6, K.4; participant.md, "Files of the auction"; brief K.
- **Files:** `app/(main)/auctions/_components/{AuctionFacts.tsx,PublicAuctionSections.tsx}`.
- **Done when:** the visibilities come from `protocol`; the rules are told in words from the policies; items, pictures and documents show; every time is in the viewer's zone with the auction's zone beside it when they differ.

### T40-05 Accept and decline an invitation

- **Status:** todo
- **Sources:** Q.2, Q.3; participant.md, "Accepting a private invitation", "Declining an invitation"; brief Q.
- **Files:** `components/common/auction/InvitationActionCard.tsx`, `packages/api/src/auction-public/invitations.ts`.
- **Done when:** an invited person accepts with the link's code without typing it, and declines; an expired or cancelled invitation shows its own text. Needs a private auction with an invitation from the seed: `apps/web/e2e/support/seed/invitations.ts`, which lane 30 writes in T30-07 and the coordinator merges in at checkpoint 1. The link of the mail is opened at this lane's own address with the helper of T00-28.

### T40-06 Landing for email links

- **Status:** todo
- **Sources:** Q.1, Q.4, C.6; guide, "Links in emails"; brief Q.
- **Files:** `app/(main)/[...slug]/page.tsx`, `_lib/email-link.ts` with tests.
- **Done when:** every kind of link found in the mail sink (invitation, steps, result, the auctioneers' links into `/admin/auctions/{id}/view`) lands on the right screen, through sign-in when one is needed, and a damaged link shows a clear message.

### T40-07 Steps checklist: the model

- **Status:** todo
- **Sources:** L.1, L.8, K.9; participant.md, "Pre-auction steps", "A step the auctioneer did for you", "Deadlines, reminders and eligibility", "The winner's post-auction steps"; brief L.
- **Files:** `app/(main)/auctions/_components/WorkflowWizard.tsx` (rebuilt), `components/common/workflow-steps.ts` → `app/(main)/auctions/_lib/step-progress.ts` with tests, `packages/api/src/auction-public/steps.ts`.
- **Do:** one pure function from (workflow, `stepProgress[]`) to the checklist: each step's state, whether it is sent with `POST` (first time) or `PATCH` (again), whether it can be skipped, its deadline, a rejection with its reason, a step the auctioneer did.
- **Done when:** the checklist is right for a participant with steps pending, completed, rejected and skipped, and for the winner of an AWARDED auction (post-auction steps); it polls every 30 seconds.

### T40-08 Terms step

- **Status:** todo
- **Sources:** L.7; brief L.
- **Files:** `app/(main)/auctions/_components/wizard/TnCFormStep.tsx`.
- **Done when:** terms given as text are shown, terms given as a document are offered as a download, and accepting completes the step.

### T40-09 Form step

- **Status:** todo
- **Sources:** L.2 to L.4; participant.md, "The form: GET form and answers", "Files of a step: receipts and form files"; brief L.
- **Files:** `app/(main)/auctions/_components/wizard/ParticipantCustomForm.tsx`.
- **Done when:** the form is read from `…/participants/me/workflow/{stepId}/form` (no metadata permission needed), filled through track 00's renderer, sent as `answers`, and opened again with the saved answers and files.

### T40-10 Bank details step

- **Status:** todo
- **Sources:** L.6; participant.md, "Bank details (iam)"; brief L.
- **Files:** `app/(main)/auctions/_components/wizard/BankDetailStep.tsx` (uses `components/common/bank/**` of track 10).
- **Done when:** the participant picks one of their accounts or adds one, and the step completes with `bankDetailId`. If track 10's bank components are not done yet, write that under "Shared changes needed" and go on.

### T40-11 Payment step, read-only

- **Status:** todo
- **Sources:** L.5, M.2; payments.md, "Payment steps", "What to pay"; brief L.
- **Files:** `app/(main)/auctions/_components/wizard/PaymentStepDetails.tsx`, `_lib/payment-due.ts` with tests.
- **Done when:** both payment step types are recognised; what is due is read from the backend's payment-due call and shown head by head with its refund terms. Paying (online and reporting an offline payment) is track 60, entry M.

### T40-12 Ended auctions

- **Status:** todo
- **Sources:** K.3; participant.md, "After the close"; guide, "Statuses and who sees what".
- **Files:** `app/(main)/auctions/_components/AuctionActionPanel.tsx`, `_lib/viewer-state.ts`.
- **Done when:** CLOSED shows "the result is being confirmed"; CANCELLED its reason; FAILED its cause; UNFULFILLED and SETTLED their plain text; the page polls every 2 to 3 seconds after the close until the status leaves LIVE and stops on a final status.

### T40-13 Journeys

- **Status:** todo
- **Sources:** T40-01 to T40-12.
- **Files:** `apps/web/e2e/40-join.spec.ts`, `40-invitation.spec.ts`.
- **Done when:** two specs pass against the real backend: a participant finds a public auction, joins and completes its steps; an invited person follows the link from the mail sink and accepts.
