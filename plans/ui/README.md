# UI plan: bring oxneer-ui up to the current API

Written 2026-12-24. This file is all a new session needs to start: the decisions, the tracks, the rules, and how the backend runs.

Updated 2026-12-26: tracks 00, 10 and 20 are done. The rest runs in three sessions side by side: see "Running the lanes" and "Prompts". The lanes are prepared on this machine (18 GB of memory, 12 cores): T00-27 to T00-29 are done and the three worktrees exist. The way of working for a machine short of memory (one session, one track after the other, two jest workers, one Playwright worker) was never used and is dropped.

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
- In `packages/api` never run a bare `npx jest`: it starts the live tests without their flags, and they leave a "Live definition.\*" managed type that fails the next live run with 409. Units: `npm test -w @oxneer/api`, or `npx jest --selectProjects unit <path>`. Live tests: `npm run test:live -w @oxneer/api`, and only where "Running the lanes" allows them.
- Run prettier from the repo root, or name single files. Run on a folder from inside `packages/api` it does not see the root's ignore file, reformats `openapi/oxneer.json` and `src/generated/`, and `npm run api:check` fails.

## What may be done in `../oxneer`

- **Allowed:** read everything; start and stop the app; drop and recreate its MongoDB database, only the database named `oxneer`, never another one on that server.
- **Never change a file in `../oxneer`:** no code, no configuration, no document, not even a one-line fix that would unblock you. When the backend or one of its documents has to change, tell the user in the chat and write a finding into `BACKEND-FINDINGS.md`: what you found, the change you need, and why. The backend's owner makes the change in the backend project.
- **Never** run the backend's integration tests, and never read or print `~/.oxneer/secrets.properties`.
- **Stop only a backend process that your own session started.** A backend the user runs from IntelliJ is theirs: ask before ending it.

## Running the backend

One command runs it on any machine: `node scripts/backend.mjs build | start | stop | reset | status` (or `npm run backend -- <command>`). Docker is not needed.

What a machine needs first:

- `oxneer` and `oxneer-ui` side by side in one folder, both on `feature/auction`. A worktree of `oxneer-ui` beside them finds `../oxneer` the same way.
- **JDK 27.** The script looks in `OXNEER_JAVA_HOME`, in `JAVA_HOME` and in the usual folders, and refuses with a clear sentence when it finds none.
- **MongoDB on `127.0.0.1:27017`, as a replica set**, also with one node: `../oxneer/docs/ui-integration/build-workflow.md`, "Running the backend without Docker", says how.
- The user's own `~/.oxneer/secrets.properties`. No session reads or prints it.
- Node 22 or newer, and `npm ci` in `oxneer-ui`.
- For the journeys a browser: Edge on Windows, elsewhere `npx playwright install chromium`.

What the commands do:

- **`build`**: `mvnw install -DskipTests -DskipITs` in `../oxneer`, ended at once if an integration test starts all the same (BF-00-01). Once on a new machine, and again after every pull of the backend. The backend must be stopped for it.
- **`start`**: the mail sink on `127.0.0.1:2525`, then the backend with launch arguments that change no file. They keep every email on this machine (in `.backend/mail`) and let an auction start 5 seconds after it is published (the default is one hour). It returns when the log's line ends with "Mongock has finished" (BF-00-19): about 20 seconds, about 100 on a new database. The API is at `http://localhost:8090`, its document at `/v3/api-docs`.
- **`stop`**: ends only what the script started.
- **`reset`**: stop, drop the database `oxneer`, start. Mongock seeds it again: the users `superadmin` and `system`, banks, states, the category Electronics with Mobile, one catalogue and one listing. `npm run seed:demo` then adds an auctioneer, two participants, a listing and an auction in each status.
- **`status`**: what runs, and who started it.

A backend started another way (from an IDE, or by hand without the launch arguments) sends real mail. The script refuses to go on when it finds one on the port, and never ends it.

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

