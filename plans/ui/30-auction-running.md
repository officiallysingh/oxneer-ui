# Track 30: an auction once it is set up

ui-status part 1: C (auction view), D (invite participants), E (participants list and step review). Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/(admin)/admin/auctions/[id]/view/**`, `packages/api/src/auction-admin/**`, `apps/web/e2e/30-*`.

**From track 00, already there:** the ten statuses, their badge, `Countdown`, `DateTime`, `Money`, polling by status, `can` and the action-table pattern, the file components, the attribute renderer, `seed.auction(status)`.

**Verdict:** rebuild. The view is built today by mapping the auction back into wizard state, and the invite and participants code sits in wizard step 7 with old statuses and decisions that are never saved. Invite and participants move under the view.

**Lane 30** (`README.md`, "Running the lanes"): worktree `../oxneer-ui-30`, branch `ui/30-auction-running`, web port 3030. It shares the backend and its data with lanes 40 and 50.

**Track 60 builds on this:** the live monitor (F), the award decision (G), the result (H) and the ledger (I) are new tabs or panels of this view. Leave their places in the shell as named, empty slots.

## Resume here

- **Next task:** T30-06.
- **Order (2026-12-26):** T30-01, T30-06, T30-07, then T30-02 to T30-05 and T30-08 to T30-13. T30-07 comes early because lane 40 waits for it: its commit is **checkpoint 1**. Say so to the user in one line when it is made, and go on.
- **State:** T30-01 is done. The tabs Overview, Item and price, Rules, Dates and steps, Participants and History show `TabToCome` until their task replaces it.
- **On this machine:** Playwright's own Chromium is not installed (`~/Library/Caches/ms-playwright` is empty), so the journeys of this lane run with the installed Google Chrome: `PW_CHANNEL=chrome npm run e2e -w @oxneer/web -- <spec>`. Nothing was installed.
- **A look:** a temporary `apps/web/e2e/zz-look.spec.ts` as the `run-web` skill writes it, never committed.

## Questions for the user

(none yet)

## Shared changes needed

- The invite and participants code under `admin/auctions/_components/wizard/steps/Step7Invite.tsx` and `wizard/invite/**` belongs to track 20's folder. Track 30 builds its own under the view and tells the user when the old files can be deleted by track 20.
- **From T30-01 on the view imports nothing of the old wizard** (2026-12-26): `review/timeline.ts`, `review/FormFields.tsx`, `_lib/wizard/editWizardMapping.ts`, `types.ts`, `summary.ts`, `workflow.ts`, `deadlines.ts`, `_components/PolicyShared.tsx`, `wizard/invite/invite.ts` and `wizard/invite/useParticipants.ts` are no longer read from `[id]/view/**`. What track 20's shared changes 10 and 11 wait for is there: the coordinator can delete what nothing else imports once this lane is merged. The view still imports from track 20: `_lib/auction-actions.ts`, `_lib/auction-display.ts`, `_lib/wizard/steps.ts` (`setupPath`), `_hooks/useAuctionActions.ts`, `_components/CancelAuctionDialog.tsx` and `DeleteAuctionDialog.tsx` (the last two until T30-04).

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

- **Status:** todo
- **Sources:** C.3; auctioneer.md, "The auction page", "The auctioneers and their emails"; brief C.
- **Files:** `_components/overview/**`.
- **Done when:** the overview shows schedule and close (with the moved close of a soft close), the round, the auctioneers, the entry close, and what the status carries in `details` (the reason of a cancellation, the cause of a failure, until when an award can be confirmed, the missed step).

### T30-03 Item, rules and steps

- **Status:** todo
- **Sources:** C.4; setup.md, "Screen 6: Review and publish (the setup summary)"; brief C.
- **Files:** `_components/{item,rules,steps}/**`, `_lib/{facts.ts,rules.ts}` (rewritten or deleted).
- **Done when:** the three tabs are written from the auction, its policies and workflow and the setup summary's own texts, for an open, a clock and a sealed auction; nothing is mapped through wizard state.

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

- **Status:** todo
- **Sources:** E.3, E.4, D.5; auctioneer.md, "The participant list"; brief E.
- **Files:** `_components/people/**`, `_lib/people.ts` with tests, `_hooks/participantQueries.ts`, `packages/api/src/auction-admin/participants.ts`.
- **Done when:** the list pages and filters on the server (phrases, invitation status, step state), shows the backend's invitation statuses and step states, and has a queue of what waits for review; it polls every 30 seconds while the auction can still change.

### T30-07 Invite

- **Status:** todo
- **Sources:** D.1 to D.3, D.6, D.8; auctioneer.md, "Invite"; brief D.
- **Files:** `_components/people/invite/**`, `packages/api/src/auction-admin/invitations.ts`.
- **Done when:** a user is found with `GET /users/summaries`, a person without an account is invited by email, the invitation is sent with the current body, a second one within five minutes offers "send anyway", and the screen says until when invitations go out and refuses politely after that. This is the first private auction of this plan: record its answers for the contract test. The task also adds `apps/web/e2e/support/seed/invitations.ts`, a new file in track 00's folder agreed in `README.md` ("Rules of a lane"): a private auction with one invitation sent, made through the API, for this track's specs and for T40-05.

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
