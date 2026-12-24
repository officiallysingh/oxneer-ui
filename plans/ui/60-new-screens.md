# Track 60: new screens

The eight screens that do not exist: F, G, H, I for the auctioneer, M, N, O, P for the participant. Each **needs design** before it is built. The rules and permissions of `README.md` apply.

**How an entry is built:** when its design has arrived, a session plans the screen in plan mode with prompt 4 of `../oxneer/docs/ui-integration/build-workflow.md`, writes the tasks under the entry here (`T60-F-01`, …), and then carries them out like any track.

**Owns:** new files only. F, G, H, I are built inside track 30's folders (`admin/auctions/[id]/view/**`, `packages/api/src/auction-admin/**`) after track 30 is done; M, N, O, P inside track 40's (`app/(main)/**`, `packages/api/src/auction-public/**`) after track 40 is done. Specs are `apps/web/e2e/60-*`.

**The designs come in groups,** in this order (build workflow, "Claude Design"): N with F; M with L; G, H and O; I; P.

**From track 00:** `seed.auction(status)` gives every status these screens need. A clock, a sealed and a private auction are first seeded by tracks 20 and 30; a payment online is not automated (it needs the payment gateway's test page and the internet).

## Resume here

- **Next:** nothing can start before tracks 30 and 40 and the first designs.
- **State:** no design has arrived.

## Questions for the user

(none yet)

## Shared changes needed

(none yet)

## Open questions of the brief that these screens must answer

From `../oxneer/docs/UI-DESIGN-BRIEF.md`, section 7. The design decides them; the entry that depends on each is named.

| No  | Question                                                                           | Entry |
| --- | ---------------------------------------------------------------------------------- | ----- |
| 1   | "My auctions" without a list call: remember ids on the device, or only email links | P     |
| 2   | A step's due time: absolute, relative or both                                      | M, O  |
| 4   | How much live detail on dashboard cards against the auction's own page             | P, N  |
| 5   | How much to tell a participant up front about what they will see                   | N, O  |
| 6   | How to mark rank 1 of a rejected or defaulted winner in a full ranking             | H, O  |
| 7   | One rupee grouping for the whole app                                               | all   |
| 9   | What waits for an administrator who is not an auctioneer                           | G, I  |
| 11  | Whether a clock auction's exact end time is shown to participants                  | N, O  |

Questions 3, 8 and 10 belong to screens of tracks 20 and 30.

## Entries

Sources name the ui-status section, the journey file and the brief section. Polling values are the guide's ("Keeping data fresh") and offers.md's ("Polling while live"); they are already in `lib/polling.ts`.

### F. Live monitor (auctioneer) — needs design

- **Status:** todo, needs design (group 1, with N)
- **Sources:** ui-status F; auctioneer.md, "LIVE"; offers.md, "Offer options", "Reading offers", "Visibility", "Polling while live"; brief F.
- **Calls:** `GET /auctions/{id}`, `GET /auctions/{id}/offer-options`, `GET /auctions/{id}/offers`, `GET /auctions/{id}/participants`.
- **Polling:** 3 seconds while live, 1 second in the last minute; the countdown ticks every second from `serverTime`; after the close time every 2 to 3 seconds until the status leaves LIVE.
- **Depends on:** T30-01 (the view shell and its slot for this tab).
- **Notes:** four layouts by mechanism (open, sealed, first acceptance, last remaining). A sealed auction shows nothing of the offers. The auctioneer always sees real identities.

### G. Award decision (auctioneer) — needs design

- **Status:** todo, needs design (group 3, with H and O)
- **Sources:** ui-status G; auctioneer.md, "CLOSED: confirming or rejecting the award"; brief G.
- **Calls:** `GET /auctions/{id}/result`, `POST /auctions/{id}/award/confirm`, `POST /auctions/{id}/award/reject` (with a reason).
- **Polling:** 30 seconds while CLOSED; stop when the status leaves it.
- **Depends on:** T30-01; `seed.auction('CLOSED')`.
- **Notes:** only for auctions with an award confirmation policy. `status.details` carries `confirmationDueAt` and `onLapse`. Permission `auctions.basic.update.status.award`. Open question 9.

### H. Result and awards (auctioneer) — needs design

- **Status:** todo, needs design (group 3)
- **Sources:** ui-status H; auctioneer.md, "After the close: the result"; brief H.
- **Calls:** `GET /auctions/{id}/result`, `GET /auctions/{id}/participants/{participantId}` for the winner's post-auction steps.
- **Polling:** 30 seconds while AWARDED; none on a final status.
- **Depends on:** T30-01, T30-09 to T30-11 (the winner's steps use the participant detail).
- **Notes:** per status: the ranking and the award for AWARDED and SETTLED; the cause for FAILED, UNFULFILLED and CANCELLED. Open question 6.

### I. Ledger and refunds (auctioneer) — needs design

- **Status:** todo, needs design (group 4)
- **Sources:** ui-status I; payments.md, "The ledger", "Refunds", "Refund statuses as the UI shows them"; brief I.
- **Calls:** `GET /auctions/{id}/ledger`, the online refund call and its check, the call that records an offline refund (payments.md, "Endpoints").
- **Polling:** 3 seconds for about 2 minutes after an online refund is started; otherwise on focus.
- **Depends on:** T30-01, T30-09. A ledger with entries needs an auction with a paid step: an offline payment recorded by the auctioneer (T30-11) is enough for the tests.
- **Notes:** online refunds go through the payment gateway and are checked by hand, not in a spec. Open question 9.

### M. Payment and checkout (participant) — needs design

- **Status:** todo, needs design (group 2, with L, which track 40 has already built: the design may change its look)
- **Sources:** ui-status M.1 (M.2 is done in T40-11); payments.md, "What to pay", "Paying online", "If the browser closes", "Payment statuses", "Paying after the deadline", "Offline payments"; brief M.
- **Calls:** the payment-due call, the call that starts a payment and the one that checks it (`…/participants/me/workflow/{stepId}/payment…`), `GET /api/v1/payments/{id}`, `POST /api/v1/payments/{id}/confirmation`; for an offline payment the step's completion with `reference`, `paidAt` and receipt files.
- **Polling:** 3 seconds for about 2 minutes while a payment waits for the gateway.
- **Depends on:** T40-07, T40-11; track 00's file components for receipts.
- **Notes:** the online part opens the gateway's checkout (test mode on this machine) and is checked by hand; reporting an offline payment is covered by a spec. Open question 2.

### N. Offer panel (participant) — needs design

- **Status:** todo, needs design (group 1, with F)
- **Sources:** ui-status N; offers.md (all of it: "Offer options", "Placing an offer", "roundVersion and lost races", "Soft close", "The clock", "Visibility", "Polling while live", "Errors per call"); brief N.
- **Calls:** `GET /auctions/{id}/participants/me/offer-options`, `POST /auctions/{id}/offers`, `GET …/participants/me/offers`, `GET /auctions/{id}/participants/visible`.
- **Polling:** 3 seconds, 1 second in the last minute; a sealed auction 30 seconds and on focus; clocks tick every second from `serverTime`; fetch the options again after every own offer, accepted or refused.
- **Depends on:** T40-02, T40-03 (the action panel's live slot); `seed.auction('LIVE')` for each mechanism.
- **Notes:** four panels by the options' `type` (OPEN, SEALED, FIRST_ACCEPTANCE, LAST_REMAINING). An open offer sends `roundVersion` and `priceRulePolicyId` as the options gave them (verified: 409 `open-offer-needs-seen-state` otherwise). A lost race is not an error to the user: fetch again and show the new price. Use the strongest model at high effort for this entry. Open questions 4, 5, 11.

### O. Result (participant) — needs design

- **Status:** todo, needs design (group 3, with G and H)
- **Sources:** ui-status O; participant.md, "After the close", "The winner's post-auction steps"; offers.md, "The visible view: round and result"; brief O.
- **Calls:** `GET /auctions/{id}/visible` (`result`, `status.details`, `mySettlements`), `GET /auctions/{id}/participants/me`, the own ledger.
- **Polling:** 2 to 3 seconds after the close until the status leaves LIVE; 30 seconds while CLOSED or AWARDED; none on a final status.
- **Depends on:** T40-07, T40-12 (the ended slot of the page).
- **Notes:** what is shown follows the offer visibility. The winner goes on to the post-auction steps and payments (M). Open questions 2, 5, 6, 11.

### P. My auctions (participant) — needs design

- **Status:** todo, needs design (group 5)
- **Sources:** ui-status P; participant.md, "My auctions (several at once)"; guide, "Not built yet"; brief P.
- **Calls:** `GET /auctions/visible` (upcoming and live ones the person is in carry `myInvitation`); an ended one only by `GET /auctions/{id}/visible` with a known id.
- **Polling:** 5 to 10 seconds for live cards, 30 seconds for the others.
- **Depends on:** T40-01, T40-02.
- **Notes:** the backend has no "my auctions" call. Open question 1 decides whether ids are remembered on the device; if a call is needed, that is a finding under track 60. Open question 4.