Track 00 runs first and alone. Tracks 10 to 50 then run in parallel: 10 and 20 ran one after the other, 30 to 50 run as lanes ("Running the lanes"). A track 60 entry starts when its design has arrived.

| Track | File                    | What                                                     | Depends on                           | Status                                                   |
| ----- | ----------------------- | -------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------- |
| 00    | `00-foundation.md`      | API layer, server state, permissions, tests, the pattern | Nothing                              | Done to T00-32, the three lanes merged; T00-90 is next   |
| 10    | `10-sign-in-account.md` | ui-status part 2 group 2: S1 to S9                       | 00                                   | Done                                                     |
| 20    | `20-auction-setup.md`   | A, B, B1 to B6                                           | 00                                   | Done to T20-29, the five questions answered              |
| 30    | `30-auction-running.md` | C, D, E                                                  | 00                                   | Done, merged on 2026-12-26                               |
| 40    | `40-participant.md`     | J, K, L, Q                                               | 00                                   | Done but T40-04's rules (BF-40-04), merged on 2026-12-26 |
| 50    | `50-other-admin.md`     | A1 to A10                                                | 00                                   | Done, merged on 2026-12-26                               |
| 60    | `60-new-screens.md`     | F, G, H, I, M, N, O, P: new, each needs a design         | 30 for F, G, H, I; 40 for M, N, O, P | Waits for its designs                                    |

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

## Running the lanes

Decided on 2026-12-26. Tracks 30, 40 and 50 run at the same time. Each is a **lane**: a Claude Code session of its own, in a worktree of its own, on a branch of its own. One more session, the **coordinator**, works in the main checkout: it prepares the lanes (T00-27 to T00-29), owns the backend, and merges.

| Session     | Track file              | Folder            | Branch                  | Web port |
| ----------- | ----------------------- | ----------------- | ----------------------- | -------- |
| Coordinator | `00-foundation.md`      | `oxneer-ui`       | `feature/auction`       | 3000     |
| Lane 30     | `30-auction-running.md` | `../oxneer-ui-30` | `ui/30-auction-running` | 3030     |
| Lane 40     | `40-participant.md`     | `../oxneer-ui-40` | `ui/40-participant`     | 3040     |
| Lane 50     | `50-other-admin.md`     | `../oxneer-ui-50` | `ui/50-other-admin`     | 3050     |

All of them use one backend (`http://localhost:8090`), one database and one mail folder: those of the main checkout.

### Making a lane

The coordinator makes the three from the main checkout (made on 2026-12-26, with `npm ci` run in each):

```bash
git worktree add ../oxneer-ui-30 -b ui/30-auction-running feature/auction
cd ../oxneer-ui-30 && npm ci
```

The three branches are the ones the user asked for; no other branch is made. The coordinator merges them into `feature/auction`. Nobody but the user pushes.

A lane's session is started with four variables, which T00-27 and T00-28 make work:

| Variable              | Value                                                 | What for                                                                                                                                  |
| --------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `OXNEER_WEB_PORT`     | the lane's port                                       | Its dev server and its Playwright run. Without it a lane would test another lane's code                                                   |
| `OXNEER_BACKEND_HOME` | the main checkout's `.backend` folder, as a full path | The lane sees the running backend as its own, reads the mails the one sink wrote and shares the one session of the seeded administrator   |
| `PW_WORKERS`          | `3`                                                   | Playwright takes half the cores without it (6 here): three lanes would start 18 browsers                                                  |
| `JEST_WORKERS`        | `4`                                                   | Jest takes every core but one without it (11 here): three lanes that run the whole web suite at once would need more memory than there is |

The two numbers are for three lanes on 12 cores and 18 GB. One checkout alone running its journeys with 6 workers keeps all 12 cores busy and leaves about half the memory free (measured 2026-12-26); the backend's own heap may grow to 3 GB (`scripts/backend.mjs`).

