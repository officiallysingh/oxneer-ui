# UI plan: bring oxneer-ui up to the current API

Written 2026-12-24. This file is all a new session needs to start: the decisions, the tracks, the rules, and how the backend runs on this machine.

`oxneer-ui` was written against an older backend API. `../oxneer/docs/ui-integration/ui-status.md` lists 117 breaks and 54 missing items, plus eight screens that do not exist. The goal is the best code, design and architecture. There is no backward compatibility to keep: any amount of this repo's code may be rewritten or deleted, and nothing in the database has to survive.

## Rules

1. Before starting a task, set it to "doing". When it is finished and checked, set it to "done" and commit code and plan file together, with the task id first in the message.
2. Commit after every task without asking. Never push.
3. A session edits only its own track file and its own section of BACKEND-FINDINGS.md; its questions go into the track file, and the user moves them to README.md.
4. A task that can't be finished without a backend change is set to "blocked" with the finding's id, and the session goes on with the next task. Never work around the backend silently: a workaround is always a finding too.

Also:

- A task is one commit and at most about an hour. Split a bigger one in the track file before starting it.
- Never create a branch unless the user asks. Commit on the current branch.
- Run `npm run typecheck` and `npm run lint` before a task is "done", and check its "done when" in the browser where it names one.
- A track adds no dependency. If it needs one, it writes that under "Shared changes needed" in its track file.

## What may be done in `../oxneer`

- **Allowed:** read everything; start and stop the app; drop and recreate its MongoDB database, only the database named `oxneer`, never another one on that server.
- **Never change a file in `../oxneer`:** no code, no configuration, no document, not even a one-line fix that would unblock you. When the backend or one of its documents has to change, tell the user in the chat and write a finding into `BACKEND-FINDINGS.md`: what you found, the change you need, and why. The backend's owner makes the change in the backend project.
- **Never** run the backend's integration tests, and never read or print `~/.oxneer/secrets.properties`.
- **Stop only a backend process that your own session started.** A backend the user runs from IntelliJ is theirs: ask before ending it.

## Running the backend on this machine

This machine has no Docker. The backend runs against the local MongoDB (`127.0.0.1:27017`), as `../oxneer/docs/ui-integration/build-workflow.md` says under "Running the backend without Docker".

After task T00-02 one command does all of this: `node scripts/backend.mjs start | stop | status | reset`. Until then, by hand (Git Bash):

1. **JDK 27.** `JAVA_HOME` points at JDK 26, and the build fails with "release version 27 not supported". Set it for the command only:
   `export JAVA_HOME="C:\\Program Files\\Java\\jdk-27.0.1.0.3"`
2. **Build once**, in `../oxneer`: `./mvnw install -DskipTests`. On this machine that command still ran the integration tests and failed at module `app` (finding BF-00-01). The other modules were installed and the app starts all the same.
3. **Start the mail sink first.** The test arguments send all mail to `127.0.0.1:2525`. Without a listener there, creating a user fails.
4. **Start the app**, in `../oxneer`:

   ```
   ./mvnw spring-boot:run -pl app "-Dspring-boot.run.arguments=--spring.mail.host=127.0.0.1 --spring.mail.port=2525 --spring.mail.properties.mail.smtp.auth=false --spring.mail.properties.mail.smtp.starttls.enable=false --oxneer.auction.minimum-publish-lead-time=PT5S"
   ```

   These five launch arguments change no file. The first four keep every email on this machine; the last lets an auction start 5 seconds after it is published (the default is one hour). A backend started without them sends real mail.

5. **Ready** when the log says "Mongock has finished" (about 20 seconds). The API is at `http://localhost:8090`, its document at `/v3/api-docs`.
6. **Stop** by ending the `com.neolama.oxneer.OxneerApplication` process that you started.
7. **Reset the data:** stop the app, drop the database `oxneer` (`mongosh` is not installed here: use the Node `mongodb` driver, as `scripts/backend.mjs reset` does), start the app. Mongock seeds it again: the users `superadmin` and `system`, banks, states, the category Electronics with Mobile, one catalogue and one listing.

