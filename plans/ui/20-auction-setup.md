# Track 20: auction setup

ui-status part 1: A (auction list), B (wizard frame), B1 to B6. Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/(admin)/admin/auctions/**` except `[id]/view/**`, `packages/api/src/auction-setup/**`, `apps/web/e2e/20-*`.

**From track 00, already there:** the list's read side on queries with polling, the ten statuses and their badge (A.1, A.4, A.5, A.7), `useVersionedEdit`, `ConflictDialog`, the file components, the attribute renderer, `seed.auction(status)`.

**Verdict:** fix the list, B1 and B3 in place. Rebuild the wizard's frame and state (controller, persistence and mapping, about 1,500 lines, model the old API), and B2, B4, B5, B6. Keep the shell's look.

**One version per auction:** the backend keeps one ETag for the whole auction, raised by every setup save. The wizard holds one version for the auction, advanced by each of its own saves.

## Resume here

- **Next task:** T20-08c.
- **State:** T20-01 is done. The list's row actions are on the action table (`_lib/auction-actions.ts`), and the publish dialog exists (`_components/wizard/review/PublishDialog.tsx`, `_hooks/usePublishAuction.ts`): T20-22 puts it into the review. T20-02 is done: the list filters by listing and sorts by title, and a row says who runs the auction, since when it has its status, what waits on it and, live, where it stands. T20-03 is done: "Needs attention" stands above the list while something waits. T20-04 is done: the wizard's frame holds the auction, its version and its setup summary (`_hooks/useAuctionSetup.ts`, `_context/AuctionSetupContext.tsx`). A screen saves with `useAuctionSetup().save((ifMatch) => …)` and leaves a refusal alone when `isAnsweredBySetup(error)`; its form is keyed by `setup.fill` and filled from `setup.filledFrom`. The five screens still keep what is typed in the old wizard's state (`useAuctionWizardController`), and only the Basics update saves; each screen's task takes its screen off it.

## Questions for the user

1. **Publishing from a row (T20-01).** This file says publish works from a row, "asking for the entry close when the setup summary requires it". The brief (A, "Actions") says: "Publish for a draft opens Review and publish (B6), never publishes from the row, since the review may have a question to ask". I followed this file: the row's "Publish auction…" opens a dialog that reads the setup summary, shows what is missing with the way to its screen, asks the question where the summary requires it, and publishes. For a draft (no schedule yet) the item is shown disabled with the reason. Should the row open the review screen instead? It is one handler in `page.tsx`; the dialog stays for the review (T20-22) either way.
2. **The step buttons of "Needs attention" (T20-03).** The brief gives an entry the buttons "Complete the step, Confirm, Reject, Declare default". Their calls (`…/participants/{participantId}/workflow…`) and dialogs belong to track 30 (the view's People tab, T30-10). The block shows one button for them, "Decide on “<step>”", which opens that tab. Should the block carry the four buttons itself once track 30 has the dialogs to share, or is the way to the tab enough?

## Shared changes needed

1. **Made, one line (T20-01):** `packages/api/src/index.ts` (track 00's) exports the track's folder, `export * from './auction-setup';`, as T10-02 did for `./account`. Without it no screen can import the track's calls.
2. **`apps/web/src/app/globals.css` (the app's, not this track's):** the rule `a { color: inherit; text-decoration: none; }` stands outside any layer, so it beats every Tailwind utility on a link. Seen in the browser (T20-01): "Forgot password?" and "Sign up" on `/sign-in` carry `text-primary` and are drawn in the text colour (`rgb(239, 236, 231)`), and a primary `Button asChild` around a `Link` gets the page's light text on gold. Change needed: delete the rule (Tailwind's base layer already has `a { color: inherit; text-decoration: inherit }`) or move it into `@layer base`. Meanwhile `PublishDialog.tsx` marks its link colours important (`text-primary!`, `underline!`, `text-primary-foreground!`); those marks go when the rule goes. Every other link in the app that is styled with a colour utility is affected and not worked around.
3. **`packages/api/src/listings/**` (track 50's, not there yet):** the auction screens read listings through `packages/api/src/auction-setup/listings.ts` (`searchAuctionListings`, `getAuctionListing`), written here because the list's filter (T20-02) and the unit (T20-08) need them now. When track 50 writes the listings' own calls, these two should become theirs, or be deleted in favour of theirs.
4. **`apps/web/src/components/common/admin/AuctionStatusBadge.tsx` (track 00's):** the badge takes a whole `AuctionStatus` and reads its `type` only. An entry of `needs-attention` has the status as the plain option, without `changedAt`, so `NeedsAttention.tsx` casts `{ type }` to `AuctionStatus`. Change needed: let the badge take `Pick<AuctionStatus, 'type'>`; the cast goes then.
5. **`packages/api/src/problem.ts`, `PROBLEM_CODES` (track 00's):** the codes the publish dialog acts on are not in the list, so `problem.is(…)` does not take them: `auction-setup-incomplete`, `auction-publish-needs-entry-close`, `entry-close-not-for-mechanism`, `entry-close-not-with-step-deadline`, `entry-close-lead-exceeds-schedule`, `auction-publish-not-allowed`, `auction-not-found`. Until they are added, `_lib/publish.ts` compares `problem.code` with texts of its own.
6. **`apps/web/src/app/layout.tsx` (track 00's), `<Toaster position="bottom-right" />`:** a toast appears over the right end of the wizard's sticky footer, where "Save & continue" is, and while the pointer rests there it does not go away (seen in T20-06: after a refused save the button could not be clicked until the pointer left). The Basics screen no longer toasts a refusal it shows on a field; the other screens' "… still needs attention" toasts still land there. Wanted: the toasts above the footer or at the top, for the whole app.
7. **`apps/web/src/app/(main)/profile/__tests__/Profile.test.tsx` (track 10's):** "a copy read earlier is not what the form starts from" failed once in a run of the whole web suite (the first name read "Old"), and passed twice alone. Either the test or the form depends on timing: track 10's to look at.

## Tasks

Sources name ui-status items (`B2.3`; "part 1 S2" is a shared item), the journey `../oxneer/docs/ui-integration/setup.md` and the brief `../oxneer/docs/UI-DESIGN-BRIEF.md`. Paths are below `apps/web/src/app/(admin)/admin/auctions/`. Every "done when" is checked in the browser against the running backend, in dark and light, at desktop and phone width.

### T20-01 List: actions by status and permission

- **Status:** done
- **Sources:** A.2, A.3, A.6, A.8, part 1 S4; auctioneer.md, "Status → actions → endpoints"; brief A.
- **Files:** `_lib/auction-actions.ts` with tests, `_hooks/useAuctionActions.ts`, `_components/list/**`, `packages/api/src/auction-setup/status.ts`.
- **Done when:** publish (`POST`, asking for the entry close when the setup summary requires it), cancel (`POST` with a reason, for PUBLISHED and LIVE) and delete (DRAFT and SCHEDULED) work from a row, each shown only with its permission. A likely bug of today is gone: "Schedule" opens the schedule screen.
- **Record (2026-12-25):**
  - **The backend, asked first** (answers kept in `packages/api/src/auction-setup/__tests__/answers/`, 19 files): publish is `POST`, 200 with the next `ETag`; without the answer where the summary asks for it 409 `auction-publish-needs-entry-close` (`{}` too); `BEFORE_CLOSE` without a time 400 at `entryClose.leadOnlyBeforeClose`, a time of zero 400 at `entryClose.lead`, a time not shorter than the auction 409 `entry-close-lead-exceeds-schedule`; an answer where none is asked 409 `entry-close-not-with-step-deadline`; a draft 409 `auction-setup-incomplete` with every missing thing in the sentence; a published or cancelled one 409 `auction-publish-not-allowed`. Cancel is `POST` with `reason` (400 under 5 characters), 200 for PUBLISHED and LIVE, 409 `auction-cancel-not-allowed` for SCHEDULED, 409 `auction-already-cancelled` the second time. Delete is 200 for a draft, 404 the second time, 409 `auction-setup-frozen` once published or cancelled. A participant gets 403 for each. The entry-close list answers three names with a sentence each.
  - **The action table:** `_lib/auction-actions.ts` (`auctionActions`, `stateOf`, `isOffered`; 25 tests) answers what the viewer may do to an auction in its status, in the menu's order: view always; "Edit setup" for a draft and a scheduled auction with any permission that changes the setup; "Set schedule" for a draft with `…status.schedule`; "Publish auction…" with `…status.publish`, disabled for a draft with the reason; "Cancel auction…" for PUBLISHED and LIVE with `…status.cancel`; "Delete auction…" for a draft and a scheduled auction with `auctions.basic.delete`. The status-only `permittedActions` is gone. The menu draws the table with `ActionMenuItem`, the row's pencil asks it too (`AuctionRowActions.tsx`).
  - **Publishing:** `_components/wizard/review/PublishDialog.tsx` with `EntryCloseQuestion.tsx`, `_hooks/usePublishAuction.ts` and the pure rules in `_lib/publish.ts` (22 tests). The dialog reads the setup summary when it opens (never from an earlier read). Not publishable: what is missing, screen by screen, each with the link to its screen, and "Open setup". Publishable: the question only where `entryCloseRequired`, with the platform's three sentences from `GET /auctions/model/entry-close-types`, nothing preselected, "Publish" disabled until answered; the line that the setup is frozen and the listings can never be changed again. Refusals by `code`: the time's at its field, a setup that changed meanwhile in the dialog with the summary read again, an auction that is no longer one to publish as a message with the dialog closed, a change at the same moment left to the app.
  - **Cancel and delete:** `_hooks/useAuctionActions.ts` rebuilt on mutations of `@oxneer/api` (`cancelAuction`, `deleteAuction`): the row is busy meanwhile, a refusal is said in the backend's sentence, and the auctions are read again after a success and after a refusal (6 tests). The two dialogs are unchanged (track 30's view uses them too).
  - **The bug:** `[id]/edit/page.tsx` translated `?step=` through a table of an older six-step wizard, so `?step=3` opened step 2 and no step from 1 to 6 could be linked to. `requestedStep` and `setupPath` are now in `_lib/wizard/steps.ts` and take the wizard's own seven numbers (`?step=7` of track 30's links opens the invitations as before). "Set schedule" opens "Schedule and closing".
  - **New for later tasks:** `packages/api/src/auction-setup/{status,model}.ts` (the model lists start with the entry-close types; T20-05 adds the rest), `_hooks/auctionSetupQueries.ts` (the summary; T20-04 adds to it), `_hooks/modelQueries.ts`, `testing/auction-testing.tsx` for component tests, `e2e/20-support.ts`.
  - **Checked:** `npm run typecheck`; `npm run lint` (48 and 1 warnings, no error); `check-ui-rules` on the feature, 0; web jest 1,474 passed (87 new); API unit 389 passed (21 new); `npm run api:check`. In the browser on the real backend, `e2e/20-list-actions.spec.ts`, 8 tests: a scheduled auction published from its row with "so long before the close" (a time longer than the auction refused at the field, then 30 minutes saved as `PT30M`); one whose step is due before the start published without the question; one with no offer rules not published, the dialog leading to "Offer rules"; a draft whose publish is disabled with the reason, whose "Set schedule" opens the schedule, and which is deleted; a PUBLISHED and a LIVE auction cancelled with a reason; a role that may only read (only "View details", no pencil); a role with read and cancel. The whole e2e suite, 109 passed. Looked at in dark and light at 1440 and 390: the menu, the question, the refused time, the missing state; no sideways scroll, no console error but the 409 of the refused time.
  - **Not seen in a browser:** `entry-close-not-for-mechanism` (a last-remaining clock cannot be set up through the seed yet; T20-12 makes one); a change at the same moment (component test only); the entry-close list failing to load (component test only).
  - **Finding:** BF-20-01.

### T20-02 List: filters, sort and the rest

- **Status:** done
- **Sources:** A.9 and the section's "Not built yet"; auctioneer.md, "The auction list"; brief A.
- **Files:** `_lib/auctions-filters.ts`, `_components/list/**`.
- **Done when:** the `listings` filter and the sort by title work; a row shows its auctioneers, since when it has its status, and a mark when something waits for a decision.
- **Record (2026-12-25):**
  - **The backend, asked first:** `sort=title`, `title,asc` and `title,desc` sort; any other property is 400 `invalid-sort-property` ("allowed values are title"). `listings=<id>` answers the auctions whose unit holds the listing, an id nobody has answers none, a text that is no id is 400 `constraint-violation-exception` for the whole list. An auctioneer may read `GET /listings` (by phrase, by name) and `GET /listings/{id}`; an unknown one is 404 `listing-not-found`.
  - **Listings filter:** `_components/list/ListingsFilter.tsx`, a "Listings" button beside the categories and a group in the phone's filter sheet. There are over a thousand listings, so they are searched on the backend as the auctioneer types (after the typing stops, the first 20 by name, "First 20 of 1,296: search to narrow"); the chosen ones stay on top. The link holds the ids (`listings=…`, the API's key); a text in the link that is no id is dropped, since it would refuse the whole list. The chips name the listings: `_hooks/useListingNames.ts` reads each by id, and a listing ticked in the search is named from the search's answer at once. New in the track's API folder: `packages/api/src/auction-setup/listings.ts` (`searchAuctionListings`, `getAuctionListing`; 3 contract tests on 2 recorded answers). T20-08 uses them for the unit.
  - **Sort:** `_lib/auctions-list.ts` (the users list's pattern): the header of "Auction" sorts A to Z, Z to A, and back to the backend's own order; a phone, which shows no headers, has a sort menu beside its filters. Kept by the list hook, like the page size.
  - **The row:** the auctioneers under the title (the first by name, the others counted, all in the tooltip and for a screen reader); under the status badge "since 7:13 AM IST" for a change of today and "since 14 Nov 2026" for an earlier one, the whole time in the tooltip; a warning pill when something waits: the platform's own reason for an auction `GET /auctions/needs-attention` lists ("Settlement overdue", "Waits for your decision"), and "Waits for your decision" for every CLOSED auction. A live row also says when it really started if the start ran late ("started 9:03 AM IST, 3 minutes late"), how often its close moved ("1 extension") and what its round stands at ("Standing ₹10,200.00", "Clock ₹9,800.00"). The pure rules are in `_lib/auction-display.ts`.
  - **A column of their own for the auctioneers was tried and taken back:** it pushed the row's actions off the screen at 1280, which `e2e/00-auctions-list.spec.ts` checks.
  - **Checked:** `npm run typecheck`; `npm run lint` (48 and 1 warnings, no error); `check-ui-rules` on the feature, 0; the feature's jest 177 passed (36 new), the whole web suite before the last two additions 1,498; API unit 392 passed. On the real backend, `e2e/20-list-filters.spec.ts`, 4 tests: the list narrowed to the auction of a listing found by its name, the link kept over a reload, the chip named and removed; the header sorting two auctions A to Z, Z to A and back, with the `sort` the backend was asked; a closed row with its auctioneer, its "since" and its mark, a published one without the mark, a live one with its standing price; on a phone the sort menu and the listings in the sheet. `00-auctions-list` and the track's specs together, 18 passed. Looked at in dark and light at 1440, 1280, 1024 and 390: no sideways scroll of the page, console clean.
  - **Not seen in a browser:** a start that ran late and an extension (no seeded auction has either; component tests only), a clock price (T20-12 makes a clock auction), and a mark that comes from the platform's list (it is empty on this database; T20-03 makes an overdue auction).

### T20-03 "Needs attention" above the list

- **Status:** done
- **Sources:** UI-CHANGES 2026-12-24 (`GET /auctions/needs-attention`, `POST /auctions/{id}/run-overdue`); auctioneer.md, "Auctions that need attention"; brief A (it sits above the table).
- **Files:** `_components/list/NeedsAttention.tsx`, `_hooks/auctionQueries.ts`, `packages/api/src/auction-setup/attention.ts`.
- **Done when:** the block shows each waiting auction with its actions and is absent when nothing waits; "run now" works for an overdue auction (made by stopping the backend over a start time), shown only with its permission.
- **Record (2026-12-25):**
  - **How an overdue auction is made, which is not how this task says:** the backend was stopped over the start of three published auctions (62 seconds down). Back up, the scheduler started all three by itself and `needs-attention` stayed empty, as UI-CHANGES says ("After a downtime the scheduler still catches up by itself"). What does it: the administrator pauses the trigger that would start the auction, `POST /api/v1/scheduler/triggers/auction-start/{auctionId}/pause`; two minutes after the start time the auction is listed. `e2e/20-support.ts` has it as `auctionsWithOverdueStart`.
  - **The backend, asked first:** an entry of such an auction is `reason: START_OVERDUE`, `actions: [RUN_NOW, CANCEL]`, `message` "The auction was to start at 25 Dec, 2026 7:38AM IST but has not started." (BF-20-02: it does not say what running does). `POST /auctions/{id}/run-overdue` answers 200 `{"successes": […], "outcome": "Started"}` without an `ETag`, and the auction is LIVE; again, 409 `auction-not-overdue` "Nothing of this auction is overdue: it is Live. Reload the list"; with only `auctions.basic.read`, 403. Both answers are recorded (`run-overdue-200.json`, `run-overdue-409-not-overdue.json`; 2 contract tests).
  - **The block:** `_components/list/NeedsAttention.tsx`, above the tabs, absent while nothing waits. An entry: the title as the way to the auction, the reference, the status badge, the reason as a warning pill, "since 25 Dec 2026, 7:38 AM IST", the platform's sentence, and the buttons `_lib/attention.ts` allows (9 tests): "Run it now" with `…status.award`, "Cancel auction…" with `…status.cancel`, each only where the entry names the action. Running asks first with the platform's sentence (`ConfirmDialog`), then says the status the auction has now ("… is now Live"), read from the auction and not from `outcome`. Cancelling opens the list's cancel dialog. Afterwards everything about auctions is read again, also after a refusal, so a settled entry leaves the block. A read of the list that failed is said in a line with "Try again": it is not taken for "nothing waits".
  - **The step actions** (`COMPLETE_STEP`, `CONFIRM_STEP`, `REJECT_STEP`, `DECLARE_DEFAULT`) are one button, "Decide on “Winning amount”", that opens the People tab of the auction's view. Their calls and dialogs are track 30's (T30-10); question 2.
  - **Checked:** `npm run typecheck`; `npm run lint` (48 and 1 warnings, no error); `check-ui-rules` on the feature, 0; web jest 1,526 passed (28 new); API unit 394 passed. On the real backend, `e2e/20-needs-attention.spec.ts` (2.7 minutes: the two minutes are the platform's): two auctions with an overdue start listed; a reader sees the entry, its reason, sentence and time and no button; the auctioneer runs one after the question (the toast says "is now Live", the status is LIVE, the entry and the "Upcoming" row are gone) and cancels the other. `00-auctions-list` and the list's specs, 18 passed. Looked at in dark and light at 1440 and 390, with the dialog: no sideways scroll, console clean.
  - **Not seen in a browser:** entries about a step (no seeded auction has a missed step that the platform lists; component tests on the entry auctioneer.md shows), and the block's failed read (component test).
  - **Findings:** BF-20-02.

### T20-04 Wizard frame on server state

- **Status:** done
- **Sources:** B.1 to B.5, part 1 S2 and S3; setup.md, "The screens", "Delete, and what is frozen after publishing"; brief B.
- **Files:** `_components/wizard/shell/**`, `_context/**`, `_hooks/{useAuctionSetup.ts,auctionSetupQueries.ts}` (new), `_hooks/{useAuctionWizardController.ts,useWizardPersistence.ts}` and `_lib/wizard/{editWizardMapping.ts,payload.ts,stepDraft.ts}` (deleted as each screen moves off them; the last goes in T20-21).
- **Done when:** a draft made by the seed opens with every saved value on every screen. Two browsers on one draft: the second save opens the conflict dialog. A published auction opens read-only with the reason. Each screen's "complete" mark comes from the setup summary.
- **Record (2026-12-25):**
  - **The backend, asked first** (3 answers recorded, `auction-patch-*.json`; 3 contract tests): `PATCH /auctions/{id}` with `If-Match` answers 200 and the next `ETag`; with the version of before, 409 `resource-changed` "This was changed after you opened it. Reload it and make your change again" and nothing is saved; without the header 400 `bad-request`; on a published auction 409 `auction-setup-frozen`. A published and a cancelled auction read `updateAllowed: false`. Sending a value the auction already has is a 200 that raises the version.
  - **The setup, held once:** `_hooks/useAuctionSetup.ts` reads the auction with its version and the setup summary, and holds the one version every screen sends. It advances only by the wizard's own save or by a reload the person asked for, never by a read in the background (the rule of `useVersionedEdit`, which is one form's and so not used here). Saves wait for one another. A save refused as changed elsewhere opens track 00's `ConflictDialog`: "Reload and keep my changes" takes the newer version and leaves what is typed, "Discard my changes" fills the screens from what was read. A change by someone else that a background read shows is said above the screen, with "Reload". After every save and every refusal the auction, the summary and the list are read again. 15 tests.
  - **The frame** (`_components/wizard/shell/**`, the look kept): the header shows the auction's status as the backend holds it. The navigator's marks are the summary's (`_lib/wizard/setupMarks.ts`, 13 tests): "Not set" for a screen nothing is saved on, "Complete", "2 missing", each with its warnings ("Complete · 1 warning"); the review says "Ready to publish" or how much is missing. Under each screen, `SetupFindings.tsx` lists that screen's "Missing" and "Warnings" in the platform's sentences (7 tests); the UI's own list of issues is gone from there. "Before you publish" counts from the summary. An auction that can no longer be changed opens with every screen read-only and the note "Published: setup is frozen. To change it, cancel the auction and set up a new one." (for one that is over: "To change something, set up a new auction.").
  - **The old screens, until their tasks:** `_components/wizard/EditAuctionWizard.tsx` fills the old wizard's state from the auction the setup read; `useAuctionEditSnapshot.ts` and `useSetupSummary.ts` are deleted. `editWizardMapping.ts` reads the currency, time zone and rounding from `settings` (B.1) and the mechanism and both visibilities from `protocol` (B.2), and the status as the object it is. The Basics update is the one save on the current API: `packages/api/src/auction-setup/basics.ts` (`updateAuction`), sent through the setup with only what the person changed (`_lib/wizard/basics.ts`, 6 tests), so a colleague's change of another field is not sent back. Creating, the offer rules, the schedule, participation, award and the review's publish still go through the old client and are refused as before this task.
  - **Checked:** `npm run typecheck`; `npm run lint` (48 and 1 warnings, no error); `check-ui-rules` on the feature, 0; web jest 1,567 passed (41 new); API unit 397 passed. On the real backend, `e2e/20-setup-frame.spec.ts`, 4 tests: a draft's marks and findings equal to its setup summary; a scheduled auction with its saved texts, settings, price and protocol, "Ready to publish"; two people on one draft (the second save refused and nothing saved, kept and saved after the reload with the colleague's description standing, a second save without a conflict, a discard showing the saved title); a published auction read-only with the note on every screen. All of track 00's specs and the list's, 43 and 22 passed. Looked at every screen of a seeded draft, scheduled and published auction, in dark and light at 1440 and 390: no sideways scroll, console clean.
  - **Left to its screen's task:** the two modes of a screen ("not set yet" as one form, "already set" as items). The Award screen shows the old form's defaults for what it does not read (the winning price row, "If nothing sells", "Confirming the result"): T20-19. The opening price's input has no label: T20-08. Whether `PATCH` refuses a body that changes nothing (`empty-update-request`): T20-06 asks.
  - **Not as the brief has it:** the navigator stays the rail at the side (this file's verdict: "keep the shell's look"), not a row across the top.

### T20-05 Lists for dropdowns as queries

- **Status:** done
- **Sources:** setup.md, "Lists for dropdowns"; guide, "Model lists (dropdowns)".
- **Files:** `_hooks/modelQueries.ts`, `packages/api/src/auction-setup/model.ts`.
- **Done when:** every dropdown of the wizard reads its options and labels from the backend's model lists, cached for the session; no option list is written in the UI.
- **Record (2026-12-25):**
  - **The backend, asked first** (as a participant, since any signed-in user may read them; 13 answers recorded, `model-*-200.json`; 15 contract tests): every list of setup.md answers as the document says. `monetary-rounding-modes` answers the same four modes for INR, USD and no currency, and 500 for a currency that is not supported (BF-20-04). No list exists for the mechanism (`mechanism-types` is a 404), as the document says.
  - **The calls and queries:** `packages/api/src/auction-setup/model.ts`: `listChoices(api, list)` for the ten lists of name and label (`ChoiceList`: directions, accessibilities, auctionTypes, unitTypes, offerVisibilities, participantVisibilities, clockFormats, clockThresholdActions, missedDeadlineActions, policyTypes), `listCurrencies`, `listTimeZones`, `listRoundingModes(api, currency)`, beside T20-01's `listEntryCloseTypes`. `_hooks/modelQueries.ts` holds one query for each, never stale and never dropped while the app is open. A screen reads a list with `useChoices(list)` (choices, `labelOf(name)`, pending, failed, read again) or, for the three lists of objects, `useAuctionLookups(currency)`.
  - **The Basics screen** (the old screen, until T20-06 rebuilds its form): auction type, direction, who can join and unit type are `_components/wizard/ui/ModelChoiceGroup.tsx`, cards of what the list answers in its order and words (6 tests); currency, time zone (with its offset) and rounding modes come from their lists (`_lib/wizard/lookups.ts`, 9 tests). The four lists of choices and the three fallback lists written in `Step1BasicsUnit.tsx` are gone, with the "Coming later" cards of types the backend does not list (the file went from 773 lines to about 590). While a list is read the cards are placeholders and a select shows the saved value by its name; a list that could not be read says so with "Try again" (`ListNotRead.tsx`).
  - **Not on a model list yet, each with the task that puts it there:** the two visibilities of the offer rules. The old form holds them under names of its own (`NOTHING`, `REAL`) and offers three of the backend's four; T20-10 saves them inside `protocol`, offers `PRICE` and reads `offerVisibilities` and `participantVisibilities`. The clock's format and threshold action (T20-12) and `missedDeadlineAction` (T20-19) are on no screen today; their lists are ready. The lists setup.md says to write in the UI (step types, payment heads and bases, refundability, `onLapse`, the soft close reference, the end mode) stay written, each in its screen's task.
  - **Findings:** BF-20-03 (the labels of three lists are not the brief's words: the screen shows "Forward/Ascending Price - Sell side", "Single Item (Atomic)"), BF-20-04 (the 500).
  - **Checked:** `npm run typecheck`; `npm run lint` (48 and 1 warnings, no error); `check-ui-rules` on the feature, 0; web jest 1,582 passed (15 new); API unit 412 passed (15 new); `npm run api:check`. On the real backend, `e2e/20-model-lists.spec.ts`: the Basics screen's four groups, both selects and the rounding modes are equal to what the lists answer, each list is asked for once, and another screen and the way back ask for none again; with the list's, the frame's and track 00's auction specs, 23 passed. Looked at the screen in dark and light at 1440 and 390: no sideways scroll, console clean.
  - **Not seen in a browser:** a list that fails to read (the component test covers the notice and "Try again").

### T20-06 B1: basics and settings

- **Status:** done
- **Sources:** B1.1, B1.2, B1.6; setup.md, "Screen 1: Basics and unit"; brief B1.
- **Files:** `_components/wizard/steps/Step1BasicsUnit.tsx` (773 lines, split), `_components/wizard/basics/**`, `_lib/wizard/basics.ts`, `packages/api/src/auction-setup/basics.ts`.
- **Done when:** an auction is created with `settings` (currency, time zone, rounding), tags and the start email lead, and a later change of each is saved and read back. A duplicate title shows on the title field (BF-00-17 for the description).
- **Record (2026-12-25):**
  - **The backend, asked first** (6 answers recorded, `auction-create-*.json`, `auction-patch-400-empty.json`, `auction-patch-409-title.json`; 7 contract tests): `POST /auctions` answers 201 with the id and `ETag "1"`. A title another auction has answers 409 `conflict` "An auction with this title already exists" (whatever its case), a reference "An auction with this reference already exists", a description "The request conflicts with existing data" (BF-00-17), on create and on `PATCH` alike; the stock of the listing is checked before the title. Tags are replaced whole and removed with `[]`; `startEmailLead` takes `PT0S`, `PT5M` and more, and `null` turns it off; currency, zone and rounding are each changed and read back. A `PATCH` that changes nothing is 400 `empty-update-request`, and a saved description or reference cannot be removed (BF-20-05). Messages of three violations are the validator's own (BF-20-07).
  - **Create:** `packages/api/src/auction-setup/basics.ts`, `createAuction`. The old screen's first save builds the body in `_lib/wizard/basics.ts` (`auctionCreationOf`: `settings` with currency, zone, rounding, the start email's lead and the auctioneers; tags; the unit and reserve price as before) and, once the auction exists, opens `/admin/auctions/{id}/edit` on the next screen, where T20-04's frame holds its version. Until T20-07 the person who creates the auction is sent as its one auctioneer; someone who cannot be named (the superadmin) gets the backend's refusal as a message. The sub-categories are still those of the picked listings.
  - **Change:** the update sends what differs from what was last saved (not from what the form was filled with), tags whole, the start email as its lead or `null`.
  - **The screen, fixed in place:** `Step1BasicsUnit.tsx` (773 lines before T20-05) is 31 lines over `_components/wizard/basics/AuctionRows.tsx`, `RegionalSettingsRow.tsx`, `UnitSection.tsx` (T20-08's), `TagsField.tsx` (chips; a tag is checked against the backend's rule as it is added; not track 00's `TagInput`, which has no label, no check and no error) and `StartEmailField.tsx` (Off, At the start, Before the start with minutes, and who gets the email). A new auction starts with the recommended rounding (`HALF_UP`, it was `UP`).
  - **Refusals:** `basicsRefusalOnFields` puts a `conflict` on the title or the reference by its sentence and each violation on its field; the screen brings the first such field into view with the cursor in it (`useRevealFirstError`), and what has no field (a taken description, too little stock) is a toast. The screen's own checks gained the title's characters, the description's and reference's lengths, the tags and the five minutes.
  - **Findings:** BF-20-05, BF-20-06 (the OpenAPI document does not allow the `null` that turns the email off), BF-20-07. Shared changes 6 (toasts over the footer) and 7 (a test of track 10 that failed once).
  - **Checked:** `npm run typecheck`; `npm run lint` (48 and 1 warnings, no error); `check-ui-rules`, 0; web jest 1,636, of which one of track 10's failed once and passed alone (shared change 7), 54 new here; API unit 419 passed. On the real backend, `e2e/20-basics.spec.ts`, 3 tests: an auction created through the screen with tags and a start email ten minutes ahead, read from the API with its settings and its creator as auctioneer, then currency, zone, rounding, tags and the email changed, read back by the API and by the screen, then the tags and the email removed; another auction's title said on the title field with the cursor in it and nothing saved, then a title of its own taken; an emptied description refused by the screen. With the track's other specs and the seed's, 32 passed. Looked at in dark and light at 1440 and 390, with errors on both new fields: no sideways scroll, console clean.
  - **Not done here:** the auctioneers (T20-07), the unit, sub-categories and reserve price (T20-08: a unit is still sent with its `id`, which the backend ignores; the reserve's later change still goes to the old policy paths), the files (T20-09). The reverse of a refusal on create for a description is BF-00-17's.

### T20-07 B1: auctioneers picker

- **Status:** done
- **Sources:** B1.5; auctioneer.md, "The auctioneers and their emails"; brief B1.
- **Files:** `_components/wizard/basics/AuctioneersPicker.tsx`.
- **Done when:** the picker lists `GET /auctions/auctioneer-candidates`, sends usernames in `settings.auctioneers`, and shows the saved people with name and picture, a deleted user marked as such.
- **Record (2026-12-25):**
  - **The backend, asked first** (6 answers recorded, `auctioneer-candidates-*.json`, `auction-auctioneers-200.json`, `auctioneers-patch-*.json`; 7 contract tests in `__tests__/auctioneers.test.ts`): the candidates are `UserSummary` entries (with `deleted`, which the guide's example leaves out); the creator is among them, the superadmin and a participant never, a colleague created by an administrator and never signed in is. Every phrase must match, whatever its case; **one phrase of two words matches nobody**, so each typed word is sent as a phrase of its own. Six phrases: 400. A participant asking: 403. An auction reads its `auctioneers` back as the accounts are now (`enabled: false`, `deleted: true`) and keeps the usernames sorted. Naming someone deleted or unknown (also `superadmin`): 404 `auctioneer-not-found`; disabled: 409 `auctioneer-disabled`; a participant: 409 `auctioneer-lacks-permission`; none or eleven: a violation of `settings.auctioneers`. Each sentence names the user. The whole list comes at once and unordered: BF-20-08.
  - **API:** `packages/api/src/auction-setup/auctioneers.ts` (`Auctioneer`, `listAuctioneerCandidates`).
  - **The picker:** `basics/AuctioneersRow.tsx` ("Who is told"), `AuctioneersPicker.tsx` (the named people, each with picture, name, username and email, a mark "disabled, no longer emailed" or "deleted, no longer emailed", and a remove button), `AuctioneerSearch.tsx` (a combobox like the listing picker's: asked when first opened and as the person types, arrow keys and Enter, who is named already marked, the first 20 by name with the total), `PersonLine.tsx`. Rules in `_lib/wizard/auctioneers.ts`, the search in `_hooks/useAuctioneerCandidates.ts`.
  - **A new auction** names the signed-in user to begin with when they are a candidate (`_hooks/usePreselectedSelf.ts`, asked with the username as phrase and matched exactly); the superadmin starts with nobody and is told on the picker to name someone. T20-06's "the creator is the auctioneer" is gone.
  - **Saved** as usernames in `settings.auctioneers`, on create and, only when the list changed, on `PATCH`, whole. Someone deleted or disabled since may stay while the list is left alone (it is not sent); a changed list asks for them to be removed first, since the backend would refuse it whole. A refusal of a person is the backend's sentence on the picker, with the cursor brought there, and the candidates are read again.
  - **Found on the way:** the setup summary lists `setup.basics.auctioneer.unreachable` once for each such person, and T20-04's three finding lists were keyed by the code alone (React's duplicate-key warning). Keyed by place now, with a test that failed first.
  - **Checked:** `npm run typecheck`; `npm run lint` (48 and 1 warnings, no error); `check-ui-rules`, 0 in 99 files; web jest 1,679 passed (103 suites; 44 new here), API unit 426 passed; `api:check`. On the real backend, `e2e/20-auctioneers.spec.ts`, 4 tests: the creator preselected, a colleague searched by first name and named, both read from the API after the create, the colleague removed and read back, nobody named refused on the picker; a disabled and a deleted auctioneer marked, not offered by the search, kept through a save of another field, asked to be removed when the list changes, and a colleague disabled between picking and saving refused by the backend on the picker with nothing saved; the superadmin with nobody preselected; a real picture read from the backend for a named person and for a candidate. With the track's other specs and the seed's, 35 passed before the picture test was added, then the 4 of this spec. Looked at in dark and light at 1440 and 390 with the list open, with nobody found and with both marks: no sideways scroll, console clean after the key fix.
  - **Not done here:** a published auction's picker is locked by the frame's disabled fieldset like every Basics field (not looked at on a published auction in this task; T20-22 walks the published setup). The auction view's own list of auctioneers is track 30's.

### T20-08 B1: unit, listings, opening price

Split on 2026-12-25, before it was started, into T20-08, T20-08b and T20-08c: the task as planned (unit, listings, prices and the reserve price through the policy calls) is more than one commit of about an hour, and the brief's picker for sub-categories (B1, "missing") had no task.

- **Status:** done
- **Sources:** UI-CHANGES 2026-12-24 (`unit-opening-price-too-precise`); setup.md, "The unit", "Listing: what a unit is made of"; brief B1.
- **Files:** `_components/wizard/basics/Unit*.tsx`, `basics/ListingPicker.tsx`, `_lib/wizard/unit.ts`, `packages/api/src/auction-setup/listings.ts`.
- **Done when:** a single unit of one piece, a single unit of several pieces and a bundle are each saved and read back, with no `id` sent in a unit; the listings to pick come from the current API with their free stock; an opening price with too many decimals for the currency and a quantity above the stock each show the backend's sentence on their field. (The plan said "a multi unit": the backend builds none, see the record.)
- **Record (2026-12-25):**
  - **The backend, asked first** (7 answers recorded, `auction-unit-*.json`, `auction-create-409-*.json`, `auction-patch-409-*.json`, `listings-available-200.json`; 6 contract tests in `__tests__/unit.test.ts` and `listings.test.ts`): a unit is read with `X-Expand: unit`, with an id of its own that an update keeps whether or not one is sent. **There is no multi unit:** `MULTI_UNIT` answers the violation `unitOffered`, "An auction takes a single unit or a bundle: a multi unit is not available yet", and the model list offers two kinds; what the plan calls a multi unit is a single unit of several pieces. A unit's kind cannot change after the create (409 `unit-update-type-mismatch`, as the guide says). A change reserves or releases only the difference, so a unit may take what is free and what it holds already. Stock is reserved in a reverse auction too, and a listing without free stock is refused there as well. A bundle may hold one listing, takes the same listing twice, and reads its listings back in an order of its own. `100.005` in INR: 409 `unit-opening-price-too-precise` with a sentence that names the price and the decimals; `100.5` is taken. Findings BF-20-09 (an unknown listing answers "not enough stock"), BF-20-10 (that refusal names no listing), BF-20-11 (the listing summaries come all at once).
  - **API:** `AuctionUnit`, `AuctionUnitInput` (`basics.ts`); `searchAuctionListings` takes `withFreeStock`.
  - **The unit:** `_lib/wizard/unit.ts` builds the unit that is sent (no id, the two kinds), fills the form from a saved one (the unit's own name: the old mapping showed the listing's), and says what the screen can check itself (name of 3 to 255, a listing, whole quantities, a price above zero). The legacy `buildUnit` and `mapUnit` are gone.
  - **The screen:** `basics/UnitItems.tsx` (the rows: each reads its listing's free stock, `_hooks/useUnitStock.ts`, and says how many can be taken; the name opens the listing) and `basics/ListingPicker.tsx` on the current API (`_hooks/useListingSearch.ts`: listings with free stock for both directions, 16 by name, with how much each has free and its picture). The unit type is fixed once the auction exists, with a sentence that says how to get the other kind. The reverse auction's text no longer says that no stock is reserved.
  - **One search field for both pickers:** `ui/SearchPicker.tsx` holds the combobox the listing picker and T20-07's auctioneer search each had a copy of. Its list opens on a click, on typing and on an arrow key, no longer on focus: a refused save puts the cursor in the field, and the open list covered the sentence that said why.
  - **Refusals on their fields:** the too precise price on the opening price; too little stock, an unknown listing and the violations of a unit's items on the listings; the name's and the price's violations on theirs; the kind's on the unit type.
  - **Checked:** `npm run typecheck`; `npm run lint` (48 and 1 warnings, no error); `check-ui-rules`, 0 in 101 files; web jest 1,726 passed (105 suites; 47 new here), API unit 432 passed; `api:check`. On the real backend, `e2e/20-unit.spec.ts`, 3 tests: two of five phones in a new auction read from the API with a unit id and three left free, read back by the screen with the kind fixed and "Up to 5 can be taken", changed to three pieces under another name and price with the id kept, nine pieces refused by the backend under the rows with nothing saved, `100.005` refused on the price with the cursor in it, `100.5` taken; a single unit of the last piece, which another new auction then no longer finds; a bundle of two listings read back, then one listing taken out and its stock free again. With the track's other specs and the seed's, 39 passed. Looked at in dark and light at 1440 and 390 with a refused quantity: no sideways scroll, the console holds only the browser's own lines for the refusals provoked.
  - **Not done here:** the reserve price (T20-08b: it is still sent with the create, and changed later through the old policy paths, which the backend no longer has), the sub-categories (T20-08c: still those of the picked listings, now read through the current API). A listing's picture in the search was not seen: no listing of the dev database has one.

### T20-08b B1: reserve price through the policy calls

- **Status:** done
- **Depends on:** T20-08.
- **Sources:** B1.3, B1.4; UI-CHANGES 2026-12-24 (`policy-amount-too-precise`); setup.md, "The reserve price", "Later edits: policies and workflow steps"; brief B1.
- **Files:** `packages/api/src/auction-setup/policies.ts`, `_lib/wizard/reserve.ts`, `_components/wizard/basics/ReservePrice*.tsx`.
- **Done when:** a reserve price is added, changed and removed on a saved auction through `POST`, `PUT` (with `If-Match`) and `DELETE /auctions/{id}/policies`, and read back; an amount with too many decimals for the currency shows the backend's sentence on its field.
- **Record (2026-12-25):**
  - **The backend, asked first** (11 answers recorded, `policies-reserve-*.json`, `policy-*.json`; 11 contract tests in `__tests__/policies.test.ts`): a policy has no version of its own. `GET /policies?policyType=RESERVE_PRICE_POLICY` answers a list, empty without one. `POST /policies` answers 201 with the policy's id and the auction's new `ETag`, and takes no `If-Match`; a second reserve is 409 `policy-already-exists`. `PUT /policies/{policyId}` needs `If-Match` (400 `bad-request` without, 409 `resource-changed` with an old one) and it is the auction's version. `DELETE` takes none and answers the new version; a policy that is gone is 404 `policy-not-found`. A too precise amount is 409 `policy-amount-too-precise` with the create, the add and the change alike; its sentence names the margin that was sent and the policy by its name ("The amount ₹6000.005 of Reserve price has more decimals than the currency allows (2)"). Finding BF-20-12 (the OpenAPI document requires `visibility`, the backend does not).
  - **API:** `packages/api/src/auction-setup/policies.ts`: `listPolicies`, `addPolicy`, `updatePolicy`, `deletePolicy`, for every kind of policy; the later screens use the same four.
  - **The reserve:** `_lib/wizard/reserve.ts` holds what was spread over the old payload, mapping and validation files: the policy that is sent, the saved one as the form shows it, the write a save needs (add, change, remove or none) and what the screen checks itself. Typed as a price, as the brief allows; sent as its distance from the opening price. **Fixed on the way:** the distance was a subtraction of floats, so 100.3 on 100.1 was sent as 0.20000000000000284 and would have been refused as too precise; it is now counted in the smallest unit typed. A reserve saved as a percentage elsewhere stays one until its price is changed here.
  - **The save:** `_hooks/reserveSave.ts` reads the saved reserve by its kind, then writes through the wizard's `save`, so the version moves with it. It runs after the auction's own `PATCH`, because a changed opening price moves the margin of a typed reserve. The old client's policy calls for the reserve, on paths the backend no longer has, are gone from `useWizardPersistence.ts`.
  - **The screen:** `basics/ReservePriceRow.tsx`, the row taken out of the unit section. A saved first acceptance clock takes no reserve: the row says so and offers no switch; one set before the clock was chosen stays, with a line that says to switch it off. `policy-amount-too-precise` and `reserve-price-not-with-first-acceptance` show on the amount. The money fields have a name for a screen reader and are described by their error (`ui/wizard-ui.tsx`, `MoneyField`).
  - **Found by the journey:** when the Basics screen's own check failed, the toast "Basics and unit still needs attention" lay over "Save & continue" and stayed while the pointer rested there (shared change 6). The screen says each of these at its field and puts the cursor in the first, so on this screen the toast is gone.
  - **Checked:** `npm run typecheck`; `npm run lint` (48 and 1 warnings, no error); `check-ui-rules`, 0 in 102 files; web jest 1,764 passed (107 suites; 38 new here), API unit 443 passed; `api:check`. On the real backend, `e2e/20-reserve.spec.ts`, 2 tests: a reserve of 50,000 on 45,000 given with the create and read from the API as an amount of 5,000 shown to all, read back by the screen as the price; changed to 52,000.5 seen once met, with the policy's id kept; the opening price alone raised by 1,000 and the margin 1,000 less; 52,000.005 refused at the amount with the cursor in it and nothing saved; switched off and the policy gone; switched on again and a new policy added; and a purchase, where a maximum price above the starting price is stopped by the screen and one below it is saved as the same kind of margin. With the track's other specs and the seed's, 41 passed. Looked at in dark and light at 1440 and 390 with a refused amount: no sideways scroll, the console holds only the browser's own lines for the refusals provoked.
  - **Not done here:** the row of a first acceptance clock is covered by its component test only; no auction with that clock can be made on the screen before T20-12, which walks it, and records the sentence of `reserve-price-not-with-first-acceptance`. The Basics journeys' screen helpers moved from `20-unit.spec.ts` to `20-support.ts`.

### T20-08c B1: sub-categories picker

- **Status:** todo
- **Depends on:** T20-08.
- **Sources:** setup.md, "Create" (`subCategories`), "Read", "Edit", "Master: categories and sub-categories"; brief B1.
- **Files:** `_components/wizard/basics/SubCategories*.tsx`, `_lib/wizard/subCategories.ts`, `packages/api/src/auction-setup/model.ts`.
- **Done when:** the auctioneer picks categories and then sub-categories among theirs (1 to 15), a new auction is filed under them, a later change is sent whole and read back as the auction holds them, and an unknown sub-category shows the backend's sentence.

### T20-09 B1: the auction's files

- **Status:** todo
- **Sources:** B1.7; setup.md, "Files of the auction and of its workflow".
- **Files:** `_components/wizard/basics/AuctionFiles.tsx` (uses track 00's file components).
- **Done when:** a picture and a document are uploaded to a draft, listed, downloaded and deleted; they are read-only once published.

### T20-10 B2: protocol and first save

- **Status:** todo
- **Sources:** B2.1, B2.2, B2.7; setup.md, "Screen 2: Offer rules"; brief B2.
- **Files:** `_components/wizard/steps/Step2OfferRules.tsx` (848 lines, rebuilt as one small component per mechanism), `_components/wizard/offer-rules/**`, `_lib/wizard/offer-rules.ts` with a zod schema per mechanism, `packages/api/src/auction-setup/offer-rules.ts`.
- **Done when:** the mechanism and the two visibilities are saved inside `protocol` and read back; `PRICE` is offered; a pair the backend refuses cannot be picked, with the reason shown.

### T20-11 B2: open auction

- **Status:** todo
- **Sources:** B2.4, B2.5, B2.8; setup.md, "Screen 2: Offer rules", "Policies (`PolicyApi`)"; brief B2.
- **Files:** `_components/wizard/offer-rules/open/**`.
- **Done when:** the three kinds of price rule, each with its window and optional jump guard, are saved in order, read back, and changed one by one on a saved auction.

### T20-12 B2: clock auction, both formats

- **Status:** todo
- **Sources:** B2.3; setup.md, "Screen 2: Offer rules"; offers.md, "The clock"; brief B2 and "The three mechanisms".
- **Files:** `_components/wizard/offer-rules/clock/**`.
- **Done when:** a first-acceptance clock and a last-remaining clock are each saved and published; the minimums (tick 5 seconds, response time 15 seconds) show on their fields. This is the first time a clock runs in this plan: record its answers for the contract test.

### T20-13 B2: sealed auction

- **Status:** todo
- **Sources:** B2.6; setup.md, "Screen 2: Offer rules"; brief B2.
- **Files:** `_components/wizard/offer-rules/sealed/**`.
- **Done when:** a sealed auction with its sealed offer policy is saved and published; the texts "can't be saved yet" are gone.

### T20-14 B3: schedule and reschedule

- **Status:** todo
- **Sources:** B3.1 to B3.3; setup.md, "Screen 3: Schedule and closing"; brief B3.
- **Files:** `_components/wizard/steps/Step3Schedule.tsx`, `_lib/wizard/schedule.ts`, `packages/api/src/auction-setup/schedule.ts`.
- **Done when:** a schedule by duration and one by end time are saved with a soft close; a saved schedule is changed with `PATCH`; times are entered and shown in the auction's zone with the viewer's zone beside it; the soft close's minimum of one minute shows on its field.

### T20-15 B4: frame, minimum participants, reminders

- **Status:** todo
- **Sources:** B4.10, B4.11; setup.md, "Screen 4: Participation"; brief B4.
- **Files:** `_components/wizard/steps/Step4Participation.tsx`, `_components/wizard/workflow/**`, `packages/api/src/auction-setup/participation.ts`.
- **Done when:** the first save posts policies, steps and reminder leads together; later the minimum participants policy and the reminder leads are each changed on their own; an auction with a step deadline and no reminder shows the summary's finding.

### T20-16 B4: steps

- **Status:** todo
- **Sources:** B4.4 to B4.7, B4.13; setup.md, "Workflow steps (`WorkflowApi`)", "Files of the auction and of its workflow"; brief B4.
- **Files:** `_components/wizard/workflow/StepEditor*.tsx` (734 lines, split by step type), `_lib/wizard/steps.ts`, `packages/api/src/auction-setup/workflow.ts`.
- **Done when:** a step is added, changed and deleted on a saved screen; a terms step takes a text or an uploaded document; there is no drag handle (no call moves a step); a step only the participant can do says so.

### T20-17 B4: form steps

- **Status:** todo
- **Sources:** B4.3, B4.8, B4.9; setup.md, "Metadata: form types".
- **Files:** `_components/wizard/workflow/FormStepFields.tsx`.
- **Done when:** the picker lists form types from `…/managed-types/summaries`, the step is saved with `typeId` and `revision`, and the saved step shows the form's fields through track 00's renderer.

### T20-18 B4: payment step

- **Status:** todo
- **Sources:** B4.1, B4.2, B4.12; setup.md, "Screen 4: Participation"; payments.md, "Payment steps", "Refundability"; brief B4.
- **Files:** `_components/wizard/workflow/PaymentStepFields.tsx`, `_lib/wizard/payment-heads.ts` with tests.
- **Done when:** a pre-auction payment step with several heads (type, basis, base head, refund terms per outcome, preset by the screen) and a deadline is saved and read back, online and offline.

### T20-19 B5: award

- **Status:** todo
- **Sources:** B5.1 to B5.7; setup.md, "Screen 5: Award"; brief B5.
- **Files:** `_components/wizard/steps/Step5Award.tsx`, `_components/wizard/award/**`, `packages/api/src/auction-setup/award.ts`.
- **Done when:** winner pricing, tie-breaking by mechanism, the award confirmation, post-auction steps and `missedDeadlineAction` are saved and read back; the choices with nothing behind them (k-th price, no sale, withdrawal) are gone; saving needs no payment step.

### T20-20 Live descriptions

- **Status:** todo
- **Sources:** B.6; setup.md, "Later edits: policies and workflow steps".
- **Files:** `_hooks/usePreview.ts`, the rule and step editors.
- **Done when:** while a rule or a step is edited, the platform's own description of it is shown from the preview calls, debounced, and no such text is written by the UI.

### T20-21 B6: review from the server's summary

- **Status:** todo
- **Sources:** B6.3, B.5; setup.md, "Screen 6: Review and publish (the setup summary)"; brief B6.
- **Files:** `_components/wizard/steps/Step6Review.tsx`, `_components/wizard/review/**`; the last of the old controller, persistence and mapping files are deleted here.
- **Done when:** the review shows the summary's points, what is missing and its warnings per screen, with a link to the screen; the evaluations come with `X-Expand: true`.

### T20-22 B6: publish

- **Status:** todo
- **Sources:** B6.1, B6.2, A.8; setup.md, "Publish: `POST /{id}/publish`"; guide, "Entering an auction after its start"; brief B6.
- **Files:** `_components/wizard/review/PublishDialog.tsx` (shared with the list's row action of T20-01).
- **Done when:** "Publish" is enabled by `publishable`; the dialog asks until when people can enter when the summary requires it; each refusal shows its own text by `code`; after publishing the wizard is read-only.

### T20-23 Journeys

- **Status:** todo
- **Sources:** T20-01 to T20-22.
- **Files:** `apps/web/e2e/20-setup-open.spec.ts`, `20-setup-clock.spec.ts`, `20-setup-sealed.spec.ts`.
- **Done when:** three specs pass against the real backend, each setting up and publishing an auction through the screens: open, clock (both formats), sealed.
