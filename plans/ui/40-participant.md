# Track 40: the participant's side

ui-status part 2, group 1: J (browse), K (auction page), L (steps checklist), Q (landing for email links). Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/page.tsx`, `app/(main)/**` except `profile/**`, `components/common/auction/**`, `packages/api/src/auction-public/**`, `apps/web/e2e/40-*`.

**From track 00, already there:** the ten statuses, `Countdown`, `DateTime`, `Money`, polling by status, the file components, the attribute renderer on the backend's property model (L.4), `seed.auction(status)` with two participants.

**Verdict:** fix browse and the email landing in place. Rebuild the logic of the auction page and the steps checklist and keep their layout: the status and participant models changed under them.

**Lane 40** (`README.md`, "Running the lanes"): worktree `../oxneer-ui-40`, branch `ui/40-participant`, web port 3040. It shares the backend and its data with lanes 30 and 50.

**Track 60 builds on this:** payment and checkout (M), the offer panel (N), the result (O) and "my auctions" (P). Leave the action panel's live state and the ended state as named slots with a plain text until those designs arrive.

**Who sees what:** a participant is told less than an auctioneer. They read `status.type` and `changedAt`, the reason of a cancellation, the cause of a failure, nothing of CLOSED. A visitor who is not signed in gets 404 for an ended auction.

## Resume here

- **Next task:** T40-01.
- **Order (2026-12-26):** T40-01 to T40-04, T40-12, T40-07 to T40-11, then T40-05 and T40-06, then T40-13. The two invitation tasks come last: they need the private auction with an invitation that lane 30 seeds in T30-07 (checkpoint 1), which the coordinator merges into this lane's branch. If it is not merged when their turn comes, tell the user and wait for the merge; do not write a second seed.
- **State:** nothing started.

## Questions for the user

(none yet)

## Shared changes needed

- `PublicAuctionSections.tsx` imports `WorkflowStepDetails` and `WorkflowStagesTimeline` from the admin area. Track 00 (T00-18) forbids such imports; what this track needs from them is rebuilt here from the step types.

## Tasks

Sources name ui-status items (`K.5`), the journey `../oxneer/docs/ui-integration/participant.md` and the brief `../oxneer/docs/UI-DESIGN-BRIEF.md`. Every "done when" is checked in the browser against the running backend, on the lane's own port, in two looks: dark at 1440 wide and light at 390 wide. All four combinations are looked at in the track's ui-review (`README.md`, "Checks").

### T40-01 Browse

- **Status:** todo
- **Sources:** J.1 to J.3; participant.md, "Visitor or participant", "Discovering auctions"; brief J.
- **Files:** `app/page.tsx`, `components/common/auction/{AuctionGrid.tsx,PublicAuctionCard.tsx}`, `app/(main)/auctions/_hooks/publicAuctionQueries.ts`, `packages/api/src/auction-public/auctions.ts`.
- **Done when:** the grid reads `GET /auctions/visible`, signed in and not; a card shows status, price with `settings.currency`, the picture, and the viewer's own state (invited, taking part); the list polls every 30 seconds, faster while a card is live.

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