```bash
# bash
cd ../oxneer-ui-30
OXNEER_WEB_PORT=3030 OXNEER_BACKEND_HOME=/full/path/to/oxneer-ui/.backend PW_WORKERS=3 JEST_WORKERS=4 claude --add-dir ../oxneer
```

```powershell
# PowerShell
cd ..\oxneer-ui-30
$env:OXNEER_WEB_PORT='3030'; $env:OXNEER_BACKEND_HOME='C:\full\path\to\oxneer-ui\.backend'; $env:PW_WORKERS='3'; $env:JEST_WORKERS='4'
claude --add-dir ..\oxneer
```

Then `/model` (Fable 5.2), `/effort high`, and prompt B.

### Rules of a lane

1. It commits on its own branch. It never merges and never pushes.
2. It never runs `backend.mjs stop`, `reset` or `build`: the backend and its data are everybody's, and the script refuses them in a lane. When the data is in its way it makes its own, with unique names as the seeds do; if that is not enough it tells the user. When the backend does not answer it tells the user too: only the main checkout starts it.
3. It never runs `npm run test:live`. The live tests run one at a time, by the coordinator at a merge.
4. It opens the UI at its own port, `http://localhost:<port>`, also in the browser check.
5. A change in another owner's file still goes under "Shared changes needed", with two exceptions agreed here: lane 30 adds the new file `apps/web/e2e/support/seed/invitations.ts` (T30-07), and lane 50 takes over two files of track 20 (T50-07, T50-09).
6. It never signs `superadmin` in or out, in a spec, through the form or by hand. The backend allows a user one session, and every run of every lane works with the one session of that user (the fixture `seededAdministrator`; `seededAdministratorSession` in `e2e/support/session.ts`). Whoever signs that user in ends it under all of them. A user of its own is made with `seedStaffUser` and `seedRole`.
7. A link of a mail is opened with `onThisApp(linkIn(mail, …))` (`e2e/support/mail.ts`): the backend writes every link for port 3000.

### The order inside the lanes, and the checkpoint

| Lane | Order                                                                          | Why                                                                                      |
| ---- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| 30   | T30-01, T30-06, **T30-07**, then T30-02 to T30-05, T30-08 to T30-13            | T30-07 makes the first private auction with an invitation and its seed. Lane 40 needs it |
| 40   | T40-01 to T40-04, T40-12, T40-07 to T40-11, then **T40-05 and T40-06**, T40-13 | The two invitation tasks come last, when checkpoint 1 is merged into the lane            |
| 50   | As written                                                                     |                                                                                          |

**Checkpoint 1** is the commit of T30-07. Lane 30 says so in one line and goes on. The user tells the coordinator.

### A merge (the coordinator)

At checkpoint 1 and at the end of each lane, in the main checkout:

1. Merge the lane's branch into `feature/auction`.
2. Run `npm run typecheck`, `npm run lint`, `npm run api:check`, the web jest suite, `npm run test:live -w @oxneer/api` and every journey on port 3000. Fix what the merge broke, in a commit of its own. The live tests sign the seeded administrator in, which ends the session the lanes' journeys work with: a journey run a lane has under way in that minute fails with 401, and its next run is whole again. The user tells the lanes when a merge runs.
3. Merge `feature/auction` into the branches of the lanes that still run, when their session is between two tasks (the user says when).

After all three lanes: the files of track 20 that only track 30 still imported are deleted (shared changes 10 and 11 of `20-auction-setup.md`), then T00-90.

### Model and effort

Fable 5.2 at high effort in every session: the coordinator, the three lanes, the reviews and track 60. Not `xhigh` or `max`: slower, with no gain anyone has shown here.

Three lanes use the usage limit more than three times as fast as one session did. A lane that is cut off is picked up by pasting prompt B again. If that happens often, lane 50 changes first, since track 60 does not wait for it: it pauses, or moves to Opus 5.6 at high effort with its end-of-track review still on Fable 5.2.

### Checks

