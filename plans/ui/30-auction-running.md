# Track 30: an auction once it is set up

ui-status part 1: C (auction view), D (invite participants), E (participants list and step review). Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/(admin)/admin/auctions/[id]/view/**`, `packages/api/src/auction-admin/**`, `apps/web/e2e/30-*`.

**From track 00, already there:** the ten statuses, their badge, `Countdown`, `DateTime`, `Money`, polling by status, `can` and the action-table pattern, the file components, the attribute renderer, `seed.auction(status)`.

**Verdict:** rebuild. The view is built today by mapping the auction back into wizard state, and the invite and participants code sits in wizard step 7 with old statuses and decisions that are never saved. Invite and participants move under the view.

**Lane 30** (`README.md`, "Running the lanes"): worktree `../oxneer-ui-30`, branch `ui/30-auction-running`, web port 3030. It shares the backend and its data with lanes 40 and 50.

**Track 60 builds on this:** the live monitor (F), the award decision (G), the result (H) and the ledger (I) are new tabs or panels of this view. Leave their places in the shell as named, empty slots.

## Resume here

- **Next task:** T30-04 Cancel and delete. Checkpoint 1 (the commit of T30-07) is reached and was told to the user.
- **Order (2026-12-26):** T30-01, T30-06, T30-07, then T30-02 to T30-05 and T30-08 to T30-13. T30-07 comes early because lane 40 waits for it: its commit is **checkpoint 1**. Say so to the user in one line when it is made, and go on.
- **State:** T30-01, T30-02, T30-03, T30-06 and T30-07 are done. History shows `TabToCome` until T30-05 replaces it (the file goes with it); Overview is T30-02's; Item and price, Rules and Dates and steps are T30-03's (one read of the setup summary with its evaluations); Participants is the list of T30-06 with "Invite people" (T30-07), with no action on a row yet (T30-08 to T30-11).
- **Data for the journeys:** `apps/web/e2e/30-people.ts` (`auctionWithPeople(seed)`) makes, once for a worker, a published auction with a terms step and an offline deposit and seventeen participants: one whose deposit waits for review, one confirmed (eligible), one with the terms only, fourteen who only joined. Tests that use it only read; a test that changes people makes its own auction.
- **Private auctions and invitations:** `apps/web/e2e/support/seed/invitations.ts` (see T30-07, "For lane 40"). An auction whose invitations close in a few seconds is made in `30-invite.spec.ts` (`privateAuctionClosingInvitationsIn`).
- **A sealed and a clock auction:** `apps/web/e2e/30-setup.ts` (`sealedDraft(seed)`, `clockDraft(seed)`: drafts with those offer rules, without dates).
- **An auction that runs:** `apps/web/e2e/30-running.ts` (`auctionWithSoftClose(seed)`: open, live in twelve seconds, every offer a late one; `placeLowestOffer`).
- **On this machine:** Playwright's own Chromium is not installed (`~/Library/Caches/ms-playwright` is empty), so the journeys of this lane run with the installed Google Chrome: `PW_CHANNEL=chrome npm run e2e -w @oxneer/web -- <spec>`. Nothing was installed.
- **A look:** a temporary `apps/web/e2e/zz-look.spec.ts` as the `run-web` skill writes it, never committed.

## Questions for the user

(none yet)

## Decisions of the user

Told on 2026-12-26, while T30-06 was in work.

1. **"Needs attention" opens the People tab on the step.** The auctions list keeps one button per entry, which opens `/admin/auctions/<id>/view?tab=people`. That address also names the participant and the step: `&participant=<participantId>&step=<stepId>`, the same two parameters the auctioneers' emails carry (T30-12), so there is one way in and not two. The view then opens the People tab with that participant's detail on that step. Built with the detail (T30-09) and its review (T30-10); the parameter names are under "Shared changes needed" for the coordinator, who makes the list's button send them.
2. **After publishing, the wizard leads to the view**, and for an auction by invitation to its invitations. The coordinator makes that change when this lane is merged. The two addresses stay as they are named under "Shared changes needed".

## Shared changes needed

- The invite and participants code under `admin/auctions/_components/wizard/steps/Step7Invite.tsx` and `wizard/invite/**` belongs to track 20's folder. Track 30 builds its own under the view and tells the user when the old files can be deleted by track 20.
- **From T30-01 on the view imports nothing of the old wizard** (2026-12-26): `review/timeline.ts`, `review/FormFields.tsx`, `_lib/wizard/editWizardMapping.ts`, `types.ts`, `summary.ts`, `workflow.ts`, `deadlines.ts`, `_components/PolicyShared.tsx`, `wizard/invite/invite.ts` and `wizard/invite/useParticipants.ts` are no longer read from `[id]/view/**`. What track 20's shared changes 10 and 11 wait for is there: the coordinator can delete what nothing else imports once this lane is merged. The view still imports from track 20: `_lib/auction-actions.ts`, `_lib/auction-display.ts`, `_lib/wizard/steps.ts` (`setupPath`), `_hooks/useAuctionActions.ts`, `_components/CancelAuctionDialog.tsx` and `DeleteAuctionDialog.tsx` (the last two until T30-04).

- **Addresses of the view other screens may link to** (decisions 1 and 2 of 2026-12-26; they stay stable, and `e2e/30-*` specs open them):
  - `/admin/auctions/<id>/view`: the view, on its overview. After publishing the wizard leads here (the coordinator's change at the merge).
  - `/admin/auctions/<id>/view?tab=people`: the participants and their invitations. After publishing an auction by invitation the wizard leads here; with `&invite=1` the form "Invite people" is open at once (from T30-07 on).
  - `/admin/auctions/<id>/view?tab=people&participant=<participantId>&step=<stepId>`: the People tab with that participant's detail open on that step (from T30-09 and T30-10 on; `step` may be left out). `participant` is the participant's id in the auction (`ParticipantVM.id`), not the username; `step` is the workflow step's id (`StepProgress.stepId`). The coordinator makes the "Needs attention" button of the auctions list (track 20's `_components`) send both; until then its `?tab=people` opens the list, whose tab "Waiting for review" holds the same entries.
  - The filters of the list are in the address under the backend's own names (`phrases`, `invitationStatus`, `stepState`, `stepId`): `?tab=people&stepState=SUBMITTED` is the review queue.

- **Two pieces of the users list are now written twice** (T30-06), because `users/_components` is not this lane's: `UsersSortMenu` (here `people/PeopleSortMenu.tsx`, the same menu over other properties) and the `FilterGroup` of `MobileFiltersSheet` (here in `people/PeopleFiltersSheet.tsx`). For the coordinator: one `SortMenu` (options, chosen, direction) and one `FilterGroup` in `components/common/admin`, used by both lists.
- **Eight codes of an invitation's refusal belong in `PROBLEM_CODES`** (`packages/api/src/problem.ts`, track 00's): `too-early-to-reinvite`, `invite-too-late`, `auction-entry-closed`, `invite-auction-not-published`, `user-not-found`, `invitation-already-accepted`, `invitation-not-applicable`, `participation-revoked`. Until then `_lib/invite.ts` compares them itself (`isOneOf`); with them there it becomes `problem.is(...)`.
- **The wizard's search field is used by the invite form** (T30-07): `SearchPicker` and `ListNotRead` of `auctions/_components/wizard/ui/` and `PersonLine` of `wizard/basics/` (track 20's files, imported and not changed). For the coordinator: move the three to `components/common/admin`, since two features now use them; `PersonLine` takes an `Auctioneer`, which a `UserSummary` fits.
- **`SectionCard` does not follow the design document** (`components/common/admin/SectionCard.tsx`, track 00's; nothing else uses it yet): it is `rounded-2xl` and lifts on hover, while `design/DESIGN.md` wants a container that stands on the page sharp and only clickable cards to lift. The overview passes `rounded-none hover:shadow-xs` (`overview/OverviewCard.tsx`). For the coordinator: make the card sharp and still by default, and give `DetailRow` a `data-slot` so a spec can find a row without its classes.
- **The seed's `join` and `offer` are private** (`e2e/support/seed/auctions.ts`): this lane wrote `joinAuction`, `acceptTerms` (`30-people.ts`) and `placeLowestOffer` (`30-running.ts`) beside them. For the coordinator: export the seed's two, and the lane's copies go.
- **`plural(count, noun)` exists in `users/_lib/user-display.ts` and in `roles/_lib/role-form.ts`**; the overview words its counts itself ("once", "twice", "3 times"). For the coordinator: one `plural` in `lib/format`, as `design/DESIGN.md` ("Copy") already assumes.
- **`SearchableCheckList` writes an option's `sublabel` in the monospace font and cuts it at one line**: right for a permission's name, odd for a sentence ("Joined on their own" under "Not applicable" in the invitation filter). T30-06 keeps its sublabels short. For the coordinator: a `description` beside `sublabel`, in the text font.

## Tasks

Sources name ui-status items (`D.3`), the journey `../oxneer/docs/ui-integration/auctioneer.md` and the brief `../oxneer/docs/UI-DESIGN-BRIEF.md`. Paths are below `apps/web/src/app/(admin)/admin/auctions/[id]/view/`. Every "done when" is checked in the browser against the running backend, on the lane's own port, in two looks: dark at 1440 wide and light at 390 wide. All four combinations are looked at in the track's ui-review (`README.md`, "Checks").

### T30-01 View shell on ten statuses

- **Status:** done (2026-12-26)
- **Sources:** C.2, C.3, C.5, part 1 S1, S4, S5; auctioneer.md, "The auction page", "Status → actions → endpoints"; guide, "Statuses and who sees what"; brief C.
- **Files:** `page.tsx`, `_components/{AuctionViewHeader.tsx,AuctionViewContent.tsx}`, `_lib/{stage.ts,auction-view-actions.ts}` with tests, `_hooks/auctionViewQueries.ts`, `_hooks/useAuctionViewModel.ts` (deleted), `packages/api/src/auction-admin/auction.ts`.
- **Done when:** each of the ten seeded auctions opens with the right header, tabs and actions for its status and the viewer's permissions; "Edit setup" and "Delete" show only for DRAFT and SCHEDULED; the view polls by its status and stops on a final one; a PUBLISHED auction with its start in 10 seconds turns Live on screen.
- **Built:**
  - **The read:** `_hooks/auctionViewQueries.ts`: the auction without its unit, rules and steps (they are frozen at publishing and belong to the tabs' own reads), read again by `auctionViewInterval` of track 00: every 3 s while it is live or in its last minute before the start, every 30 s otherwise, not at all in a final status. `page.tsx` picks skeleton, `ProblemState` (also when a later read answers 404: someone deleted the draft) or the content; a later read that fails otherwise keeps what was read and says so.
  - **`_lib/stage.ts`** (rewritten, 37 tests): the tabs by status and permission (`tabsOf`), the tab an address opens (`openTab`: one that is not offered opens the overview), what the header counts down to (the start, the current close, the decide-by time) and who set the status ("the platform" for `system`). No stage of the view's own is left.
  - **`_lib/auction-view-actions.ts`** (15 tests): the list's table (`auctionActions` of track 20) without "View details" and "Set schedule", so a row and the view never disagree. "Edit setup" and "Review and publish" are buttons (the second leads to the wizard's review and is disabled with its reason on a draft), "Cancel auction…" and "Delete auction…" are in the "More actions" menu.
  - **The header:** title, the platform's status badge with since when, by whom and the cause of a cancellation or a failure, direction, access, reference, the id to copy, the countdown box.
  - **Track 60's places:** the tabs `live`, `result` and `ledger` are named in `VIEW_TABS` with their rules (tested), and listed in `TABS_TO_COME`: a tab is offered once its name is taken out of that list and its panel is added to `AuctionViewContent`.
- **Deviations:**
  1. The old tabs and their `_lib` (`facts`, `rules`, `steps`, `people`, `now`, `phrase`) were deleted here and not in T30-02, T30-03 and T30-06: all of them read `useAuctionViewModel`, which this task deletes. Until its task each tab shows `_components/TabToCome.tsx` ("is being rebuilt"); the file goes with the last of them.
  2. `packages/api/src/auction-admin/auction.ts` is not made: the shell needs no call beyond `getAuction` of track 00. T30-02 adds it if the overview needs one.
  3. Cancel and delete already work, through track 20's `useAuctionActions` and its two dialogs. T30-04 gives the view its own dialog (the warning for a live auction, the refusals by `code`).
  4. `_hooks/useViewTab.ts`, `_components/AuctionViewTabs.tsx`, `AuctionViewActionsBar.tsx`, `AuctionViewDialogs.tsx` and `AuctionViewSkeleton.tsx` are part of the shell too, beside the files named above.
- **Checked:** `npm run typecheck`; `npm run lint` (41 warnings, no error, none in the view); `check-ui-rules` on the view, 0; jest of the auctions feature, 1,212 passed. On the real backend, `e2e/30-view-shell.spec.ts`, 7 tests: each of the ten statuses with its badge, tabs, buttons and menu for the seeded administrator; the cause and who set the status, the three countdowns, the disabled publishing of a draft with its reason, the way to the review; a viewer with `auctions.basic.read` alone sees only the overview and nothing is refused to the page; an auction about to start turns Live and then Failed without a reload, read at least three times while live and not once in the 33 seconds after its end; an unknown id; the skeleton and a cut connection (made in the browser, said in the test); a phone. Looked at in dark at 1440 and light at 390 for seven statuses: no overflow, no console error.

### T30-02 Overview

- **Status:** done (2026-12-26)
- **Sources:** C.3; auctioneer.md, "The auction page", "The auctioneers and their emails"; brief C.
- **Files:** `_components/overview/**`.
- **Done when:** the overview shows schedule and close (with the moved close of a soft close), the round, the auctioneers, the entry close, and what the status carries in `details` (the reason of a cancellation, the cause of a failure, until when an award can be confirmed, the missed step).
- **Built:** the Overview tab is written from the auction's own read, which the view reads again while the auction can change, so it follows without a reload. Above everything a note of what the status carries: a cancellation's cause and the reason every participant was emailed, a closed auction's "Decide by" with what happens when nobody decides (fails, or is confirmed by itself), a failure's cause and the auctioneer's reason for a rejected award, and the step the winner of an unfulfilled auction missed, by its name (the steps are read only then, and only by a viewer who may). Under it three cards: **Schedule** (start, end, the entry's close with the rule chosen at publishing in the backend's words, the auction's time zone; once something moved the close also "Scheduled end" beside "Current close" with why: "Moved twice by late offers" or a late start; "Latest possible close" where the soft close has a limit), **Round** from the start on (how offers are made, "Taking offers" / "Closed" / "Cancelled", opened and closes, how often late offers moved the close, the standing price, and a clocked round's price, moves and next price), **Auctioneers** (picture, name, username, email and mobile number; "Disabled, no longer emailed" and "Deleted, no longer emailed" with the contact as "Last known"; a warning when nobody is emailed any more; a note when nobody is named yet).
- **Deviations and what is not built:**
  1. **`SectionCard` with sharp corners and no lift on hover** (`OverviewCard`, since T30-03 `_components/ViewCard.tsx`): the shared card is rounded and lifts, which `design/DESIGN.md` allows only inside another container and for clickable cards. See "Shared changes needed".
  2. **"Setup" of the brief's sections is not in the overview**: the setup summary is the three tabs of T30-03.
  3. **A viewer who may see none of the named accounts** is shown the usernames and no warning: whether anybody is emailed is not known to them (`emailingOf` answers `unknown`). The guide's sentence can be read as "nobody is emailed" for that case; the backend leaves the accounts out when the list it may show is empty (`@JsonInclude(NON_EMPTY)`), which says nothing of who is emailed.
  4. **Files beside the ones named:** `_lib/overview.ts` with tests; `apps/web/e2e/30-running.ts` (an open auction with a soft close that goes live in twelve seconds, and `placeLowestOffer`); `apps/web/e2e/30-overview.spec.ts`.
- **Checked:** `npm run typecheck`; `npm run lint` (41 warnings in web and 1 in api, as before, none in this lane's files); `check-ui-rules` on the view, 0 in 33 files; jest of the auctions feature, 1,338 passed (37 for `_lib/overview.ts`). On the real backend (`PW_CHANNEL=chrome`), `e2e/30-overview.spec.ts`, 4 tests: a published auction's dates, entry close and auctioneer, each time compared with the backend's own instant, and a draft without dates; the round of a live and of an awarded auction, and the note of a cancelled, a closed, a failed and an unfulfilled one (the missed step by the name the backend gives it); a late offer that moves the close under the open screen ("Scheduled end", "Current close … Moved once by late offers", "Latest possible close", the round's count and standing price, the header's countdown on the moved close), read back from the backend; a phone. All 27 tests of `30-*` pass together. Looked at on port 3030, dark at 1440 and light at 390: a draft, closed, cancelled, unfulfilled and a live auction with a moved close; 0 px wider than the screen, no console error.
- **Not run on the backend:** a clocked round's clock rows, a round that is "Cancelled", a late start, an auctioneer disabled or deleted since, and a rejected award's reason: no seed makes them yet. Each is tested in `_lib/__tests__/overview.test.ts`; the rejected award comes with track 60, the others are for T30-13 or the end of the track if a seed appears.

### T30-03 Item, rules and steps

- **Status:** done (2026-12-26)
- **Sources:** C.4; setup.md, "Screen 6: Review and publish (the setup summary)"; brief C.
- **Files:** `_components/{item,rules,steps}/**`, `_lib/{facts.ts,rules.ts}` (rewritten or deleted).
- **Done when:** the three tabs are written from the auction, its policies and workflow and the setup summary's own texts, for an open, a clock and a sealed auction; nothing is mapped through wizard state.
- **Built:** the three tabs are one read of the setup summary with its evaluations (`GET /auctions/{id}/setup-summary`, `X-Expand: true`), sorted by what a reader looks for instead of by the wizard's five screens (`_lib/setup-tabs.ts`); every sentence shown is the platform's. **Item and price**: the item itself from the auction read with its unit (each listing with its picture, quantity and the way to its page for who may read listings; the opening price; for a bundle that the items go together), "About" (description, reference, categories and sub-categories, tags), then "Basics" and "Reserve price" in the summary's sentences. **Rules**: "Offer rules" (how offers are made, what participants see of each other, and the price progression policy with its price rule policies numbered under it, each with what it does, the platform's example and when it applies; a sealed offer policy and a clock's rules the same way), "Closing" (soft close), "Participation" (minimum of participants), "Award" (who wins, how the award is confirmed, tie breaking). **Dates and steps**: "Dates", "Before the auction" (until when people enter, each step by its name with "Mandatory" or "Optional", what it asks, its deadline in the platform's words and the terms' own text), "After the auction" (the winner's steps). While the setup can still be changed, each of the three tabs says above its cards what the platform still finds missing before publishing; once published nothing is said. A card that would be empty is not shown. The summary is read when a tab is opened (never polled: publishing freezes the setup), shows the cards' places while it is read, and a read that fails offers to read again while header and tabs stay.
- **Deviations and what is not built:**
  1. **The policies and the workflow are not read by themselves.** The summary read with `X-Expand: true` carries the evaluation of every policy and step (the same texts `GET …/policies/evaluations` and `…/workflow/evaluations` answer, compared on the real backend), so one call serves three tabs. The unit is the one thing read from the auction (`getAuction(api, id, ['unit'])`).
  2. **`_lib/facts.ts` and `_lib/rules.ts` were deleted in T30-01**; in their place are `_lib/setup-tabs.ts` and `_lib/item.ts`, both with tests. The tests of `setup-tabs.ts` run on the three summaries the real backend answered (`_lib/__tests__/fixtures/setup-summary-{open,sealed,clock}.json`).
  3. **Read-only use of track 20's helpers:** `describedPolicy` and `describedStep` (`auctions/_lib/wizard/described.ts`) and `SETUP_STEP_NAMES` (`_lib/wizard/steps.ts`). The wizard's `SetupReview` is not reused: it lives on the wizard's context and is sorted by screen.
  4. **The summary's warnings are not shown** ("No soft close, so offers in the last moments do not extend the auction"): each stands beside a sentence that says the same ("No soft close"), and they advise the person setting up, which is the review screen's job.
  5. **The cards are laid in columns, not a grid**, so a short card beside a long one leaves no hole; `OverviewCard` became `_components/ViewCard.tsx`, shared by the overview and these tabs.
  6. **Files beside the ones named:** `_components/setup/{SetupTabFrame,SetupEntryItem}.tsx` (the frame the three tabs share), `_hooks/useSetupTab.ts`, two reads in `_hooks/auctionViewQueries.ts` (`setup`, `unit`), `apps/web/e2e/30-setup.ts` (`sealedDraft`, `clockDraft`) and `apps/web/e2e/30-setup-tabs.spec.ts`.
- **Checked:** `npm run typecheck`; `npm run lint` (41 warnings in web and 1 in api, as before, none in this lane's files); `check-ui-rules` on the view, 0 in 40 files; jest of the auctions feature, 1,351 passed (10 for `setup-tabs.ts`, 3 for `item.ts`). On the real backend (`PW_CHANNEL=chrome`), `e2e/30-setup-tabs.spec.ts`, 6 tests: a published open auction, whose sentences on the three tabs are compared with the ones the backend's summary answers, with the listing, the opening price, the price rule under its progression policy, the terms' text and no "not complete"; a sealed draft with its policy and exactly the missing sentences the summary names; a clock draft with both sentences of the clock, its rule and no reserve card; a viewer with `auctions.basic.read` and `auctions.policies.read` alone gets Overview and Rules and nothing is refused to the page; the skeleton and a cut connection (made in the browser, said in the test) with "Try again"; a phone. All 33 tests of `30-*` pass together. Looked at on port 3030, dark at 1440 and light at 390: the three tabs of a published open auction, a sealed and a clock draft; 0 px wider than the screen, no console error. The look found the listing's link in the primary colour, which fails contrast on a card in light (`design/contrast.md`): it is the text's colour, underlined.
- **Not run on the backend:** a bundle, a reference id and tags, an optional step, a last-remaining clock, a soft close and a minimum of participants that are set, a tie-breaking policy, and a payment step with its heads: the seed makes none of them. The sorting is the same code for all (kind and screen decide the place, never the type), and a bundle is tested in `_lib/__tests__/item.test.ts`.

### T30-04 Cancel and delete

- **Status:** todo
- **Sources:** C.1, C.5; auctioneer.md, "Cancelling"; brief C.
- **Files:** `_components/CancelAuctionDialog.tsx`, `_hooks/useAuctionViewActions.ts`.
- **Done when:** a PUBLISHED and a LIVE auction are cancelled with a reason and show it; a DRAFT is deleted with a typed confirmation; each refusal shows its text by `code`.

### T30-05 History

- **Status:** todo
- **Sources:** auctioneer.md, "Audit logs"; brief C.
- **Files:** `_components/history/**`, `packages/api/src/auction-admin/audit.ts`.
- **Done when:** the history of the auction and of its steps is listed and paged, shown only with `auctions.basic.audit`.

### T30-06 Participants list

- **Status:** done (2026-12-26)
- **Sources:** E.3, E.4, D.5; auctioneer.md, "The participant list"; brief E.
- **Files:** `_components/people/**`, `_lib/people.ts` with tests, `_hooks/participantQueries.ts`, `packages/api/src/auction-admin/participants.ts`.
- **Done when:** the list pages and filters on the server (phrases, invitation status, step state), shows the backend's invitation statuses and step states, and has a queue of what waits for review; it polls every 30 seconds while the auction can still change.
- **Built:**
  - **The calls:** `packages/api/src/auction-admin/participants.ts` (`listParticipants`, the types `Participant`, `ParticipantInvitation`, `ParticipantStepProgress`, the eight invitation statuses and five step states as lists, the two sort properties) and `auction.ts` (`listAuctionSteps`: `GET /auctions/{id}/workflow`), tested against three answers recorded from the backend (`auction-admin/__tests__/answers`).
  - **`_lib/people.ts`** (the row): who takes part (`ACCEPTED` or `NA`), why someone does not ("Has not accepted the invitation yet", "Has not joined yet", …), eligible to make offers (takes part and every mandatory pre-auction step `COMPLETED`; not known without the auction's steps), the step counts and "3 of 4 steps done, 1 waiting for you". **`_lib/people-filters.ts`**: the filters in the address under the backend's names (everything else in the address stays), the two queues, the call's query. **`_lib/people-list.ts`**: order and page; every order ends in `loginName` (BF-00-38). **`_lib/people-display.ts`**: the words and colours of the brief's eight invitation statuses and of the five step states. 41 tests.
  - **`_hooks`:** `participantQueries.ts` (rows, the two counts, the steps; keys under the view's own), `usePeopleTable.ts` (the users list's table hook for participants), `usePeopleFilters.ts` (held in state, mirrored to the address; 5 tests).
  - **`_components/people/`:** `PeopleTab` (the queue tabs "All" and "Waiting for review" with counts, refresh, the filter bar, the chips, the table, cards on a phone), the row's cells (`ParticipantIdentity` with alias, "Not registered" and "Account deleted"; `ParticipantContact` with "Last known"; `InvitationStatus` with since when; `StepsProgress`; `OfferEligibility`), the filter sheet of a phone, the skeleton and three empty states (nobody yet, nothing to review, no match).
  - **Polling:** rows and counts every 30 s (`POLL.adminList`) while the auction's status is not final, then not at all. The steps are read once (frozen at publishing), and only by who has `auctions.workflow.read`.
- **Deviations:**
  1. **"One step" shows once a step state is chosen**, not as a filter of its own: the backend ignores `stepId` without `stepState`. The queue narrowed to one step is still the tab "Waiting for review".
  2. **A viewer without `auctions.workflow.read`** gets the list without the verdict "Eligible to make offers" and without the step filter: which steps are mandatory is the auction's setup. The column then shows a dash for who takes part.
  3. **No action on a row and no detail yet:** the row is not clickable until T30-09; invite is T30-07, the three actions T30-08.
  4. **`PeopleSortMenu` repeats `UsersSortMenu`** and the filters sheet's `FilterGroup` repeats the users' one: both are track 00's files, see "Shared changes needed".
  5. **Files beside the ones named:** `_lib/{people-filters,people-list,people-display}.ts`, `_hooks/{usePeopleTable,usePeopleFilters}.ts`, `packages/api/src/auction-admin/auction.ts` (not made in T30-01), `apps/web/e2e/30-people.ts`.
- **Found while building:** with the address as the filters' only home, two changes made quickly lost the first (the address follows a moment later). A test showed it (`usePeopleFilters.test.tsx`), and the filters are now held in state and mirrored, as the users list does.
- **Checked:** `npm run typecheck`; `npm run lint` (41 warnings in web and 1 in api, as before, none in this lane's files); `check-ui-rules` on the view, 0; `npm test -w @oxneer/api`, 594 passed; jest of the auctions feature, 1,258 passed. On the real backend (`PW_CHANNEL=chrome`), `e2e/30-participants-list.spec.ts`, 9 tests: seventeen participants on two pages with each one's invitation, progress and verdict; search, invitation status, step state and one step sent to the backend and kept in the address over a reload; the queue with its count, its address and its empty state; the order by the header and by the menu; someone who joins shows within 30 s without a reload while a cancelled auction's list is read once; a viewer with `auctions.basic.read` and `auctions.participants.read` alone (nothing asked that is refused); the skeleton (answer held back) and a cut connection (cut in the browser, said in the test); a phone. `30-view-shell.spec.ts` still passes (16 of 16 together). Looked at in the browser on port 3030, dark at 1440 and light at 390: all, the queue, no match, the open filter and the phone's filter sheet; 0 px wider than the screen, no console error.

### T30-07 Invite

- **Status:** done (2026-12-26)
- **Sources:** D.1 to D.3, D.6, D.8; auctioneer.md, "Invite"; brief D.
- **Files:** `_components/people/invite/**`, `packages/api/src/auction-admin/invitations.ts`.
- **Done when:** a user is found with `GET /users/summaries`, a person without an account is invited by email, the invitation is sent with the current body, a second one within five minutes offers "send anyway", and the screen says until when invitations go out and refuses politely after that. This is the first private auction of this plan: record its answers for the contract test. The task also adds `apps/web/e2e/support/seed/invitations.ts`, a new file in track 00's folder agreed in `README.md` ("Rules of a lane"): a private auction with one invitation sent, made through the API, for this track's specs and for T40-05.
- **Built:** "Invite people" above the list (on a phone in its footer) opens a form for one person after another: one field searches the users as the person types (`GET /users/summaries`, from two characters on) to pick one, and takes the whole email of someone without an account, with an optional mobile number asked only then. It sends `{loginName, mobileNo?, forceReInvite}` to `POST /auctions/{id}/invitations`, lists who was "Invited just now", and the list behind it is read again at once. A 429 `too-early-to-reinvite` is no failure: the backend's sentence with "Send anyway" (`forceReInvite: true`). The list and the form say "Invite until <time>": the earliest due time of a mandatory step before the auction, else the entry's close, worked out as the backend does (`invitationsCloseAt`); at that moment the offer goes without a reload and the list says since when and why. An open form stays and leaves the verdict to the backend, whose `invite-too-late` sentence then closes it. An invitation's cell also shows "accept by <expiresAt>" while it waits for its answer and "sent N times". `?tab=people&invite=1` opens the form at once (the address promised to the wizard) and is taken out of the address when the form closes.
- **For lane 40 (T40-05):** `apps/web/e2e/support/seed/invitations.ts` gives `seedPrivateAuction(seed)` (PUBLISHED, by invitation, nobody invited), `seedInvitee(firstName?)` (a registered user nobody invited), `seedInvitation(auctioneerSession, auctionId, loginName)` (answers `participantId` and the six-digit `code`; the same person again is sent it anew) and `seedPrivateAuctionWithInvitation(seed)` (all three: `auction`, `auctioneer`, `invitee`, `invitation`). The API functions are `inviteParticipant`, `findUsersToInvite` and `getParticipant` of `@oxneer/api`.
- **Deviations and what is not built:**
  1. **Wording by code, not by `detail`, for four refusals** (`invitation-already-accepted`, `invitation-not-applicable`, `user-not-found`, `participation-revoked`): the backend's sentences say nothing to a person (BF-30-03). Every other refusal shows the backend's sentence.
  2. **The codes are compared in `_lib/invite.ts`**, not through `problem.is(...)`: `PROBLEM_CODES` is track 00's file (see "Shared changes needed").
  3. **The search field, a person's line and "could not be read" are the wizard's** (`auctions/_components/wizard/ui/SearchPicker.tsx`, `ListNotRead.tsx`, `wizard/basics/PersonLine.tsx`), imported and not changed (see "Shared changes needed").
  4. **Bulk invite (a list or CSV, a result per row) is not built**: it is not in this task's "done when", and the brief leaves how to show partial success open (its question 10). The form already invites one after another without closing.
  5. **The invitation's code is not shown in the list**: it belongs to the participant's detail (T30-09), for those who may read it.
  6. **Files beside the ones named:** `_lib/invite.ts` with tests, `_hooks/{useInviteForm,useInviteWindow,useInviteDialog,useUsersToInvite}.ts` with a test of the form, `getParticipant` in `participants.ts`, `apps/web/e2e/30-invite.spec.ts`.
- **Found while building:** BF-30-01 (a refused mobile number is said as its regular expression, and the guide's "10 digits" leaves out the first digit 6 to 9), BF-30-02 (a refused login name is reported at `loginNameUsernameOrEmailId`, a property the request does not have), BF-30-03 (three details that are no sentences). None blocks. Facts the guides do not say and the backend showed: publishing an auction whose mandatory step has a deadline takes no `entryClose` answer; a seeded PUBLISHED auction has nobody joined yet. The look on a phone found the form wider than the screen (a username in one line widened the dialog's grid): fixed, and the phone's journey now measures the form itself.
- **Checked:** `npm run typecheck`; `npm run lint` (41 warnings in web and 1 in api, as before, none in this lane's files); `check-ui-rules` on the view, 0 in 27 files; `npm test -w @oxneer/api`, 615 passed (21 answers recorded from the real backend, among them the first private auction's list, an invited, a not registered and an announced participant, and each refusal); jest of the auctions feature, 1,301 passed. On the real backend (`PW_CHANNEL=chrome`), `e2e/30-invite.spec.ts`, 7 tests: a user found and invited, read back from the backend with the mailed code; "Send anyway" (count 1, then 2, a second mail); a person without an account by email with a mobile number, from `&invite=1`; a public auction's notice (Announced, no "accept by") and the sentence for someone who joined on their own; invitations that close while the form is open (the step falls due after 25 s, the backend's `invite-too-late`, the offer gone); a viewer without `auctions.participants.invite`; a phone. All 23 tests of `30-*` pass together. Looked at on port 3030, dark at 1440 and light at 390: the list with its note, the empty form, the search, "Send anyway", an email with a refused mobile number; 0 px wider than the screen. The console's one entry is the browser's own line for the 429 the screen answers with "Send anyway".
- **Not run on the backend:** inviting while a LIVE auction can still be entered (`entryClosesAt` after the start). The rule is tested in `_lib/__tests__/invite.test.ts`; no seed makes such an auction yet.

### T30-08 Cancel an invitation, revoke, remove

- **Status:** todo
- **Sources:** D.4, D.7; auctioneer.md, "Cancel an invitation", "Revoke a participation", "Removing participants"; brief D.
- **Files:** `_components/people/ParticipantActions.tsx`, `_lib/participant-actions.ts` with tests.
- **Done when:** each of the three actions works on the right records only, by status and permission, with its comment where the backend takes one.

### T30-09 Participant detail

- **Status:** todo
- **Sources:** E.1; auctioneer.md, "One participant", "A participant's form answers"; brief E.
- **Files:** `_components/people/detail/**`.
- **Done when:** a participant's steps show state, history, evidence (terms accepted, form answers through track 00's renderer, bank details, payment with receipts) and files.

### T30-10 Confirm and reject a step

- **Status:** todo
- **Sources:** E.2; auctioneer.md, "Reviewing and acting on participants' steps"; brief E.
- **Files:** `_components/people/detail/StepReview.tsx`.
- **Done when:** confirm and reject (with a reason) are saved on the server and survive a reload; the participant sees the rejection and its reason (checked as that participant through the API).

### T30-11 Acting for a participant

- **Status:** todo
- **Sources:** auctioneer.md, "Complete a step for the participant", "Change a step for the participant", "Skip an optional step", "A missed deadline: the auctioneer decides"; payments.md, "The auctioneer records a payment made outside the platform", "Paying after the deadline"; brief E.
- **Files:** `_components/people/detail/ActForParticipant*.tsx`.
- **Done when:** the auctioneer completes, changes and skips a step for a participant, records an offline payment, accepts or declines a late payment, and declares a default on an AWARDED auction whose winner missed a deadline (which ends it UNFULFILLED).

### T30-12 Opened from an email

- **Status:** todo
- **Sources:** C.6, Q.4; guide, "Links in emails".
- **Files:** `page.tsx` (reads `participant` and `step` from the address), `_components/people/**`.
- **Done when:** an address with `?participant=…&step=…`, as the auctioneers' emails carry it, opens the view on that participant's step; a link from a real mail in the sink is followed once. The base64 catch-all that leads here is track 40's (T40-06).

### T30-13 Journey

- **Status:** todo
- **Sources:** T30-01 to T30-12.
- **Files:** `apps/web/e2e/30-participants.spec.ts`, `30-cancel.spec.ts`.
- **Done when:** two specs pass against the real backend: invite a person, review and confirm their step; cancel a published auction.