The seed users' development passwords are in `../oxneer/.claude/CLAUDE.md` (search for `superadmin`). Open the UI at `http://localhost:3000`, not `127.0.0.1`: the session cookie belongs to `localhost`.

## Decisions

The full design, checked against the running backend, is in `00-foundation.md`. In short:

### 1. API layer: generated types, a declared overlay, thin hand-written functions

| Option                                             | Verdict                                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Hand-written types (today)                         | No. 299 operations that change often; this is how the UI fell behind                                            |
| A client generated from the raw document           | No. 58 of 87 real answers do not match the document; its errors would reach every screen                        |
| **Generated types + overlay + endpoint functions** | **Chosen.** The overlay corrects the document where a real answer proves it wrong; a contract test is the judge |

`openapi-typescript` generates `packages/api/src/generated/schema.d.ts` from a committed snapshot of `/v3/api-docs`. `openapi-fetch` replaces axios, so a forgotten `If-Match` does not compile. Enums stay as the wire sends them (`{"LIVE": "Live"}`), read with `nameOf`, `labelOf` and `isKind`.

### 2. Server state: TanStack Query v5

| Option                              | Verdict                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| Today's `useEffect` hooks + zustand | No. No cache, no polling, out-of-order answers; 134 effects in 101 files       |
| SWR                                 | Weaker on changes and invalidation                                             |
| Server components fetching          | No. The session cookie belongs to the API, and the data is per user and polled |
| **TanStack Query**                  | **Chosen**                                                                     |

`queryOptions` factories per feature. Polling intervals come from one table (`lib/polling.ts`) and depend on the data. A form with `If-Match` holds the version it was filled from; that version advances only by the form's own save or an explicit reload. Forms use react-hook-form and zod. Zustand keeps only the sidebar.

### 3. Permissions per action

`can(permission)` is true for the permission, `platform.superadmin` or `platform.system`. Each feature has a pure, tested table from (record, viewer) to actions. Hidden: no permission, or the action does not apply. Disabled with a reason: allowed, but not for this record now. The backend stays the authority.

### 4. Testing

Jest for units and for the contract test. Playwright against the real backend with no mocks: `seed.auction(status)` brings an auction into any of the ten statuses through the API in 1 to 30 seconds. Codes and mailed passwords are read from the mail sink. Online payments and Google sign-in are not automated.

### 5. Per existing screen

| Screen                                                       | Verdict                                    | Why                                                                              |
| ------------------------------------------------------------ | ------------------------------------------ | -------------------------------------------------------------------------------- |
| `packages/api`                                               | Rebuild                                    | Decision 1                                                                       |
| Sign-in, sign-up, verify, Google, change password (S1 to S7) | Rebuild                                    | Built around SMS codes and a session the backend no longer gives; 500-line forms |
| Profile (S8)                                                 | Rebuild the page, keep the bank components | 549 lines, 21 `useState`                                                         |
| Users (A2)                                                   | Fix in place, in track 00                  | It is the reference screen and becomes the pattern                               |
| Auction list (A)                                             | Fix in place                               | Follows the convention                                                           |
| Wizard frame and its state (B)                               | Rebuild, keep the shell's look             | Controller, persistence and mapping (1,500 lines) model the old API              |
| B1 Basics, B3 Schedule                                       | Fix in place                               | The bodies mostly fit                                                            |
| B2 Offer rules, B4 steps, B5 Award, B6 Review                | Rebuild                                    | Old protocol, step and award models; texts written by the UI                     |
| Auction view (C)                                             | Rebuild                                    | Built by mapping back into wizard state                                          |
| Invite, participants (D, E)                                  | Rebuild under the view                     | Old statuses and progress shape; decisions never saved                           |
| Browse (J), email landing (Q)                                | Fix in place                               |                                                                                  |
| Auction page (K), steps (L)                                  | Rebuild logic, keep layout                 | Status and participant models changed                                            |
| Roles, permissions, categories, states, cities, areas, banks | Fix in place                               | Small lists                                                                      |
| Components, managed types (A8, A9)                           | Rebuild as one feature                     | Own property model, two near-copies                                              |
| Listings (A10)                                               | Keep the list, rebuild forms and media     | Files and catalog values moved                                                   |
| Attribute renderer (`AttrField`, `AttrValue`, `protocol.ts`) | Rework in track 00                         | Four tracks use it                                                               |