- **In the browser, per task:** two looks, dark at 1440 wide and light at 390 wide. All four combinations at the track's ui-review. This replaces "in dark and light, at desktop and phone width" for every task.
- **While a task is written:** `npx tsc` for the package in hand and `npx jest <path>` for the tests touched.
- **Before its commit:** `npm run typecheck`, `npm run lint` and the task's own spec.
- **At the end of the track:** the track's whole journey set, the ui-review, and a code review over the track's commits by three independent readers.

### More than three lanes

Three is the start. After checkpoint 1 the coordinator says how much memory and how many cores are free with three lanes running (a lane needs about 3 GB and 2 cores), and the user decides whether a lane is split. On this machine the cores are the limit before the memory is: a fourth lane is worth it only if the three leave cores idle most of the time. A part needs its own worktree, branch and port, and both parts keep their notes under their own tasks, so that the track file merges.

| Lane | Split                                                     | From                                    |
| ---- | --------------------------------------------------------- | --------------------------------------- |
| 50   | T50-01 to T50-05, and T50-06 to T50-12; T50-13 after both | The start                               |
| 30   | T30-02 to T30-05, and T30-08 to T30-12; T30-13 after both | When T30-01, T30-06 and T30-07 are done |
| 40   | T40-03, T40-04, T40-12, and T40-07 to T40-11              | When T40-02 is done                     |

## Prompts

On a new machine, by hand first: what "Running the backend" lists, then `claude --add-dir ../oxneer` in `oxneer-ui`, `/model` (Fable 5.2), `/effort high`.

### Prompt A: the coordinator

In the main checkout. Paste it again, unchanged, after a hang or a usage limit.

```
You coordinate the rest of plans/ui. Read plans/ui/README.md, all of it, then "Resume
here" and T00-27 to T00-29 of plans/ui/00-foundation.md. Run git status,
git log --oneline -10 and git worktree list. If a task is "doing" or the working tree has
changes, an earlier session was cut off: tell me in three lines what is finished and what
is not, then complete it. Don't discard anything without asking.

1. Check this machine against "Running the backend" in the README (JDK 27, MongoDB as a
   replica set, Node, the browser, ../oxneer on feature/auction) and tell me what is
   missing. Install nothing and work around nothing without asking. Then build and start
   the backend with scripts/backend.mjs and run npm run seed:demo.
2. Do T00-27, T00-28 and T00-29 as written, one commit each, each checked as its "done
   when" says against the real backend. If the backend does not take the CORS pattern of
   T00-27, stop and tell me.
3. Make the three worktrees and branches as "Running the lanes" says, run npm ci in each,
   and give me the exact line that starts each lane's session on this machine, with its
   three variables and full paths. Tell me how much memory and how many cores are free.
   Then wait: I start the lanes.
4. When I say a lane has reached a checkpoint or its end, do what "A merge" says, and
   report.
5. When all three lanes are merged: delete the files of track 20 that only track 30
   imported (shared changes 10 and 11 of 20-auction-setup.md), then do T00-90.

Never change a file in ../oxneer; what has to change there is a finding in
plans/ui/BACKEND-FINDINGS.md and told to me. Commit after every task. Never push.
```

### Prompt B: a lane

In the lane's worktree, in a session started with the line the coordinator gave. Only the file name changes: `30-auction-running.md`, `40-participant.md` or `50-other-admin.md`. Paste it again, unchanged, after a hang or a usage limit.

