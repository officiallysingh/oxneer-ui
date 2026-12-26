# Track 40: the participant's side

ui-status part 2, group 1: J (browse), K (auction page), L (steps checklist), Q (landing for email links). Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/page.tsx`, `app/(main)/**` except `profile/**`, `components/common/auction/**`, `packages/api/src/auction-public/**`, `apps/web/e2e/40-*`.

**From track 00, already there:** the ten statuses, `Countdown`, `DateTime`, `Money`, polling by status, the file components, the attribute renderer on the backend's property model (L.4), `seed.auction(status)` with two participants.

**Verdict:** fix browse and the email landing in place. Rebuild the logic of the auction page and the steps checklist and keep their layout: the status and participant models changed under them.

**Lane 40** (`README.md`, "Running the lanes"): worktree `../oxneer-ui-40`, branch `ui/40-participant`, web port 3040. It shares the backend and its data with lanes 30 and 50.

**Track 60 builds on this:** payment and checkout (M), the offer panel (N), the result (O) and "my auctions" (P). Leave the action panel's live state and the ended state as named slots with a plain text until those designs arrive.

**Who sees what:** a participant is told less than an auctioneer. They read `status.type` and `changedAt`, the reason of a cancellation, the cause of a failure, nothing of CLOSED. A visitor who is not signed in gets 404 for an ended auction.

## Resume here

- **Next task:** T40-07 (T40-04 waits on BF-40-04 for the rules in words).
- **Order (2026-12-26):** T40-01 to T40-04, T40-12, T40-07 to T40-11, then T40-05 and T40-06, then T40-13. The two invitation tasks come last: they need the private auction with an invitation that lane 30 seeds in T30-07 (checkpoint 1), which the coordinator merges into this lane's branch. If it is not merged when their turn comes, tell the user and wait for the merge; do not write a second seed.
- **State:** T40-01, T40-02, T40-03 and T40-12 done (2026-12-26). T40-04 done but for the rules in words, blocked on BF-40-04.
- **The browser of the journeys on this machine:** Playwright's own Chromium is not installed here (`~/Library/Caches/ms-playwright` holds none), so this lane runs its journeys and looks with the machine's Chrome: `PW_CHANNEL=chrome npx playwright test e2e/40-…` from `apps/web`. Nothing was installed.
- **What later tasks find already there (T40-01):** `components/common/auction/{direction-words.ts,own-invitation.ts,auction-unit.ts,browse-timing.ts,PublicStatusBadge.tsx}`, `app/(main)/auctions/_hooks/publicAuctionQueries.ts` (add the auction page's reads to it; the `Reader` in a key), `e2e/40-support.ts` (`publishedAuctionWith`, `join`, the grid's locators). `components/common/auction/auction-timing.ts` and its test are the old helper: `AuctionActionPanel` is its last user, and it goes when T40-03 rebuilds the panel.
- **What later tasks find already there (T40-02):** `auctions/_lib/viewer-state.ts` (every screen of the page asks `viewerStateOf`; T40-12 refines `ENDED` and `RESULT_AWAITED` in the panel, not here), `auctions/_lib/step-progress.ts` (T40-07 builds on it), `auctions/_hooks/{useAuctionPage.ts,useJoinAuction.ts}`, `auctions/_testing/auction-fixture.ts` (an auction and a record for component and hook tests), `e2e/40-support.ts` (`join`, `acceptTerms`, `tellAbout`, `revoke`, `cancelAuction`, `actionPanel`, `stepRows`), and 18 recorded answers of this task in `packages/api/src/auction-public/__tests__/answers` (the five refusals of a join among them).

## Questions for the user

(none yet)

## Shared changes needed

- `PublicAuctionSections.tsx` imports `WorkflowStepDetails` and `WorkflowStagesTimeline` from the admin area. Track 00 (T00-18) forbids such imports; what this track needs from them is rebuilt here from the step types.
- **1 (T40-01). `apps/web/src/hooks/usePublicAuctions.ts` has no user left** (track 00's folder). It read `GET /auctions/public` through the legacy client; the grid and the preview read `publicAuctionQueries` now. Delete it, at the latest with `legacy` in T00-90.
- **2 (T40-01). `apps/web/src/hooks/useCategories.ts` is still on the legacy client** (track 00's folder; `masterApi.getCategories(true)`, two calls stitched together). The browse grid and the admin auction list use it for their category filters. It works for a visitor (`GET /master/categories` and `/master/sub-categories` answer 200 without a sign-in). Whoever moves the master data to `@oxneer/api` (lane 50 owns `packages/api/src/master`) gives it a query; this track changes nothing in it.
- **3 (T40-01). The contract test reads `packages/api/openapi/answers` only.** A lane records its answers in its own folder (`packages/api/src/auction-public/__tests__/answers`, as track 20 did in `auction-setup`), where nothing holds them against the corrected document. Asked for: the contract test also reads the lanes' `__tests__/answers` folders, or the coordinator moves the lanes' answers into `openapi/answers` at a merge.
- **4 (T40-02). `participant-not-found` is not in `PROBLEM_CODES`** (`packages/api/src/problem.ts`, track 00's file). `getOwnParticipant` acts on it (no record is an answer, not a failure) and compares `problem.code` with the text meanwhile, as track 20 did before its codes were named in T00-29. The five codes of a refused join belong there too (T40-03): `participant-already-exists`, `auction-entry-closed`, `join-auction-not-published`, `participation-revoked`, `join-auction-not-public`. `_lib/join-problems.ts` looks them up by their text meanwhile.
- **5 (T40-02). The generic names of a participant's wire types are left free.** `Schemas['Invitation']` and `Schemas['StepProgress']` are read by lane 30 (every participant of an auction) and by this lane (one's own). Two folders that both export `StepProgress` would break the package's `export *`, so this lane names its own `OwnParticipant`, `OwnStepProgress`, `OwnStepState` (and `OwnInvitationStatus` since T40-01). If both lanes need the plain names, they belong once in `packages/api/src/types.ts`, beside `Step` and `Policy`.
- **6 (T40-02). `components/common/SiteFooter.tsx` offers "Sign in" and "Create account" to someone who is signed in** (track 00's folder). Seen on every look of the auction page as a participant. Asked for: the footer's account links follow the session, as the navigation bar does.
- **7 (T40-02). The seed's listing takes whatever category the shared database lists first.** After lane 50 made a category, the seeded auctions read "Selling · Lane Fifty Probe · Lane Fifty Sub" and no longer "Electronics · Mobile". This lane's specs name no category any more (`40-browse.spec.ts` did, in T40-01, and failed on it). Nothing to change in the seed; a spec that names a category must make its own.
- **8 (T40-02). `e2e/40-support.ts` has `tellAbout`: the auctioneer tells a user about a public auction** (`POST /auctions/{id}/invitations`, a notice without a code). The invitation seed of T30-07 will make private invitations and may hold the same call. After checkpoint 1 this lane uses the seed's and drops its own (T40-05).
- **9 (T40-03). The seed keeps "place the lowest open offer" to itself** (`offer` in `e2e/support/seed/auctions.ts`, not exported). `e2e/40-support.ts` has the same call as `placeLowestOffer`, for a test that watches the standing price move. Track 60 will need it as well. Asked for: the seed exports its own; this lane then drops the copy.
- **10 (T40-03). The seed has no recipe for a running auction that still takes entries, for a clock, or for sealed offers.** `e2e/40-support.ts` makes them from the seed's SCHEDULED and DRAFT auctions with the setup calls of `@oxneer/api` (`liveAuctionStillOpen`, `liveAuctionWith(seed, FALLING_CLOCK | SEALED_OFFERS)`). Lanes 30 and 60 need the same auctions; they could move into the seed as recipes.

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

- **Status:** done (2026-12-26)
- **Sources:** K.1 to K.4, K.7, K.9; participant.md, "The auction page", "My record and my steps"; guide, "Statuses and who sees what"; brief K.
- **Files:** `app/(main)/auctions/[id]/page.tsx`, `_hooks/usePublicAuction.ts` (replaced by queries), `_lib/viewer-state.ts` with tests, `packages/api/src/auction-public/participant.ts`.
- **Do:** one pure function from (auction, own participant record, session) to the viewer's state: visitor, can join, invited, taking part with steps open, ready, entry closed, live, ended as winner, ended otherwise.
- **Done when:** the page opens for each of the ten seeded auctions as a visitor, as a participant and as someone not taking part, and shows the right state each time; a record that only says "invited" does not count as registered.
- **Checked first, against the running backend** (two probe specs, deleted again; 18 whole answers kept as the API tests' recorded answers):
  - `GET /auctions/{id}/visible` for the ten seeded statuses: a visitor and a stranger read PUBLISHED and LIVE, and 404 `auction-not-found` for the other eight; the seed's participants read LIVE and everything after it (they joined), with `myInvitation` `NA`. The winner alone reads `result.won: true`, `status.details.winnerParticipantId` and `mySettlements`; a CLOSED auction has no `result`; the winner of an UNFULFILLED one reads `won: false`.
  - `GET …/participants/me`: 404 `participant-not-found` without a record (also for a draft and an unknown auction), 401 for a visitor, **403 `authorization-denied-exception` for an auctioneer's account** (no permission to take part), 200 with `stepProgress` for someone only told about the auction (`ANNOUNCED`, steps PENDING) and for someone revoked (`REVOKED`, the reason in `invitation.comments`).
  - A revoked participant's view of a public auction has **no `myInvitation`**; their record has the status. Someone told about an auction still reads it after it is cancelled; someone revoked does not.
  - A join is refused with `participant-already-exists`, `participation-revoked`, `join-auction-not-published` (a scheduled and a cancelled auction), `auction-entry-closed` (a live one), all 409; an auctioneer's account with 403 `authorization-denied-exception`.
- **Done:**
  - **The calls** (`packages/api/src/auction-public`): `getVisibleAuction(api, id)` in `auctions.ts`; `participant.ts` with `getOwnParticipant(api, auctionId)` (the record, or **null** for `participant-not-found`: no record is an answer), `joinAuction(api, auctionId)` (the new record's id), and the types `OwnParticipant`, `OwnStepProgress`, `OwnStepState` (shared change 5).
  - **The viewer's state** (`app/(main)/auctions/_lib/viewer-state.ts`): `viewerStateOf(auction, record, viewer, now)` answers one of `VISITOR`, `CAN_JOIN` (with `announced`), `INVITED` (with `acceptBy`), `STEPS_OPEN`, `READY`, `LIVE`, `ENTRY_CLOSED` (with `closedAt`), `RESULT_AWAITED`, `ENDED_AS_WINNER`, `ENDED`, `OUT` (revoked, declined, expired, cancelled; the auctioneer's reason for a revoke), `CANNOT_TAKE_PART` (an account without the permission) and `NOT_PUBLISHED`. The auction's status decides first; the clock is asked one thing, whether a live auction's entry has closed (`canBeEntered`: published, or live until `entryClosesAt`). The invitation's status is the record's, else the view's (`invitationStatusOf`): the view leaves a revoke out. Only `NA` and `ACCEPTED` take part (`takesPartWith`), and only with every mandatory step before the auction COMPLETED may a person make offers (`isEligible`).
  - **K.1:** the page reads `GET /auctions/{id}/visible` (`publicAuctionQueries.detail`), again every 3 seconds while live and in the last minute before the start, every 30 otherwise, not at all once the status is final, and not once the backend has stopped showing the auction.
  - **K.2, K.3:** the status is `status.type`; all ten have a state and a text. "Join" is offered only where the auction can be entered.
  - **K.4:** currency and zone are `settings.currency` and `settings.timeZone`; the two times of the panel show the auction's time beside the viewer's where the clocks differ (`DateTime` with `auctionZone`).
  - **K.6 (of T40-04, needed for the types):** the facts read `protocol.mechanism`, `offerVisibility` and `participantVisibility`, in the backend's sentences.
  - **K.7:** a record is no registration. Someone invited or told about the auction is not shown as taking part, reads the steps without progress ("Accept the invitation to start", "Join to start"), and someone revoked reads "Your participation in this auction was revoked" with the reason, and no "Join".
  - **K.9:** the steps are the auction's `workflow` by phase and order; a participant's progress is `stepProgress[]` matched by `stepId`, with the five states in words ("To do", "Waiting for the auctioneer", "Rejected" with the reason, "Skipped", "Done"). `_lib/step-progress.ts` holds this; T40-07 builds the checklist on it.
  - **The page** (`[id]/page.tsx`) picks one of four: the places while loading, "not open" or "has ended" for `auction-not-found` (BF-40-03), a problem with "Try again", or the auction. `useAuctionPage` composes the two reads and the state. The own record is read only for someone signed in whose account may take part: a visitor has none, and an auctioneer's account is refused it with a 403 the app would take for a page that may not be opened. The page waits for the record before it shows anything, so "Join" never shows to someone who joined.
  - **The panel is in the page once**, placed by the grid (after the title on a phone, beside the rest and sticky on a wide screen). It was rendered twice before, one hidden.
  - **Joining** (`useJoinAuction`) works with the backend's sentence for a refusal; the texts by `code` are T40-03.
- **Moved, as the track file names them:** `AuctionActionPanel.tsx`, `AuctionFacts.tsx` and `PublicAuctionSections.tsx` from `[id]/_components` to `auctions/_components`, all three rewritten on the generated `Auction`. `WorkflowStatusCard.tsx` is gone (its progress is in the steps section), `[id]/_hooks/usePublicAuction.ts` is gone. The three imports from the admin area in `PublicAuctionSections.tsx` are gone with the timeline they brought (track 00's rule of T00-18 holds here now).
- **Left as it was, on purpose:** the steps dialog is still the earlier wizard (`WorkflowWizard.tsx` and `wizard/*`, on the legacy client). `StepsDialog.tsx` is the one place where the generated steps are handed to it, with a cast and a comment; T40-07 rebuilds it. Until then only its terms step can be done through the UI, and the wizard does not see it as done (ui-status L.1).
- **Not done here (their own tasks):** the price from the round and the join refusals by code (T40-03); rules in words, items, pictures, files (T40-04); accepting and declining (T40-05: the panel says "You are invited" with the expiry and no button yet); the texts of an ended auction, its cause and the polling after the close (T40-12; the panel says "This auction has ended" or "You won this auction"); the offer panel (track 60; a live participant reads "you can bid").
- **Files beyond the task's list:** `auctions/_hooks/{useAuctionPage.ts,useJoinAuction.ts,useReader.ts}` (the last taken out of `useAuctionBrowse.ts`), `auctions/_lib/step-progress.ts`, `auctions/_components/{AuctionHeader.tsx,AuctionPageSkeleton.tsx,AuctionUnavailable.tsx,StepsDialog.tsx}`, `auctions/_testing/auction-fixture.ts`, `e2e/40-auction-page.spec.ts`, and in `e2e/40-support.ts`: `join` answers the record's id, `acceptTerms`, `tellAbout` (shared change 8), `revoke`, `cancelAuction`, the page's locators.
- **Findings:** BF-40-03 (one 404 for an ended auction, a private one and a broken link). Does not block.
- **A fix of T40-01:** `40-browse.spec.ts` named the seed's category ("Electronics · Mobile"); the shared database's first category is another lane's now (shared change 7). It asserts the shape of the line.
- **Checked in the browser against the real backend** (Chrome, port 3040; nothing mocked except a held-back answer and a cut connection): `e2e/40-auction-page.spec.ts`, 14 tests:
  - one auction of each of the ten statuses, opened by a visitor (PUBLISHED: "Sign in to join"; LIVE: "This auction can no longer be entered"; the other eight: "This auction is not open" with a "Sign in" link that comes back), by a participant who took part and was outbid (PUBLISHED: "Join auction"; LIVE: "you can bid"; CLOSED: "The result is being confirmed"; AWARDED, SETTLED, FAILED, UNFULFILLED: "This auction has ended"; DRAFT, SCHEDULED and the CANCELLED one nobody had joined: not open, and no "Sign in"), by the winner (AWARDED and SETTLED: "You won this auction"; CLOSED: awaited; UNFULFILLED and FAILED: ended), and by someone who takes part in none (PUBLISHED: "Join auction"; LIVE: entry closed; the others: not open);
  - a visitor reads the title, "Selling", "Upcoming", the countdown, both times, "Opening bid ₹10,000.00", the step without anybody's progress, currency, zone and the protocol's sentences; the sign-in link carries the way back; nobody's record is asked for;
  - a participant joins with the button, has "To do" on the step and "Complete the steps to make bids", and after accepting the terms is "Ready to bid" with "Done";
  - someone only told about the auction (a record with a PENDING step) is offered "Join auction" with "The auctioneer told you about this auction", no progress on the step, and takes part after joining;
  - someone revoked reads the reason and has no button;
  - someone who joined an auction that is then cancelled still reads it, as ended, with the status "Cancelled";
  - an auctioneer's account reads the auction, is told "This account can’t take part in auctions", and its record is never asked for;
  - without a reload, a participant's page goes from "Ready" to "Live" to "Failed"/ended as the backend's clock runs the auction, and a visitor's page from "Sign in to join" to entry closed to "This auction has ended", after which the auction is not asked for again (7 seconds watched);
  - the page's places show while the answer is held back; with the connection cut it says "The server could not be reached", and "Try again" reads it;
  - on a phone the panel comes straight after the title, and nothing is wider than the screen.
- **Looked at** dark at 1440 and light at 390, in eight states each: a visitor, "not open", can join, steps open, ready, revoked, live, ended. Nothing is wider than the screen. The console holds only the browser's own lines for the answers the page expects (401 of the session read for a visitor, 404 of an auction that is not shown and of a record that is not there); no error of React.
- **Tests:** `packages/api`: `auction-public/__tests__/participant.test.ts` (14, on recorded answers). Web: `_lib/__tests__/viewer-state.test.ts` (63), `step-progress.test.ts` (23), `_components/__tests__/AuctionActionPanel.test.tsx` (27), `PublicAuctionSections.test.tsx` (15), `AuctionUnavailable.test.tsx` (4), `_hooks/__tests__/useAuctionPage.test.tsx` (23: the page's four states, who a record is read for, the polling, the join).
- **Mutations:** 48 wrong lines planted one at a time (the entry rule and its instant, whose status counts, who takes part, each branch of the state, the mandatory steps, the keys' reader, the polling's stop, who a record is read for, the wait for the record, the stale notice, the join's re-read, the panel's button and times, the steps' progress for someone who takes no part): 47 caught at once; one survived (the end the panel names is the close as offers moved it) and is caught by a test added for it.
- **Not checked in a browser:** `INVITED` (a private auction with an invitation: T40-05, after checkpoint 1; unit and component tests until then); a private auction's "Private" mark on the page; `DECLINED`, `EXPIRED`, `CANCELLED` of an invitation (the backend shows such a person the auction no more, so the state is for an answer that should not come); a live auction that still takes entries (`entryClosesAt` after the start: T40-03 makes one); a step that is SUBMITTED, REJECTED or SKIPPED (the seed's one step is the terms; T40-07); the auction's time beside the viewer's (the looks ran in the auction's own zone).
- **Test data left in the database `oxneer`:** per run of the spec one auction of each status (ten), about ten more PUBLISHED and two that ended FAILED, and six participants `e2e_bidder*`; from the probes and the looks about thirty auctions and ten participants more.
- `npm run typecheck`, `npm run lint` (0 errors; of the web app's 40 warnings one is in this track's folder, `[...slug]/page.tsx`, T40-06), `npx jest` in `apps/web` (2,716), `npm test -w @oxneer/api` (611), both specs of the track (21) and `check-ui-rules` on `app/(main)/auctions` (one hex colour in `wizard/ParticipantCustomForm.tsx`, the earlier wizard: T40-09) pass.

### T40-03 Action panel

- **Status:** done (2026-12-26)
- **Sources:** K.5, K.8; participant.md, "Joining a public auction"; guide, "Entering an auction after its start"; brief K.
- **Files:** `app/(main)/auctions/_components/AuctionActionPanel.tsx`, `_lib/join-problems.ts`.
- **Done when:** the price comes from the round (standing price, or the clock's price); "Join" is offered until `entryClosesAt`, also for a live auction that still takes entries; each of the five refusals of a join shows its own text by `code`.
- **Checked first, against the running backend** (a probe spec, deleted again; four whole answers kept as recorded answers of the API tests):
  - An auction published with "people can enter until the close" (`entryClose` `AT_CLOSE`) has `entryClosesAt` equal to `schedule.endTime`, before and after its start, and `settings.entryClose.type` `AT_CLOSE`. A participant joins it while it is LIVE (201), and has the step PENDING.
  - The round of a live open auction: `type` `OPEN_ROUND`, `status` `ACTIVE`, `standingPrice` (the opening price until the first offer). Of a first acceptance clock: `standingPrice` and `clock {price, tick, nextPrice, nextChangeAt}`, the two prices the same. Of a sealed auction: neither `standingPrice` nor `clock`. A visitor reads all three.
  - A private auction answers a join of someone not invited with 403 `join-auction-not-public` ("Self registration is allowed only for Public Auctions"), and shows them the auction as 404. A sealed auction is published only with a tie-breaking policy.
  - Nothing disagreed with the documents: no finding.
- **Done:**
  - **K.5, the price** (`_lib/panel-price.ts`, `panelPriceOf`): before the start, and once the auction is live no more, the opening price ("Opening bid" / "Opening ask"). While the round is active: an open auction's `round.standingPrice` as "Standing bid" / "Standing ask" (the brief's words, N); a clock's as "Price now", with "Moves to {next price} in {countdown}" while the clock still moves; a sealed auction shows no amount at all, and says "No price is shown: the bids are opened together at the close". The price of a round that was cleared is the result's to tell (T40-12), so an ended auction shows its opening price as before. The page reads a live auction every three seconds, so the price follows the offers and the clock without a reload.
  - **Entry after the start:** the state already offered "Join" and "Sign in to join" on a live auction until `entryClosesAt` (`canBeEntered`, T40-02). New: both say "You can still join until {time}" there (`lateEntryUntil`; the time with the auction's own beside it where the clocks differ). The line goes at the instant the entry closes, by a clock of one second. Someone who joins a running auction reads "You take part in this auction. Complete the steps to make bids." and, with the steps done, "you can bid".
  - **K.8, the refusals** (`_lib/join-problems.ts`, `joinRefusalOf`): each of the five codes has its own sentence. `participant-already-exists` is news, not an error ("You already take part in this auction.", an info toast), and the page then shows the steps. `auction-entry-closed`: "This auction can no longer be entered: its entry has closed." (the panel then names the time, in the viewer's zone; the backend's sentence names it in a fixed format). `join-auction-not-published`: "This auction can’t be joined now: it has ended, or it is not open yet." `participation-revoked`: "Your participation in this auction was revoked, so you can’t join it again." (the panel then shows the auctioneer's reason). `join-auction-not-public`: "This auction is private: you take part in it by invitation." Any other refusal is said in the backend's sentence, and one the app routes (the session ended, no access) is left to it. After every answer the auction and the record are read again (T40-02).
- **A mistake the tests found while it was written:** the refusals were looked up in a plain object, so a code named like a built-in property (`toString`) found a function. They are in a `Map` now, and a test holds it.
- **Files beyond the task's list:** `_lib/panel-price.ts`, `components/common/auction/direction-words.ts` (the word for the standing price), `_hooks/useJoinAuction.ts`, `e2e/40-action-panel.spec.ts`, and in `e2e/40-support.ts`: `liveAuctionStillOpen`, `liveAuctionWith` with `FALLING_CLOCK` and `SEALED_OFFERS`, `placeLowestOffer`, `panelPrice` (shared changes 9 and 10).
- **Checked in the browser against the real backend** (Chrome, port 3040): `e2e/40-action-panel.spec.ts`, 7 tests:
  - a running auction that still takes entries: a visitor reads "Live", "Standing bid ₹10,000.00", "Sign in to join" and "You can still join until"; a participant joins it with the button while it runs, has the step to do, and after it "you can bid"; their offer of ₹10,100.00 becomes the standing bid on the page without a reload;
  - a first acceptance clock: "Price now", "Moves to", and after the clock's tick ₹9,900.00 with ₹9,800.00 next, without a reload;
  - a sealed auction that runs: "Sealed bids", no amount, the countdown to the close;
  - four refusals, each the backend's own answer to a click on a page that had not yet heard what happened meanwhile: joined meanwhile (the news, then the steps), revoked meanwhile (the sentence, then the panel with the reason and no button), cancelled meanwhile (the sentence, then "This auction has ended"), and after the entry closed (the sentence, then "Its entry closed at"). For the last the page's own reads of the auction are held back in the browser until the click, which no backend does; the join and its answer are real.
- **Looked at** dark at 1440 and light at 390: a live auction that takes entries as a visitor, as someone who may join and with the steps open; a clock; a sealed auction. Nothing is wider than the screen; the console holds only the browser's lines for the expected 401 and 404.
- **Tests:** web: `_lib/__tests__/panel-price.test.ts` (16), `join-problems.test.ts` (9), 4 more in `viewer-state.test.ts` (67), 9 more in `AuctionActionPanel.test.tsx` (36), 3 more in `useAuctionPage.test.tsx` (26). `packages/api`: 4 more in `auction-public/__tests__/participant.test.ts` (18), on four new recorded answers (a live auction that takes entries, a clock, a sealed round, the private auction's refusal).
- **Mutations:** 29 wrong lines planted one at a time: 26 caught at once. Three survived and are caught now: the price of an auction that is live no more (a test added), the clock's price read from two fields that are always the same (the code reads the one field now), and the late entry's own instant (the test's auction closed at the same instant as its entry).
- **Not checked in a browser:** `join-auction-not-public` (the backend shows a private auction to nobody who could press "Join": it is 404 to someone not invited, and someone invited is offered to accept; the sentence is tested on the backend's recorded answer); a clock at its floor (no next price); a last remaining clock (its round reads like the first acceptance one); a reverse auction's "Standing ask" (component test).
- **Test data left in the database `oxneer`:** per run of the spec seven auctions (two of them live for an hour, two for five minutes) and five participants `e2e_bidder*`; from the probe and the look about ten auctions more.
- `npm run typecheck`, `npm run lint` (0 errors; the same 40 warnings), `npx jest` in `apps/web` (2,757), `npm test -w @oxneer/api` (615), the three specs of the track (28) and `check-ui-rules` (the one hex colour of the earlier wizard) pass.

### T40-04 Facts, rules, items, files

- **Status:** blocked (BF-40-04) for "the rules are told in words from the policies"; everything else done (2026-12-26)
- **Sources:** K.6, K.4; participant.md, "Files of the auction"; brief K.
- **Files:** `app/(main)/auctions/_components/{AuctionFacts.tsx,PublicAuctionSections.tsx}`.
- **Done when:** the visibilities come from `protocol`; the rules are told in words from the policies; items, pictures and documents show; every time is in the viewer's zone with the auction's zone beside it when they differ.
- **Checked first, against the running backend** (a probe spec, deleted again):
  - `GET /auctions/{id}/blobs` answers a visitor and a participant the listing's files, the auction's own and the document of the terms step, each `{id, fileName, mediaType, type, classifier}` (the terms document also `partId`, its step). A picture uploaded as a document reads `type` `DOCUMENT` with `mediaType` `image/png`. `…/blobs/{blobId}/download` answers the content with `Content-Disposition: attachment`, without a sign-in for a public auction; an unknown file is 404.
  - **The rules in words are not readable:** `…/policies/evaluations` and `…/workflow/evaluations` answer a visitor 401 and a participant 403; the view's own `policies` carry a name and the kind's label, no sentence (BF-40-04).
  - `GET /listings/{id}` and `…/listings/{id}/blobs` answer a visitor 401 and a participant 403: of an item the page knows the name, the description and the quantity the unit carries, and its picture (`…/listings/{id}/thumbnail/content`, open to anyone).
  - The kind of a unit is chosen when the auction is created: an update that makes a bundle of a single item is refused (`unit-update-type-mismatch`). A bundle's items are not listed in a fixed order.
- **Done:**
  - **K.6:** what participants see of offers and of each other, and how offers are made, come from `protocol`, in the backend's sentences (built in T40-02; tested here).
  - **K.4:** currency and zone are `settings.currency` and `settings.timeZone` (T40-02). Every time of the panel now carries the auction's zone: the start, the end, "its entry closed at", "accept by" and "you can still join until" show the viewer's time and, where the clocks differ, the auction's beside it.
  - **Pictures and videos** (`_components/AuctionGallery.tsx`): one shown large, the others to choose from below it (buttons that say which is shown); a video plays with its own controls. Read at the auction's own address, so a private auction's are loaded with the session. An auction without any has no gallery.
  - **What is on offer** (`_components/AuctionItems.tsx`): the item of the unit, or every item of a bundle with "{unit}: N items, offered together. One winner takes them all."; each with the picture of its listing (a mark where it has none), its text and its quantity. The fact "What is on offer: Single Item (Atomic)" is gone from the facts.
  - **Documents** (`_components/AuctionDocuments.tsx`, on track 00's `FileList`, read-only): the auction's own, those of its listings ("About the item") and the document of the terms step ("Terms"), each to download. A picture kept as a document is among them, as the brief asks.
  - **Reading them** (`publicAuctionQueries.files`, `_hooks/useAuctionFiles.ts`, `_lib/auction-files.ts`): once the auction itself is shown, for each reader anew, not again under the screen (nothing changes an auction's files once it is published). A read that fails is said in the files' place with "Try again"; the auction stays on the page.
  - **The page's grid** has three cells now (title, panel, everything else), so a further section needs no new row.
- **Not done, and why:** the rules in words (BF-40-04). The page shows no list of rules rather than sentences of the UI's own making. When the finding is fixed: a section "Rules" between the steps and the facts, each policy with its `result`, the `description` behind it; the steps' own sentences belong to T40-07.
- **Files beyond the task's list:** the components and the hook above, `_lib/auction-files.ts`, `e2e/40-auction-content.spec.ts`, and in `e2e/40-support.ts`: `publishedAuctionWithFiles` with `SEEDED_FILES`, `publishedBundleAuction` (shared change 10 names what the seed has no recipe for; a bundle is one more).
- **Findings:** BF-40-04 (no call gives a participant a rule in words; blocks that part), BF-40-05 (a listing's file does not name its listing, and no file its size; does not block).
- **Checked in the browser against the real backend** (Chrome, port 3040): `e2e/40-auction-content.spec.ts`, 6 tests:
  - a visitor sees the two pictures (the listing's and the auction's; both really load), chooses the second, reads the item with its listing's picture, finds four documents (the listing's with "About the item", the terms with "Terms", the auction's own, the picture kept as a document), nothing to delete, and downloads one: the browser saves `catalogue.pdf`;
  - an auction without files: the files are asked for once (200), and there is no gallery, no documents section and no broken image;
  - a bundle: both items, and that one winner takes them all;
  - a viewer in New York reads both times of the panel as "GMT-5 (your time)" with "IST (auction time)" beside them;
  - with the files' call cut in the browser (which no backend does) the page says so in their place, the auction and its panel are shown, and "Try again" brings the gallery;
  - on a phone nothing is wider than the screen.
- **Looked at** dark at 1440 and light at 390: the whole page with pictures and documents, and a bundle. Changed after the look: the repeated fact removed, and the terms document's note shortened to "Terms" (it was cut off on a phone).
- **Tests:** web: `_lib/__tests__/auction-files.test.ts` (8), `_components/__tests__/AuctionGallery.test.tsx` (10), `AuctionContent.test.tsx` (the items 5, the documents 5, the facts 9), `_hooks/__tests__/useAuctionFiles.test.tsx` (7), 5 more in `AuctionActionPanel.test.tsx` (41: both clocks on each time).
- **Mutations:** 32 wrong lines planted one at a time: 31 caught at once; one survived (a later read that fails must not replace files already shown) because its test looked before the failed read had arrived, and is caught now.
- **Not checked in a browser:** a video (the gallery's video is in a component test; no test file of the repo is a video); a private auction's pictures loaded with the session (T40-05, after checkpoint 1); the times of "accept by" and of a closed entry in another zone (component tests).
- **Test data left in the database `oxneer`:** per run of the spec five auctions (three with files, one a bundle) and their listings; from the probe and the looks about eight more.
- `npm run typecheck`, `npm run lint` (0 errors; the same 40 warnings), `npx jest` in `apps/web` (2,806), `npm test -w @oxneer/api` (615), the four specs of the track (34) and `check-ui-rules` (the one hex colour of the earlier wizard) pass.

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

- **Status:** done (2026-12-26)
- **Sources:** K.3; participant.md, "After the close"; guide, "Statuses and who sees what".
- **Files:** `app/(main)/auctions/_components/AuctionActionPanel.tsx`, `_lib/viewer-state.ts`.
- **Done when:** CLOSED shows "the result is being confirmed"; CANCELLED its reason; FAILED its cause; UNFULFILLED and SETTLED their plain text; the page polls every 2 to 3 seconds after the close until the status leaves LIVE and stops on a final status.
- **Checked first, against the running backend** (the answers T40-02's probe kept): of a FAILED auction a participant reads `details.cause`; of AWARDED and SETTLED the winner reads `result.won: true`, everyone else who took part `won: false`; of UNFULFILLED the one who lost the award reads `details.stepId` and `won: false`, everyone else no detail; of CLOSED nobody reads a detail or a result; of CANCELLED whoever had joined reads `details.reason`.
- **Done:**
  - **The words** (`_lib/ended-words.ts`, `endedInWords`): one function gives the panel a title, a sentence and a tone for every status that takes no more offers, and says no more than the backend tells this person:
    - CLOSED: "The auction has closed. The result is being confirmed."
    - CANCELLED: "This auction was cancelled", and the auctioneer's reason as written.
    - FAILED: "This auction ended without a winner", and the cause: "No bid was made." (or "ask"), "The reserve price was not met.", "There was no second bid to take the price from.", "The auctioneer did not confirm the award.", "The award was not confirmed in time." The reason of a rejected award is never shown, and a cause this version does not know says nothing.
    - AWARDED, to the winner: "You won this auction. The award is yours. Complete the steps after the auction to settle it." SETTLED: "… Every step after the auction is done: it is settled." To everyone else who took part: "This auction has ended. You did not win it."
    - UNFULFILLED, to the one who missed the step: "The award is no longer yours. You missed the deadline of “<step>”, and the auction has ended."; to everyone else: "This auction has ended. The winner missed a deadline after the auction, so nobody was awarded."
  - **Named places for track 60:** the panel's ended state is `data-slot="auction-ended-slot"` with `data-status`, its live state `data-slot="auction-live-slot"`: the result (O) and the offer panel (N) take them.
  - **Polling** (`_hooks/useAuctionPage.ts`): the auction was read every 3 seconds while LIVE, also past its close, and not at all on a final status since T40-02 (`auctionViewInterval`). New: the person's record stops being read with it (it was read every 30 seconds for ever), and is read once more at every change of the auction's status, so an award's steps and an ending are on the page at once.
- **`_lib/viewer-state.ts` is unchanged:** its three states (result awaited, ended as winner, ended) were enough; what differs between the endings is words, not what the person can do.
- **Not built, on purpose:** the prices and the ranking of the result (`result.winningPrice`, `rank`, `ranking`) are the result screen's, track 60 (O). `POLL.afterClose` (2.5 s) of track 00's table is not used: the page cannot tell "past the close" from "live" better than the status does, and 3 seconds is within what the task asks.
- **Files beyond the task's list:** `_lib/ended-words.ts`, `_hooks/useAuctionPage.ts`, `e2e/40-ended.spec.ts`; the journey "the page follows the auction from its start to its end" moved there from `40-auction-page.spec.ts`.
- **Checked in the browser against the real backend** (Chrome, port 3040):
  - `e2e/40-ended.spec.ts`, 2 tests: a participant watches an auction start and fail without a reload, reads "This auction ended without a winner. No bid was made.", the record is read again at the start, and in the 33 seconds after the end neither the auction nor the record is asked for again; the five ended statuses on a phone, nothing wider than the screen.
  - `e2e/40-auction-page.spec.ts` (13): the words of each status for the participant who was outbid and for the winner (won, settled, the missed step by its name, no bid made, did not win, nobody awarded), and the reason of a cancellation for someone who had joined.
- **Looked at** dark at 1440 and light at 390: CLOSED, AWARDED, SETTLED, FAILED and UNFULFILLED as the winner, AWARDED and UNFULFILLED as the one outbid, CANCELLED with a reason of three lines. No console errors; nothing wider than the screen.
- **Tests:** `_lib/__tests__/ended-words.test.ts` (23), `AuctionActionPanel.test.tsx` (52: the slots, every ending, the mark), `useAuctionPage.test.tsx` (36: the record once at the start, again when the status moves, nobody's where there is none, no read after each of the four final statuses, both still read while CLOSED and AWARDED, every 3 seconds past the close).
- **Mutations:** 30 wrong lines planted one at a time: 28 caught at once; two survived (which mark stands beside the words) and are caught by a test added for them.
- **Not checked in a browser:** FAILED for a reserve not met, a rejected and a lapsed award, and a second price without a second offer (the seed's failed auction is one without offers; each sentence is in the unit tests); an auction where the auctioneer buys.
- **Test data left in the database `oxneer`:** per run of `40-ended.spec.ts` one auction that failed; from the looks one cancelled auction and a participant "Kiran".
- `npm run typecheck`, `npm run lint` (0 errors; the same 40 warnings), `npx jest` in `apps/web` (2,850), the five specs of the track (35) and `check-ui-rules` (the one hex colour of the earlier wizard) pass.

### T40-13 Journeys

- **Status:** todo
- **Sources:** T40-01 to T40-12.
- **Files:** `apps/web/e2e/40-join.spec.ts`, `40-invitation.spec.ts`.
- **Done when:** two specs pass against the real backend: a participant finds a public auction, joins and completes its steps; an invited person follows the link from the mail sink and accepts.