## Tracks

Track 00 runs first and alone. Tracks 10 to 50 then run in parallel. A track 60 entry starts when its design has arrived.

| Track | File                    | What                                                     | Depends on                           |
| ----- | ----------------------- | -------------------------------------------------------- | ------------------------------------ |
| 00    | `00-foundation.md`      | API layer, server state, permissions, tests, the pattern | Nothing                              |
| 10    | `10-sign-in-account.md` | ui-status part 2 group 2: S1 to S9                       | 00                                   |
| 20    | `20-auction-setup.md`   | A, B, B1 to B6                                           | 00                                   |
| 30    | `30-auction-running.md` | C, D, E                                                  | 00                                   |
| 40    | `40-participant.md`     | J, K, L, Q                                               | 00                                   |
| 50    | `50-other-admin.md`     | A1 to A10                                                | 00                                   |
| 60    | `60-new-screens.md`     | F, G, H, I, M, N, O, P: new, each needs a design         | 30 for F, G, H, I; 40 for M, N, O, P |

Moved into track 00 because several tracks need them: the move to `/sign-in` with a working password sign-in (every track signs in to check a screen), Users (A2) as the pattern screen, the auction list's read side as the pattern for statuses and polling, the attribute renderer.

### Which files each track owns

| Track | Owns                                                                                                                                                                                                                                                                                                           |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 00    | `packages/api/**` except the folders below, `apps/web/src/{lib,queries,store,hooks}/**`, `components/common/**` and `components/admin/**` except the folders below, the `(admin)` and root layouts, `admin/users/**`, `apps/web/e2e/support/**`, `scripts/**`, `CLAUDE.md`, `.claude/**`, every `package.json` |
| 10    | `app/(auth)/**`, `components/auth/**`, `app/(main)/profile/**`, `components/common/bank/**`, `packages/api/src/account/**`, `e2e/10-*`                                                                                                                                                                         |
| 20    | `admin/auctions/**` except `[id]/view/**`, `packages/api/src/auction-setup/**`, `e2e/20-*`                                                                                                                                                                                                                     |
| 30    | `admin/auctions/[id]/view/**`, `packages/api/src/auction-admin/**`, `e2e/30-*`                                                                                                                                                                                                                                 |
| 40    | `app/page.tsx`, `app/(main)/**` except profile, `components/common/auction/**`, `packages/api/src/auction-public/**`, `e2e/40-*`                                                                                                                                                                               |
| 50    | `admin/{page.tsx,roles,permissions,master,metadata,listings}/**`, `components/common/master/**`, `packages/api/src/{roles,master,metadata,listings}/**`, `e2e/50-*`                                                                                                                                            |
| 60    | New files only. F, G, H, I build inside track 30's folders after it is done; M, N, O, P inside track 40's                                                                                                                                                                                                      |

After track 00 its files are frozen for the other tracks. A change a track needs in another owner's file goes under "Shared changes needed" in its own track file, and the user decides who makes it.

## The backend's documents

Read the ones a task names under "Sources". All are in `../oxneer/docs/`:

- `ui-integration/ui-status.md`: the work list, screen by screen. Part 1 has its own shared items S1 to S6; part 2 has the sign-in sections S1 to S9. The track files write "part 1 S2" for the first and "S2.1" for the second.
- `UI-BACKEND-INTEGRATION.md`: sessions, errors, time, money, statuses, polling, email links.
- `ui-integration/setup.md`, `auctioneer.md`, `participant.md`, `offers.md`, `payments.md`: the journeys.
- `ui-integration/csrf-and-deployment.md`: the CSRF token, `/sign-in`, nginx.
- `UI-DESIGN-BRIEF.md`: the screens as they should be.
- `UI-CHANGES.md`: what changed in the API, newest first. Read the entries after 2026-12-24 before starting a task.
- `ui-integration/build-workflow.md`: the prompts that start each session, and how the tracks run in parallel.

## Questions for the user

(none yet)