```
You are one lane of plans/ui. Work on plans/ui/<TRACK FILE>. Read plans/ui/README.md
(decisions, rules, "Running the lanes") and the track file, then run git status and
git log --oneline -10.

- If a task is "doing" or the working tree has changes, an earlier session was cut off.
  Read the diff, tell me in three lines what is finished and what is not, then complete
  that task. Don't start it over and don't discard anything without asking.
- Otherwise take the next task in the order the track file gives, whose dependencies are
  done, or one "blocked" on a finding that BACKEND-FINDINGS.md now calls "fixed".

For each task: read only the sources it names. Follow the pattern track 00 set; if it
doesn't fit, stop and tell me instead of bending it. While you write, check with npx tsc
for the package in hand and npx jest for the tests you touched. Before the commit run
npm run typecheck, npm run lint and the task's own spec, and look at the screen in the
browser on this lane's port against the real backend: dark at 1440 and light at 390.
Never call a mocked check verified. Set the task to "done", commit on this lane's branch,
and take the next one.

You share one backend and one database with the other lanes. Never run backend.mjs stop,
reset or build, and never npm run test:live. If the data is in your way, make your own
with unique names; if that is not enough, tell me. Never merge, never push, and change
no file another track owns except where "Rules of a lane" says so: write it under
"Shared changes needed".

Don't stop between tasks. Tell me in one line when you reach a checkpoint the track file
names, and go on. Stop at the end of the track, or on a question only I can answer:
write it under "Questions" in the track file and go on with the tasks that don't depend
on it.

Never change a file in ../oxneer. Where the docs and the real backend disagree, where the
backend looks wrong, or where a screen needs something no call gives: write a finding
under this track's heading in plans/ui/BACKEND-FINDINGS.md, set the task to "blocked"
with the finding's id if it can't be finished without the change, tell me, and go on.

At the end of the track run the whole journey set of the track, the ui-review skill
(all four: dark and light, 1440 and 390) and a code review over the track's commits by
three independent readers. Fix what is confirmed, each with a test that failed first,
and give me a summary.
```

## The backend's documents

Read the ones a task names under "Sources". All are in `../oxneer/docs/`:

- `ui-integration/ui-status.md`: the work list, screen by screen. Part 1 has its own shared items S1 to S6; part 2 has the sign-in sections S1 to S9. The track files write "part 1 S2" for the first and "S2.1" for the second.
- `UI-BACKEND-INTEGRATION.md`: sessions, errors, time, money, statuses, polling, email links.
- `ui-integration/setup.md`, `auctioneer.md`, `participant.md`, `offers.md`, `payments.md`: the journeys.
- `ui-integration/csrf-and-deployment.md`: the CSRF token, `/sign-in`, nginx.
- `UI-DESIGN-BRIEF.md`: the screens as they should be.
- `UI-CHANGES.md`: what changed in the API, newest first. Read the entries after 2026-12-24 before starting a task.
- `ui-integration/build-workflow.md`: the prompts that start each session, and how the tracks run in parallel.

## Answers of 2026-12-26

The user answered the seven open questions of tracks 00, 10 and 20. On questions of design the user's rule is: the design brief was written by Claude and is not the last word; decide what is best for the person using the screen, read the backend for it where needed, and build that.

1. **Who sees an area of the admin (T00-11):** whoever the backend lets read it. Made: T00-30. Lane 50's lists are opened by readers too: a reader gets the list and the view, and no action they do not hold.
2. **A real sign-in with Google (T10-05):** the user tries it by hand when the tracks are built, and says what they saw.
3. **Publishing from a row of the list (T20-01):** decided for the review. The row leads to "Review and publish"; an auction is published in one place, where everything that is frozen by it can be read first. Task T20-24.
4. **The buttons of "Needs attention" (T20-03):** decided for the one button that leads to the People tab. A step is confirmed or rejected where what the participant handed in can be seen, not from a list of titles. For lane 30 (T30-10): the address the button opens names the participant and the step, and the tab opens with that step in view.
5. **The lines of saved rules and steps (T20-20):** decided for the platform's words. A rule reads the same while it is filled in, once it is saved, on the review and for the participant. Task T20-25.
6. **After publishing (T20-22):** decided for the auction view. The setup is finished then, and what follows (invitations, participants, the run) is on the view; a frozen wizard is a dead end. Made when lane 30 is merged, by the coordinator, with shared changes 10 and 11: publishing leads to the view, and to its invitations for an auction by invitation.
7. **The preset on Basics (T20-21c):** it goes. Presets are not built in the backend; they come there first, then here. Task T20-26.

## Questions for the user

(none open)
