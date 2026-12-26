# Track 00: foundation

The API layer, server state, permissions, the test setup, and one feature (Users) converted end to end as the pattern. This track runs first and alone. The rules and permissions of `README.md` apply.

## Resume here

- **Next task:** the next shared changes of the lanes (T00-33 made the first five; the lists are in `30-auction-running.md`, `40-participant.md` and `50-other-admin.md`, "Shared changes"). T00-90 is done (2026-12-26), and with it every task of tracks 00 to 50 but the rules in words of T40-04 (BF-40-04). **All three lanes are merged** ("Merges" below); their worktrees and branches were removed on the user's word. Open: the shared changes the three lanes listed in their track files, the backend findings, and track 60, which waits for its designs.
- **The journeys' browser on this machine:** Playwright's own Chromium is installed since 2026-12-26 (`~/Library/Caches/ms-playwright`), so `PW_CHANNEL=chrome`, which the track files of lanes 30 and 50 name, is no longer needed; it still works.
- **State:** the design below is approved (2026-12-24). Done: T00-01 to T00-26. The backend is run with `node scripts/backend.mjs start` (see T00-02); the types come from `npm run api:pull` (see T00-03).
- **Prototypes:** none left outside the repo. The seed is `apps/web/e2e/support/seed/**` since T00-20 and T00-21; the overlay, the generator, `wire.ts` and the hard case are in the repo since T00-03, the recorded answers and the contract test since T00-04.
- **The database `oxneer`** was reset in T00-20: it holds what the backend seeds, the demo data of `npm run seed:demo` (its users' passwords are in `.backend/seed/demo.json`, which git ignores) and the `e2e_*` users, listings and auctions the test runs leave behind. `node scripts/backend.mjs reset` and `npm run seed:demo` give a clean one.

## Questions for the user

(none open. Answered on 2026-12-26: which permissions open an area of the admin, see T00-30. The MCP servers `shadcn`, `context7` and `playwright` are connected, and `.mcp.json` starts them on macOS as on Windows.)

## Shared changes needed

- **`README.md`, "Running the backend on this machine"** (the user's file): the steps by hand are replaced by `node scripts/backend.mjs build | start | stop | reset`. Step 2's command needs `-DskipITs` (BF-00-01), and step 5's ready line is the one that ends with "Mongock has finished" (BF-00-19). **Made on 2026-12-26:** the section is "Running the backend" now and holds for any machine.

## Merges

- **Lane 50, 2026-12-26** (`ui/50-other-admin`, 17 commits, T50-01 to T50-13; merge commit `b341091`). No conflict: lane 50 had left `admin/page.tsx` alone, so `startNavItemFor` of T00-30 stands. Run on the merged tree, on port 3000: `npm run typecheck`, `npm run lint` (no errors), `npm run api:check`, the web unit tests (2,760 in 182 suites), the API package's (685), the live tests (35) and every journey. Of 236 journeys two failed, both of track 00 and neither by the merge: T00-31. After it all 236 pass. The auctioneer's tests of lane 50, which failed on its branch alone, pass with T00-30. Lane 50's 34 shared changes (`50-other-admin.md`) are open: the user decides who makes them; those that name what `legacy` still holds (1, 2, 6, 13, 14, 19, 20) belong to T00-90.

- **Lane 30, 2026-12-26** (`ui/30-auction-running`, T30-01 to T30-13; merge commit `3c61ee5`). No conflict. The same day `feature/auction` was merged into lane 40 (`21d2090` on `ui/40-participant`, no conflict, its worktree typechecks), which waited for checkpoint 1: the invitation seed. Run on the merged tree, on port 3000: `npm run typecheck`, `npm run lint` (no errors), `npm run api:check`, the web unit tests (3,332 in 211 suites after the follow-ups), the API package's (797), the live tests (35) and every journey (321). The first run of the journeys failed two and the second one, all three phone or menu tests of the auctions list, and each showed a defect of the screen and not of the merge: "Needs attention" had 12 entries and no limit (T20-27), arrived after the list and pushed an open menu off the screen, and the tab strip scrolled the page (T20-29). After them all 321 pass. Made at this merge, as the answers of 2026-12-26 said: the block's button opens the participant on the step (answer 2, T20-27), publishing leads to the auction's page and the wizard's own invitations are deleted (answer 4, T20-28), and the guard keeps the whole address through the sign-in (lane 30's shared change, T00-32). Open: the other shared changes of `30-auction-running.md`; the delete of what only the old wizard and the old public page still import, which waits for lane 40 (track 20's shared changes 10 and 11, and `auctions/_components/WorkflowStepDetails.tsx`, which shows an auction's terms as raw HTML (BF-40-07) and has no user once lane 40 is merged).

- **Lane 40, 2026-12-26** (`ui/40-participant`, T40-01 to T40-13; merge commit `dc4131d`). No conflict, although the lane did not have T20-27 to T20-29 and T00-32. Run on the merged tree, on port 3000: `npm run typecheck`, `npm run lint` (no errors), `npm run api:check`, the web unit tests (4,363 in 251 suites), the API package's (889 in 56), the live tests (35) and every journey (408 of 408 in one run). Not built in the lane: the rules in words of T40-04, which wait on BF-40-04. **All three lanes are merged**; their sessions are closed and no lane commits again. Open: the shared changes of the three track files, and T00-90, which starts with the files no route reaches any more.

## Design

Approved on 2026-12-24. Every statement about the backend was checked against it running (`3e9781c2`), unless it is listed under "Not checked".

### What I checked against the running backend

I ended the IntelliJ run and started the backend from the command line with five launch arguments (mail to a local sink, publish lead 5 seconds). No file in `../oxneer` changed (`git status` there is empty). I recorded 157 real answers and wrote four prototypes in the scratchpad. They are the starting point of the tasks below.

| Assumption                                             | Result                                                                                                                                                                                                                           |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The launch arguments work                              | **Yes.** Mail arrives in the sink (welcome mail with the password, code mails). An auction starting 8 seconds after publishing is accepted                                                                                       |
| An auction can reach every status through the API      | **Yes, all ten.** DRAFT, SCHEDULED, PUBLISHED, CANCELLED in about 1 second; LIVE in 10; FAILED, CLOSED, AWARDED, SETTLED in 27; UNFULFILLED in 30. Five built at once still take 27 seconds                                      |
| The document describes the answers                     | **No.** 58 of 87 answers that have a schema do not match it, and 34 more have no schema. With the overlay prototype (117 lines) 156 of 157 match                                                                                 |
| Generated types work for the hard case                 | **Yes, after the overlay.** A file using an auction, its status, a policy, a step, `If-Match` and a Problem compiles under `strict`, and four deliberate mistakes in it are compile errors                                       |
| `If-Match`                                             | Missing: 400 `bad-request`. Not an ETag: 400 `invalid-if-match-header`. Stale: 409 `resource-changed`. Accepted: the answer carries the new `ETag`                                                                               |
| One version per auction                                | **Yes.** Offer rules, pre-auction rules, schedule and publish each raise the same ETag (`"1"` to `"8"`), and `GET …/policies`, `…/workflow`, `…/setup-summary` answer with it                                                    |
| CSRF                                                   | Missing or wrong token: 403 `csrf-token-invalid`, and that answer sets no new cookie. `GET /api/v1/csrf` gives one                                                                                                               |
| A 401 means one thing                                  | **No, two.** Not signed in: `insufficient-authentication-exception`. Session ended (second sign-in, or own password change): `code: unauthorized`, `type: about:blank`, time in UTC. Wrong password: `bad-credentials-exception` |
| Earlier claim: the ended-session 401 has a text status | **Wrong.** `status` is the number 401. Removed from the findings                                                                                                                                                                 |
| A violation names its field                            | **Only in a sentence:** `{"code": "400", "message": "…", "details": "Invalid value for property unit.openingPrice"}`                                                                                                             |
| Time zone                                              | Times come in the zone of `X-Time-Zone`, which the answer echoes. Unknown zone: 400 `invalid-time-zone-header`. No header: `Asia/Kolkata`                                                                                        |
| Permissions in `GET /users/me/info`                    | Names, with implied ones already included (46 for the role `auctions.admin`). `superadmin` has exactly one: `platform.superadmin`                                                                                                |
| A user made by an administrator                        | First sign-in is refused (401 `email-id-not-verified-exception`) until the email code is verified. Then every call is 403 `password-change-required-exception` until the password is changed, and that change ends the session   |
| Lists                                                  | No `ETag`. Auctions sort by `title` only. A list item has no `unit` without `x-expand`                                                                                                                                           |

Facts that shape the test setup, found by running into them:

- **Creating a user takes role ids**, not names (404 `role-not-found` for a name).
- **Two auctions on one listing cannot be created at the same moment** (409 `concurrency-failure-exception`). Each auction reserves stock of its listing.
- **The role `auctions.admin` cannot create a listing** (403).
- **An auction's description is unique**, like its title.
- **An open offer must send `roundVersion` and `priceRulePolicyId`** from the offer options (409 `open-offer-needs-seen-state` otherwise).
- **`openapi-typescript` 7 fails with TypeScript 7.** It works with 5.9, which this repo uses.

Not checked, and so each is the first step of the task that needs it: one-time-password and Google sign-in, uploads, online payments, clock and sealed auctions, private invitations, the 15-minute idle expiry, whether a role change ends the user's session.

### The API layer

#### Layout

```
packages/api/
  openapi/
    oxneer.json          the backend's document as fetched (committed; its diff is the list of API changes)
    overlay.mjs          the corrections, each table named after its finding
    generate.mjs         oxneer.json -> overlay -> src/generated/schema.d.ts
    answers/*.json       real answers recorded by the seed run, for the contract test
  src/
    generated/schema.d.ts   never edited
    wire.ts              Labelled, nameOf, labelOf, isKind, KindOf, Page
    problem.ts           ApiProblem, problem codes, fieldOf(violation)
    client.ts            createApiClient: openapi-fetch plus CSRF, time zone, Problem
    versioned.ts         Versioned<T>, Written, the two helpers that read ETag
    cookies.ts           cookie jar for Node (seed and tests); the browser needs none
    types.ts             named types: Auction, Policy, Step, User, …
    session.ts users.ts auctions.ts    endpoint functions (track 00 writes these three)
    <area>/              endpoint functions of tracks 10 to 50, one folder each
    legacy/              today's axios modules, until every track has moved off them
    index.ts
```

Scripts: `npm run api:pull` (fetch and regenerate), `npm run api:check` (fails when the committed types differ from what the snapshot generates).

#### What the overlay corrects

Each rule exists because a real answer failed without it. The contract test (`answers/*.json` against the corrected document, in Jest) is the judge: it already caught one wrong guess of mine (`protocol` is not present on a draft).

| Rule                                                                                                                    | Size                     | Finding        |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------- |
| An enum that an answer writes as `{"NAME": "Label"}` is typed so. 10 of them lack even the document's own remark        | 88 properties            | BF-00-03       |
| Each subtype names its own kind; the base becomes the union                                                             | 12 families, 69 subtypes | BF-00-04       |
| A schema used by requests and answers is split: `Policy` for answers, `PolicyInput` for requests                        | 51 schemas               | BF-00-03       |
| A request does not require what the backend fills in (`name`, `description`, `phase`)                                   | policies and steps       | BF-00-13       |
| An absent field of an answer is `null`                                                                                  | 742 properties           | BF-00-12       |
| A change answers `{successes, id?}`                                                                                     | 127 operations           | BF-00-05       |
| A `PATCH` body requires nothing                                                                                         | 18 operations            | BF-00-06       |
| `POST /login` and `POST /logout` are added                                                                              | 2 operations             | BF-00-07       |
| The offer options get their schema; the auction list's items are full auctions; the auction's fixed fields are required | 3 tables                 | BF-00-14 to 16 |

#### The real types of the hard case

Generated from the corrected document, comments removed:

```ts
// an answer
SoftClosePolicy: {
  id?: string | null;
  name: string;
  type: Labelled<'SOFT_CLOSE_POLICY'>;
  description: string;
  order?: number | null;
  phase: Labelled<'PARTICIPATION' | 'AUCTION' | 'CLEARING'>;
  reference: Labelled<'FROM_AUCTION_END_TIME' | 'FROM_LATEST_OFFER_TIME'>;
  duration: string;
  limit?: number | null;
};
// the same thing in a request
SoftClosePolicyInput: {
  name?: string;
  type: 'SOFT_CLOSE_POLICY';
  description?: string;
  order?: number;
  phase?: 'PARTICIPATION' | 'AUCTION' | 'CLEARING';
  reference: 'FROM_AUCTION_END_TIME' | 'FROM_LATEST_OFFER_TIME';
  duration: string;
  limit?: number;
};
Policy: AwardConfirmationPolicy | ClockBasedPriceChangePolicy | … | WinnerDeterminationPolicy; // 14
Step: BankDetailFormStep | FormStep | ParticipationFormStep | PostPaymentStep | PrePaymentStep | TnCFormStep;
AuctionStatus: {
  type: Labelled<'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'LIVE' | 'CANCELLED' | 'CLOSED' | 'FAILED' | 'AWARDED' | 'SETTLED' | 'UNFULFILLED'>;
  changedAt: string;
  changedBy?: string | null; // a participant is not told
  details?: { [key: string]: string } | null; // cause, reason, confirmationDueAt, onLapse, stepId, winnerParticipantId
};
ProblemDetails: {
  type: string; status: number; code: string; title: string; timestamp: string;
  detail?: string | null; instance?: string | null; method?: string | null;
  violations?: { code?: string | null; message?: string | null; details?: string | null }[] | null;
};
```

`wire.ts`, written by hand:

```ts
/** An enum as an answer writes it: one entry, the name and its label, e.g. {"LIVE": "Live"}. */
export type Labelled<Name extends string> = Name extends string
  ? { readonly [K in Name]: string }
  : never;
export function nameOf<Name extends string>(value: Labelled<Name>): Name;
export function labelOf<Name extends string>(value: Labelled<Name>): string;
/** Narrows a policy, step, unit or offer option to the subtype its `type` names. */
export function isKind<T extends { type: unknown }, K extends KindOf<T>>(
  value: T,
  kind: K,
): value is Extract<T, { type: Labelled<K> | K }>;
```

In use (this compiles; the three marked lines are compile errors, as they should be):

```ts
const status = nameOf(auction.status.type); // 'DRAFT' | 'SCHEDULED' | …
status === 'FINISHED'; // error: no such status
for (const policy of auction.policies ?? []) {
  if (isKind(policy, 'SOFT_CLOSE_POLICY')) show(policy.duration, labelOf(policy.reference));
  policy.duration; // error: only a soft close has it
}
await api.PATCH('/api/v1/auctions/{id}', {
  params: { path: { id } },
  body: { title },
}); // error: If-Match is missing
```

`problem.ts`: one class for every failed call.

```ts
export class ApiProblem extends Error {
  readonly status: number; // 409
  readonly code: string; // 'resource-changed'
  readonly detail: string; // the backend's sentence, shown to the user
  readonly violations: FieldViolation[]; // [{ field: 'unit.openingPrice', message: 'Opening price must be greater than 0' }]
  is(...codes: ProblemCode[]): boolean;
}
```

`fieldOf` reads the field from the sentence "Invalid value for property …" in this one place (BF-00-08). `ProblemCode` is a typed list of the codes the UI acts on (`resource-changed`, `csrf-token-invalid`, `unauthorized`, `insufficient-authentication-exception`, `password-change-required-exception`, `email-id-not-verified-exception`, `authorization-denied-exception`, `conflict`, `concurrency-failure-exception`, …); any other code is still a string and shows its `detail`.

#### The client

```ts
export function createApiClient({ baseUrl, timeZone, cookies }: ClientOptions) {
  const api = createClient<paths>({
    baseUrl,
    credentials: 'include',
    fetch: cookies?.fetch,
  });
  api.use(sendTimeZone(timeZone), sendCsrfToken(baseUrl, cookies), throwProblems());
  return api;
}
```

- **`sendCsrfToken`:** on every call that is not a `GET`, read `XSRF-TOKEN` from the cookie; if there is none, `GET /api/v1/csrf` first. On 403 `csrf-token-invalid`, fetch a new token and send the call once more.
- **`throwProblems`:** an answer that is not 2xx becomes a thrown `ApiProblem`. The client decides nothing else. What a 401 means is decided by the session (see the routing table below).
- **The same client runs in Node** for the seed and the tests, with `cookies.ts` as the cookie jar. The prototype did 157 calls this way.

Endpoint functions take the client first, are a few lines each, and exist only for calls a screen or the seed makes:

```ts
export type User = Schemas['UserDetailVM'];
export type UserChange = Schemas['UserUpdationRQ'];

export async function getUser(api: Api, id: string): Promise<Versioned<User>> {
  return versioned(
    await api.GET('/api/v1/users/{id}', {
      params: {
        path: { id },
        header: { 'x-expand': ['roles', 'permissions'] },
      },
    }),
  );
}
export async function updateUser(
  api: Api,
  id: string,
  change: UserChange,
  ifMatch: string,
): Promise<Written> {
  return written(
    await api.PATCH('/api/v1/users/{id}', {
      params: { path: { id }, header: { 'If-Match': ifMatch } },
      body: change,
    }),
  );
}
```

`Versioned<T>` is `{ data: T; etag: string }`. `Written` is `{ id?: string; etag: string | null }`.

### How a screen reads, changes and polls: Users

Users is the pattern screen. Its list polls (the guide gives administration lists 30 seconds), and its edit form changes with `If-Match`.

`users/_hooks/userQueries.ts`:

```ts
export const userQueries = {
  all: ['users'] as const,
  list: (filters: UserFilters) =>
    queryOptions({
      queryKey: ['users', 'list', filters],
      queryFn: () => listUsers(api, filters),
      placeholderData: keepPreviousData,
      refetchInterval: POLL.adminList, // 30 s; stops in a hidden tab, refetches on focus
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: ['users', 'detail', id],
      queryFn: () => getUser(api, id),
    }),
};
```

`users/[id]/edit/page.tsx`, the whole page:

```tsx
export default function EditUserPage() {
  const { id } = useParams<{ id: string }>();
  const user = useQuery(userQueries.detail(id));

  if (user.isPending) return <UserFormSkeleton />;
  if (user.isError) return <ProblemState problem={user.error} what="user" />; // 404 not found, 403 no access
  return <UserEditForm id={id} opened={user.data} />;
}
```

`users/_components/user-form/UserEditForm.tsx`:

```tsx
export function UserEditForm({ id, opened }: { id: string; opened: Versioned<User> }) {
  const { can } = useSession();
  const edit = useVersionedEdit({
    opened,
    latest: userQueries.detail(id),
    toValues: userToFormValues,
    schema: userFormSchema,
    save: (values, changed, ifMatch) => updateUser(api, id, userChange(values, changed), ifMatch),
    invalidates: userQueries.all,
    saved: 'User saved',
  });

  return (
    <form onSubmit={edit.submit} noValidate>
      {edit.changedElsewhere && <ChangedElsewhereNotice what="user" onReload={edit.reload} />}
      <ProfileSection form={edit.form} />
      <ContactSection form={edit.form} />
      <Can permission={P.users.updateAccess}>
        <AccessSection form={edit.form} />
      </Can>
      <StickyActionBar>
        <Button type="button" variant="ghost" onClick={edit.discard} disabled={!edit.isDirty}>
          Discard
        </Button>
        <SaveButton pending={edit.isSaving} disabled={!edit.isDirty || !can(P.users.updateBasic)} />
      </StickyActionBar>
      <ConflictDialog
        open={edit.conflict}
        what="user"
        onReloadKeepingMine={edit.reloadKeepingTyped}
        onDiscardMine={edit.reload}
      />
    </form>
  );
}
```

`hooks/useVersionedEdit.ts` (track 00, shared by every form with `If-Match`), the part that matters:

```ts
const [held, setHeld] = useState(opened); // the version this form was filled from
const form = useForm({
  resolver: zodResolver(schema),
  defaultValues: toValues(held.data),
});
const latest = useQuery(latestOptions); // keeps polling; never refills the form

const save = useMutation({
  mutationFn: (values: Values) => saveFn(values, changedFieldsOf(form), held.etag),
  onSuccess: (written, values) => {
    setHeld({
      data: applyValues(held.data, values),
      etag: written.etag ?? held.etag,
    });
    form.reset(values);
    queryClient.invalidateQueries({ queryKey: invalidates });
    toast.success(saved);
  },
  onError: (problem: ApiProblem) => {
    if (problem.is('resource-changed')) return setConflict(true);
    if (problem.violations.length > 0) return showOnFields(form, problem.violations);
    toast.error(problem.detail);
  },
});

const changedElsewhere =
  latest.data !== undefined && latest.data.etag !== held.etag && !save.isPending;
```

The rule this encodes: **the version a form sends advances only by its own save or by an explicit reload.** A background refetch never moves it, so another person's change is never overwritten: the form shows "changed elsewhere", and a save answers 409 and opens the dialog. The auction wizard (track 20) uses the same hook with one held version for the whole auction, because the backend keeps one ETag per auction.

Polling that depends on the data, for the auction list (`lib/polling.ts`, values from the guide):

```ts
export function auctionListInterval(page: Page<Auction> | undefined): number | false {
  if (!page) return POLL.adminList;
  const statuses = page.content.map((auction) => nameOf(auction.status.type));
  if (statuses.includes('LIVE')) return POLL.liveList; // 5 s
  if (statuses.every(isFinalStatus)) return false; // SETTLED, CANCELLED, FAILED, UNFULFILLED never change
  return POLL.adminList; // 30 s
}
// in auctionQueries.list: refetchInterval: (query) => auctionListInterval(query.state.data)
```

The session is a query too (`sessionQueries.me` on `GET /users/me/info`). One place routes the problems no screen should handle (`lib/problem-routing.ts`, set as the query client's default `onError`):

| Problem                                                                     | What happens                                                                                              |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 401 `unauthorized`                                                          | The session ended: clear the cache, go to `/sign-in` with the answer's `detail` and the page to return to |
| 401 `insufficient-authentication-exception`                                 | Not signed in: go to `/sign-in` with the page to return to                                                |
| 403 `password-change-required-exception`                                    | Go to the change-password screen                                                                          |
| 403 `authorization-denied-exception`                                        | "You don't have permission for this", and read the session again                                          |
| 409 `concurrency-failure-exception`, `optimistic-locking-failure-exception` | Refetch, "Someone changed this at the same moment. Try again." Never retried by itself                    |

A sign-in or code call handles its own 401 (`bad-credentials-exception`, `email-id-not-verified-exception`, `invalid-verification-code`).

### How a permission hides or disables an action

```ts
// lib/permissions.ts: every name is checked against GET /permissions in a test (88 today)
export const P = {
  users: {
    read: 'security.users.read',
    create: 'security.users.create',
    updateBasic: 'security.users.update.basic',
    updateAccess: 'security.users.update.roles-permissions',
    enableDisable: 'security.users.update.enable-disable',
    unlock: 'security.users.update.unlock',
    resetPassword: 'security.users.update.reset-password',
    delete: 'security.users.delete',
  },
  auctions: {
    publish: 'auctions.basic.update.status.publish',
    cancel: 'auctions.basic.update.status.cancel',
    award: 'auctions.basic.update.status.award' /* … */,
  },
} as const;

const HOLDS_EVERYTHING = ['platform.superadmin', 'platform.system'];
export function can(held: ReadonlySet<string>, permission: Permission): boolean {
  return held.has(permission) || HOLDS_EVERYTHING.some((all) => held.has(all));
}
```

Each feature has one pure, unit-tested table from (record, viewer) to actions:

```ts
// users/_lib/user-actions.ts
export type ActionState<A> =
  { action: A; enabled: true } | { action: A; enabled: false; reason: string };

export function userActions(user: User, viewer: Session): ActionState<UserAction>[] {
  const actions: ActionState<UserAction>[] = [];
  if (viewer.can(P.users.updateBasic)) actions.push({ action: 'edit', enabled: true });
  if (viewer.can(P.users.unlock) && !user.accountNonLocked)
    actions.push({ action: 'unlock', enabled: true });
  if (viewer.can(P.users.delete)) {
    actions.push(
      user.username === viewer.username
        ? {
            action: 'delete',
            enabled: false,
            reason: 'You cannot delete your own account',
          }
        : { action: 'delete', enabled: true },
    );
  }
  return actions;
}
```

Three outcomes, one rule:

- **Hidden:** the viewer lacks the permission, or the action does not apply to this record (unlocking a user who is not locked).
- **Disabled with the reason as a tooltip:** the viewer may do it, but not to this record now.
- **Enabled.**

`UserActionsMenu` renders the list with one shared `ActionMenuItem`. A button outside a menu uses `<Can permission={…}>`. `nav-config` gets a permission per entry, and the admin layout shows `NoAccess` to someone who holds none of an area's permissions. The backend stays the authority: a 403 is shown and the session is read again.

### How an end-to-end test gets an auction into the status it needs

```ts
test('the auctioneer rejects an award', async ({ page, seed }) => {
  const auction = await seed.auction('CLOSED'); // through the API, about 27 seconds
  await page.goto(routes.admin.auction(auction.id));
  await page.getByRole('button', { name: 'Reject award' }).click();
  // …
  await expect(page.getByText('Failed')).toBeVisible();
});
```

`seed.auction(status)` (`apps/web/e2e/support/seed/`, built on `@oxneer/api`), as the prototype did it:

| Status      | Recipe after "create, offer rules, pre-auction rules with one terms step, schedule"                 | Time |
| ----------- | --------------------------------------------------------------------------------------------------- | ---- |
| DRAFT       | Stop after create                                                                                   | 1 s  |
| SCHEDULED   | Stop after schedule                                                                                 | 1 s  |
| PUBLISHED   | Publish with the start an hour ahead                                                                | 1 s  |
| CANCELLED   | Publish, then cancel                                                                                | 1 s  |
| LIVE        | Publish with the start in 8 seconds and a long duration; two participants join and accept the terms | 10 s |
| FAILED      | As LIVE with 15 seconds of offers, nobody offers                                                    | 27 s |
| SETTLED     | Both participants offer; no post-auction rules                                                      | 27 s |
| CLOSED      | An award confirmation policy; both offer                                                            | 27 s |
| AWARDED     | A mandatory offline payment step after the auction; both offer                                      | 27 s |
| UNFULFILLED | That step with a 3-second deadline and `END_AUCTION`                                                | 30 s |

Rules the seed follows, each found by a refusal:

- **One new listing per auction,** created by `superadmin`.
- **A unique title and description** per auction.
- **Staff users** are created by `superadmin` with a role id, then verify their email with the mailed code and change the mailed password. **Participants** register themselves. Both read their mail from the sink.
- **Each Playwright worker has its own users,** because a second sign-in ends the first.
- **The browser gets the session the seed already has** (its two cookies are put into the browser context) instead of signing in again. Only the sign-in specs of track 10 go through the form. This is the one part not yet tried in a browser; T00-19 tries it first.
- **Auctions that tests only read** are seeded once per worker, all at once (five take 27 seconds together). A test that changes an auction seeds its own.

`scripts/backend.mjs` (`status`, `start`, `stop`, `reset`) starts the mail sink and the backend together with the five launch arguments, on JDK 27, and waits for "Mongock has finished". `reset` drops only the database `oxneer` (Node driver).

### What is deleted

| Deleted                                                                                                                                                                                                                                              | Lines       | Replaced by                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------- |
| `packages/api/src/*.ts`: the axios client, the 401 redirect after 1.5 s, the 403 probe, `getApiErrorMessage`, 11 modules, axios                                                                                                                      | 2,793       | The API layer above (moved to `legacy/` first, deleted in T00-90) |
| `apps/web/src/lib/api-errors.ts` (`parseApiError`, used by 47 files)                                                                                                                                                                                 |             | `ApiProblem`, `showOnFields`                                      |
| `store/authStore.ts`, `lib/auth-session.ts` (`isAdmin` means superadmin only)                                                                                                                                                                        |             | The session query, `can`                                          |
| `hooks/admin/useFetchPaginatedList.ts`, `useFetchList.ts`                                                                                                                                                                                            | 116         | Queries                                                           |
| Users: `useUsersList`, `useUserStatusCounts`, `useUserForm`, the busy-id bookkeeping of `useUserActions`, `isSuperAdmin` checks                                                                                                                      | about 350   | The Users code above                                              |
| `app/(auth)/login` and every `/login` link                                                                                                                                                                                                           |             | `/sign-in`, `lib/routes.ts`                                       |
| `e2e/home.spec.ts` (stale), `e2e/session-expiry.spec.ts` (mocked)                                                                                                                                                                                    |             | Specs on the real backend                                         |
| `scripts/*.sh` (seven seed scripts with the old API)                                                                                                                                                                                                 |             | `npm run seed:demo`                                               |
| Dead components: `AddStepDialog`, `PolicyEvaluationDisplay`, `ListingSearchField`, `EditStepDialog`, `ParticipantsTable`, `AuctionParticipantsTab`, `AuctionUnitSection`, `SubCategoryFormDialog`, `ListingsTableToolbar`, `common/Header`, `Footer` | about 4,300 | Nothing                                                           |
| `pathWiseState` in the attribute renderer                                                                                                                                                                                                            |             | Values as a nested map by name                                    |

### Where the options were close

| Question                                                      | Recommendation                                              | Why                                                                                                                                                                                                       |
| ------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Labelled enums: keep `{"LIVE": "Live"}` or convert on arrival | **Keep the wire form, with `nameOf`, `labelOf`, `isKind`**  | A converter needs the schema at run time (1 MB) or guesses, and a one-entry object can be real data. The cost is `isKind(policy, …)` instead of a `switch`; the compiler checks both                      |
| openapi-fetch or axios with generated types                   | **openapi-fetch**                                           | It types path, headers and body from the document, so a forgotten `If-Match` does not compile. The cost: `fetch` reports no upload progress. Uploads here are small (100 KB, 300 KB), so that is accepted |
| Endpoint functions or `api.GET(…)` inside each query          | **Functions**                                               | They give each call a name, read the ETag in one place, and the seed uses the same ones                                                                                                                   |
| Overlay now, or wait for the backend to fix its document      | **Overlay now**                                             | Seventeen findings would block every track. Each table is deleted when its finding is fixed, and the contract test says when                                                                              |
| Contract test against recorded answers or a live backend      | **Recorded answers in the repo, refreshed by the seed run** | Jest and CI then need no backend. The end-to-end run checks every live answer as well                                                                                                                     |
| Seed through the API or by writing to MongoDB                 | **API only**                                                | It is the contract the UI uses, and it found five rules a direct write would have hidden                                                                                                                  |
| Browser session: sign in through the form or reuse the seed's | **Reuse the seed's**                                        | Faster, and no second sign-in ends the seed's session. Track 10 tests the forms                                                                                                                           |
| A test database beside `oxneer`                               | **No: the one database, unique names**                      | Only `oxneer` may be dropped, and the launch argument for another database name is not something I may assume is supported                                                                                |

## Tasks

Status is one of `todo`, `doing`, `done`, `blocked`. "Part 1 S2" is a shared item of ui-status part 1; "S9.1" is an item of its sign-in sections. The guide is `../oxneer/docs/UI-BACKEND-INTEGRATION.md`; the csrf document is `../oxneer/docs/ui-integration/csrf-and-deployment.md`.

### T00-01 Repo guide

- **Status:** done (2026-12-24)
- **Sources:** build-workflow.md (prompt 1: "pointer to backend docs in CLAUDE.md and MCP servers that start on this machine").
- **Files:** `CLAUDE.md`.
- **Done:** `CLAUDE.md` has the section "Current work: the plan in `plans/ui`", which names `plans/ui/README.md` and the backend's documents. Only that section was committed; the user's uncommitted "Git rules" block is still uncommitted.
- **MCP servers:** `.mcp.json` is right. Both `shadcn@4.23.0 mcp` and `@upstash/context7-mcp@4.5.1` start with the configured command and answer `initialize` (7 and 3 seconds). They are absent from sessions because `.claude/settings.local.json` (the user's own, not in git) lists them under `disabledMcpjsonServers`. That is the user's setting, so it was left alone: see "Questions for the user".
- **Moved:** correcting the `run-web` skill (`/sign-in`, the real backend) is part of T00-26, when the page and `scripts/backend.mjs` exist.

### T00-02 Backend script with mail sink

- **Status:** done (2026-12-24)
- **Sources:** `README.md`, "Running the backend on this machine"; design, "End-to-end"; BF-00-01, BF-00-02, BF-00-09.
- **Files:** `scripts/backend.mjs`, `scripts/mail-sink.mjs`, root `package.json` (`backend` script; dev dependency `mongodb`), `.gitignore` (`.backend/`), `eslint.config.mjs` (`console` allowed in `scripts/`).
- **Done:** `node scripts/backend.mjs status | start | stop | reset | build` (also `npm run backend -- <command>`).
  - `start`: the mail sink on 2525, then the backend with the five launch arguments on a JDK 27 it finds (`OXNEER_JAVA_HOME`, `JAVA_HOME`, the usual install folders). It returns when the data migration has ended: 51 seconds on an existing database, 96 on a new one. It refuses when port 8090 is held by a backend it did not start.
  - `stop`: ends only the two processes it recorded, and only if their command line is still the one it started them with.
  - `reset`: stop, drop the database `oxneer` (the name is fixed in the script), start.
  - `build`: `mvnw install -DskipTests -DskipITs`; ends the build if an integration test starts.
  - State, logs and caught mail are in `.backend/` (not in git): `backend.log`, `mail/<time>-<number>-<recipient>.eml`.
- **Checked:** `build` succeeded with no integration test run. After `reset`: sign-in as `superadmin` works at once, `GET /api/v1/users` lists only `system`, there is no auction; creating a user put "Welcome to Oxneer" into `.backend/mail`. `stop` freed both ports; a second `start` said it was already running. `git -C ../oxneer status --short` is empty.
- **Found on the way:**
  - The Maven wrapper for Windows (`mvnw.cmd`) writes nothing and ends at once when it is started without a console, so `start` puts a small Node process into the background that runs it (`run-backend`, the script's own command).
  - The ready line of the build workflow comes too early on a new database: BF-00-19.
  - Why `-DskipTests` ran the integration tests: BF-00-01, now with its cause.

### T00-03 Snapshot, overlay, generated types

- **Status:** done (2026-12-24)
- **Sources:** design, "The API layer"; BF-00-03 to BF-00-07, BF-00-12 to BF-00-16.
- **Files:** `packages/api/openapi/{oxneer.json,overlay.mjs,generate.mjs}`, `packages/api/src/generated/schema.d.ts`, `packages/api/src/wire.ts`, `packages/api/src/types.ts`, `packages/api/src/__type-tests__/hard-case.ts`, `packages/api/package.json` (`openapi-typescript`, `openapi-fetch`; scripts `api:pull`, `api:check`), root `package.json`.
- **Do:** bring the prototype into the repo, with each overlay table named after its finding. `api:pull` fetches `/v3/api-docs`, sorts its keys and regenerates. `api:check` regenerates into memory and fails on a difference. The type test holds the hard case with its `@ts-expect-error` lines.
- **Done when:** `npm run typecheck` passes with the type test; removing an `If-Match` from it makes `typecheck` fail; `npm run api:check` passes, and fails after a hand edit of `schema.d.ts`.
- **Done:** `npm run api:pull` (fetch from the running backend, sort the keys, regenerate), `npm run api:generate` (regenerate from the committed snapshot, after a change of the overlay) and `npm run api:check`, from the root or in `packages/api`. `overlay.mjs` exports `applyOverlay(document)`, one function per rule and one table per finding; it throws when a table no longer fits the document. `wire.ts` also has `NameOf` (the names of a labelled enum, as a type) and `Page`. The new files are not exported from `index.ts` yet: `types.ts` names `Auction` and others that today's modules also export, so T00-05 exports them when it moves those to `legacy`.
- **Checked:** the overlay's output is the prototype's, value for value, on the document the 157 answers were recorded against (so "156 of 157 match" still holds). The document fetched today equals that one once the keys are sorted: the backend writes its keys in another order on every start, which is why the snapshot is sorted. `typecheck` passes; with the `@ts-expect-error` lines taken out it reports exactly the five intended mistakes (a status that does not exist, `duration` on any policy, a kind that does not exist, a missing `If-Match`, a labelled pair in a request); with `If-Match` taken out of the valid `PATCH` it fails. `api:check` passes, failed after one line was added to `schema.d.ts` by hand, and passes again after `api:generate`. `npm run lint` has no error.
- **Found on the way:**
  - No list answer's `content` or `page` is required in the document, so `Page` would have needed null checks everywhere: added to BF-00-15 and to the overlay (`ALWAYS_SENT`, `ALWAYS_SENT_BY_A_LIST`). The overlay now makes 699 fields nullable, not 733; the design's table says 742, which was an earlier count.
  - `POST …/pre-auction-rules` takes no `If-Match` (the document declares none and the recorded call succeeded without one), unlike `POST …/offer-rules`. Track 20 should not assume every setup call takes it.
  - There is no request type for "any policy": a request names each policy by its own type (`SoftClosePolicyInput`, …), and a step is `StepRQ`.
  - `.prettierignore` (new) and the api package's ESLint config leave `oxneer.json` and `src/generated` alone, so that a commit does not reformat what `api:check` compares.

### T00-04 Contract test

- **Status:** done (2026-12-24)
- **Sources:** design, "What the overlay corrects".
- **Files:** `packages/api/openapi/answers/*.json`, `packages/api/src/__tests__/contract.test.ts`, `packages/api/package.json` (`ajv`, `ajv-formats`, Jest setup if the package has none).
- **Do:** copy the recorded answers (strip cookies and tokens; they hold only test data). The test validates each against the corrected document. Find and correct the one that still fails (the setup summary's `evaluation`).
- **Done when:** the test reports every recorded answer as valid; it fails when a table entry of the overlay is removed.
- **Done:** `npm test -w @oxneer/api` (Jest, new in this package; `turbo test` and CI run it, and it needs no backend). `openapi/answers/` holds the 188 recorded answers as `{method, path, status, etag, body}`: 158 successes and 30 Problems. The request bodies were left out, because the sign-in and password calls carry passwords; the bodies hold only test users (`…@oxneer.test`). `contract.test.ts` is one test per answer: a success is checked against the schema the corrected document gives its call and status, a Problem against `ProblemDetails`. An answer whose call has no schema fails. The overlay is an ES module and Jest runs CommonJS here, so the test gets the corrected document from `node openapi/generate.mjs --corrected`. `wire.test.ts` covers `nameOf`, `labelOf` and `isKind`.
- **Checked:** 193 tests pass (188 answers). The one failure the design knew of was red first: the setup summary's `evaluation.result`. The cause was the overlay, not the backend: a field with no type at all was made "anything or null", which `null` fits twice; such a field is now left as it is. Then each of these was removed alone and the contract test failed every time: an entry of `LABELLED_WITHOUT_MARKER`, `KIND_EXCEPTIONS`, `KINDS_WITHOUT_ENUM`, both entries of `NOT_ALWAYS_SENT`, `ANSWERS_WITHOUT_SCHEMA`, `ANSWER_STATUS`, the write answer, the nullable rule, the labelled marker. `ALWAYS_SENT` and `TYPES_THE_DOCUMENT_LEAVES_OUT` make a type stricter, so an answer cannot miss them; the type test guards those two (`typecheck` fails without them). `npm run typecheck`, `npm run lint` and `npm run api:check` pass.
- **Found on the way:**
  - **BF-00-16 was wrong and is withdrawn.** The document does type the auction list's items as `SimpleAuctionVM`; the test passed without the table `LIST_ITEMS`, so it is deleted. The design's row "the auction list's items are full auctions" no longer applies.
  - `Evaluation.result` and `subject` have no type in the document: BF-00-20. The overlay types `result` as a string.
  - All 30 recorded Problems fit `ProblemDetails`, the ended-session 401 with `about:blank` too.

### T00-05 Move today's modules to `legacy`

- **Status:** done (2026-12-24)
- **Sources:** design, "What is deleted".
- **Files:** `packages/api/src/legacy/**` (moved from `packages/api/src/*.ts`), `packages/api/src/index.ts`, `packages/api/package.json` (`exports`), every import of `@oxneer/api` in `apps/web` (changed to `@oxneer/api/legacy` by a codemod).
- **Do:** a pure move. No behaviour changes.
- **Done when:** `npm run typecheck`, `npm run lint` and `npx jest` in `apps/web` pass; `git diff --stat` shows only moves and import paths.
- **Done:** the eleven axios modules and their index are in `packages/api/src/legacy/`, reached as `@oxneer/api/legacy`. `@oxneer/api` itself now exports the new layer only (so far `types.ts` and `wire.ts`). In `apps/web` 229 imports in 224 files name `@oxneer/api/legacy`.
- **Checked:** `typecheck` and `lint` pass (no error), `npx jest` in `apps/web` passes (73 tests), the api package's tests pass (193). The staged diff is eleven renames without a changed line, the two index files, `exports` in `package.json`, and one changed import line per place. The dev server compiles `/login`, `/` and `/admin/users` with the moved modules, and `/login` opens in the browser with no console error.

### T00-06 Client: CSRF, time zone, Problem, cookies

- **Status:** done (2026-12-24)
- **Sources:** ui-status S9.1 to S9.4, part 1 S3 and S6; csrf document part 1; guide, "Request conventions" and "Errors"; BF-00-08, BF-00-18.
- **Files:** `packages/api/src/{client.ts,problem.ts,cookies.ts}`, `packages/api/src/__tests__/{client,problem}.test.ts`.
- **Do:** `createApiClient` with the three middlewares of the design. `ApiProblem` with `is(...)`, `violations` (through `fieldOf`), and the typed list of codes the UI acts on.
- **Done when:** unit tests cover: token read from the cookie, token fetched when absent, one retry on `csrf-token-invalid`, `X-Time-Zone` on every call, a recorded 400 turned into field violations, the two 401 forms. A Node script signs in and changes a record through the client against the running backend.
- **Done:**
  - `client.ts`: `createApiClient({ baseUrl, timeZone?, cookies? })` and the type `Api`. The middlewares are registered as `throwProblems`, `sendTimeZone`, `sendCsrfToken`: openapi-fetch gives an answer to the last one first, so a refused token is replaced and the call repeated before the refusal can become a problem. The design's listing had them the other way round.
  - `problem.ts`: `ApiProblem` (`status`, `code`, `title`, `detail`, `violations`, `is(…)`), `isApiProblem`, `fieldOf`, and `PROBLEM_CODES`, the typed list a track adds a code to when a screen starts to act on it. Two codes are the client's own: `network-error` (no answer came, status 0) and `not-a-problem` (an answer that is no Problem, such as a proxy's error page).
  - `cookies.ts`: `CookieSource` (read one cookie, and the `fetch` that keeps them), `browserCookies` (the default) and `CookieJar` for Node.
  - **Tests against the running backend** are a second Jest project: `npm run test:live -w @oxneer/api` runs `src/__live__/*.test.ts`; `npm test` runs only the ones that need no backend. `__live__/backend.ts` gives a live test its session, a unique name, and the seeded administrator. That password is not in this repo: it comes from `OXNEER_ADMIN_PASSWORD`, or is read from `../oxneer/.claude/CLAUDE.md`.
- **Checked:** `npm test -w @oxneer/api`: 218 tests pass (25 new: 12 for problems, 13 for the client; 190 recorded answers). Each of eight behaviours of the client was broken alone (no retry, no token fetched, a token on reads, no time zone, problems not thrown, any 403 repeated, the token request not shared, a network error not wrapped) and the unit tests failed every time. `npm run test:live -w @oxneer/api`: 10 tests pass against the backend: the 401 of no session and of a wrong password; sign-in by form post; the session read with `X-Time-Zone: Asia/Tokyo` echoed; a user created (201 with its `id`), changed with its `ETag`, refused with the old one (409 `resource-changed`), refused for a bad mobile number (400 with the violation on `mobileNo`); a change sent with a token that is not the cookie's, refused by the backend, repeated by the client and saved; sign-out. `typecheck`, `lint` and `api:check` pass.
- **Found on the way:**
  - Two answers were recorded for the tests and added to `openapi/answers`: a call without a session (`189`), and a change without a token (`190`). The second sets a new token cookie when the browser has none; the design's table says that answer sets no cookie, which holds only when one is there.
  - **A form body must name its encoding.** openapi-fetch sends `application/x-www-form-urlencoded` only when a check of the headers holds (`headers.get instanceof Function`), and inside Jest it does not, so the sign-in went out as JSON and was refused as "Bad credentials". The sign-in passes `bodySerializer` itself (`__live__/backend.ts` now, `session.ts` from T00-07), which is right everywhere.

### T00-07 Versioned reads and writes; first endpoint functions

- **Status:** done (2026-12-24)
- **Sources:** ui-status part 1 S2; guide, "Request conventions" (`ETag`, `If-Match`); UI-CHANGES 2026-12-24 (`If-Match` on users).
- **Files:** `packages/api/src/{versioned.ts,session.ts,users.ts,auctions.ts,index.ts}`, tests beside them.
- **Do:** `Versioned<T>`, `Written`, `versioned()`, `written()`. Functions: sign in, sign out, read the session; users list, read, create, change, delete, reset password, availability; auctions list, read, needs-attention.
- **Done when:** a test against the running backend reads a user, changes it with its ETag, and gets `resource-changed` as an `ApiProblem` for the stale ETag.
- **Done:** all exported from `@oxneer/api`.
  - `versioned.ts`: `Versioned<T>`, `Written`, `versioned()`, `written()`, and `dataOf()` for a read without a version. A versioned read that answers no `ETag` throws, so a form can never be opened without the version it must send back.
  - `session.ts`: `signIn`, `signOut`, `getSession`; types `SessionInfo`, `SignInAnswer`, `Credentials`.
  - `users.ts`: `listUsers`, `getUser`, `createUser`, `updateUser`, `deleteUser`, `resetUserPassword`, `isUserAvailable`; types `User`, `UserCreation`, `UserChange`, `UserQuery`; `USER_SORT_PROPERTIES`.
  - `auctions.ts`: `listAuctions(api, query, parts)`, `getAuction(api, id, parts = ['*'])`, `listAuctionsNeedingAttention`; types `AuctionQuery`, `AuctionPart`, `AuctionAttention`. A query type is the operation's own (`operations['get-all-users']['parameters']['query']`), so a filter the backend does not take does not compile.
- **Checked:** `npm test -w @oxneer/api`: 239 tests pass (21 new: 6 for `versioned`, 15 for the endpoint functions on recorded answers: path, query, `x-expand`, `If-Match`, form body, what is given back). `npm run test:live -w @oxneer/api`: 22 tests pass against the backend, the task's own among them: a user is read, changed with its `ETag` (the answer carries the next one, and the read shows the change), and the first `ETag` is then refused as an `ApiProblem` with 409 `resource-changed`. Also live: a second change with the `ETag` the first one answered; availability before and after the create; the list by phrase and sort; `invalid-sort-property` for `createdAt`; password reset; delete, after which the read is a 404; the auction list, the needs-attention list, and `auction-not-found`. `typecheck` and `lint` pass.
- **Found on the way:**
  - A user without a role has no `roles` property at all, also with `x-expand: roles` (not an empty list); the same holds for `permissions`. The type says so (`roles?: … | null`); the Users list must read it as "none".
  - `x-expand` is read the same as `roles,permissions` and as `roles, permissions` (how `fetch` joins a header given as a list).
  - The live test files must run one after another (`--runInBand`, set in the script): each signs in as the seeded administrator, and a second sign-in ends the first session. Run together they fail with "Session expired".

### T00-08 Display helpers for wire values

- **Status:** done (2026-12-24)
- **Sources:** ui-status part 1 S6; guide, "Time and zones", "Money"; brief section 5.
- **Files:** `apps/web/src/lib/format/{money.ts,time.ts,duration.ts,page.ts}` with tests; delete what they replace in `components/common/admin/format.ts` once nothing uses it.
- **Do:** money by the currency's decimals and the auction's rounding; a time in the viewer's zone and, where it differs, in the auction's zone; ISO-8601 durations to words and back; page helpers.
- **Done when:** unit tests pass, with cases from the recorded answers.
- **Done:** `apps/web/src/lib/format` (import from `@/lib/format`), pure functions without React:
  - `money.ts`: `formatMoney(amount, currency)` ("₹10,300.00", rupees grouped the Indian way), `currencyDecimals`, `currencySymbol`, `fitsCurrency` (no more decimals than the currency has, for an input, before the backend's `offer-price-too-precise`), `roundMoney(amount, currency, mode)` for the four modes, `ROUNDING_MODES` and `isRoundingMode` (the wire has the mode as a plain string).
  - `time.ts`: `formatDateTime(instant, timeZone)` ("20 Dec 2026, 11:30 AM IST"), `formatDate`, `formatTimeOfDay`, `showSameClock`, `formatAuctionTime(instant, viewerZone, auctionZone)` (null when the viewer's clock already shows the same), `deviceTimeZone`. The zone is always an argument, so the server's render and the browser's cannot differ by accident; T00-13's `DateTime` gives it.
  - `duration.ts`: `durationToSeconds`, `formatDuration` ("1 hour 30 minutes"; `PT72H` reads "3 days"), `toDurationInput` and `toDuration` for a form's number and unit.
  - `page.ts`: `toPageQuery` (page, size, `sort` as `username,asc`), `tablePagingOf` (what `DataTable` takes with `manualPagination`), `rowRangeOf`, `pageIndexWithin` (the page to show after a row was removed).
  - `@oxneer/api/testing` (new export of the api package, for tests only): `recordedAnswer`, `recordedAnswerFiles`, `responseOf`, `FakeBackend`, `clientAnswering`. A test in `apps/web` reads the recorded answers through it.
  - `components/common/admin/format.ts` is **not** deleted: 29 files of screens that belong to other tracks import it (`resolveStr` 144 times, `formatDateTime` 58, `formatMoney` 56). Its header now points to `@/lib/format`. A track replaces the imports of the screens it rebuilds; T00-90 deletes the file once nothing imports it.
- **Checked:** `npx jest src/lib/format` in `apps/web`: 109 tests pass. From recorded answers: the opening price, start time, currency, zone and rounding mode of the recorded LIVE auction; every duration found in the 193 answers is read, shown and written back with the same length; the users list's page. Three answers were recorded from the running backend for this (`191` rounding modes, `192` currencies, `193` time zones) and pass the contract test: `roundMoney` gives the backend's own twelve examples (three per mode), `currencyDecimals` and `currencySymbol` what the backend names for INR and USD, and each of the four zones an auction can have shows the clock of the offset the backend names. `npm test -w @oxneer/api`: 242 pass. `typecheck`, `lint`, `api:check` pass. No screen changed, so there was nothing to open in the browser.
- **Found on the way:**
  - `auction.settings.currency`, `timeZone` and `roundingMode` were optional in the types although every auction has them. Added to the overlay's `ALWAYS_SENT` (BF-00-15, extended); the type test fails without the entry.
  - `Asia/Singapore` has no short name in the browser's data for `en-IN`: it is shown as "GMT+8" (Kolkata "IST", Dubai "GST", UTC "UTC").
  - Not written, because the task does not ask for it and no screen of this track needs it: turning the value of a date-and-time input into a time with an offset in the **auction's** zone. `new Date(value).toISOString()` does it for the viewer's zone. Track 20 (the schedule step) decides whether the schedule is entered in the auction's zone, and adds the helper to `time.ts` through "Shared changes needed".

### T00-09 Server state: provider, polling, problem routing, versioned edit

- **Status:** done (2026-12-24)
- **Sources:** ui-status part 1 S2, S5; guide, "Keeping data fresh"; offers.md, "Polling while live"; design, "How a screen reads, changes and polls".
- **Files:** `apps/web/package.json` (`@tanstack/react-query`, `react-hook-form`, `zod`, `@hookform/resolvers`), `apps/web/src/app/providers.tsx` and the root layout, `apps/web/src/lib/{api.ts,query-client.ts,polling.ts,problem-routing.ts}`, `apps/web/src/hooks/useVersionedEdit.ts`, tests.
- **Do:** as designed. The polling table holds every interval of the guide, also those later tracks use.
- **Done when:** unit tests cover each interval function and the held-version rule (own save advances it, a refetch does not, a reload does).
- **Done:**
  - Installed in `apps/web`: `@tanstack/react-query` 5, `react-hook-form` 7, `zod` 4, `@hookform/resolvers` 7.
  - `lib/api.ts`: `api`, the app's one client (`NEXT_PUBLIC_API_URL`, else `http://localhost:8090`).
  - `lib/polling.ts`: the table `POLL` (eleven intervals of the guide and of offers.md) and the functions `auctionListInterval(page)`, `auctionViewInterval(auction, now)`, `openOffersInterval(closesAt, now)`, `paymentInterval(waitingSince, now)`.
  - `lib/problem-routing.ts`: `routeProblem(error, routes, handledByTheCall)`, `isRoutedProblem`, the interface `ProblemRoutes` (one function per row of the design's table).
  - `lib/query-client.ts`: `createQueryClient` (routes the problem of every failed read and change; a read that got no answer is tried twice more, an answered one never, a change never), `browserProblemRoutes` (what each route does in the browser), `SESSION_KEY`, `takeSignInNotice`.
  - `app/providers.tsx` (`Providers`, in the root layout) gives the app the query client.
  - `hooks/useVersionedEdit.ts`: as designed, with the four differences below.
  - Three files of later tasks exist already, each with only what this task needs; their tasks complete them: `lib/routes.ts` (`ROUTES.signIn`, `ROUTES.changePassword`, `signInUrl`, `isPathOfThisSite`; T00-10), `lib/forms/show-on-fields.ts` (T00-12), `lib/auction/status.ts` (`FINAL_STATUSES`, `isFinalStatus`; T00-13).
- **Where it differs from the design's listing** (the rule is the design's; these make it hold):
  1. **A call opts out of the routing by `meta: { handles: [codes] }`.** The session read is how the app learns that nobody is signed in, so it must get that 401 itself and not be sent to sign-in. TanStack Query 5 has no default `onError` for a query, so the routing sits on the query cache and the mutation cache.
  2. **The hook holds the form's values and the version, not the record.** The listing's `applyValues(held.data, values)` would need a second mapping, from values back to a record, from every form; nothing needs the record after the form is filled.
  3. **The form's own save does not look like a change elsewhere.** After a save the cache shows the old version until the next read ends. The listing's `!save.isPending` does not cover that moment, so "changed elsewhere" would flash after every save. The hook remembers the version its save replaced and does not count it.
  4. **A reload always begins a new read.** A background read begun before the other person's change may still be on its way; taking its answer would fill the form with the old record and the old version again. The first version of the hook did that, and a test caught it.
  - `changed` (the second argument of `save`) names the top-level fields whose value differs from the held one, compared by content. A form in which nothing differs is not sent (the backend answers an empty change with 400).
  - A session that ended leaves its reason for the sign-in page in the tab's `sessionStorage`, not in the address. The page to come back to is the parameter `callbackUrl`, and only a path of this site is taken (`//host` and `/\host` are refused).
- **Checked:** `npx jest` in `apps/web`: 266 tests pass, 84 of them new. Each interval function has its cases (list: no answer yet, mixed, one live, all final, empty; view: live, final, published long before and in the last minute before the start; offers: 61 s and 60 s before the close; payment: until two minutes, then stop), on recorded auctions. Problem routing: each of the five rows on recorded problems, what is left to the screen, and the opt-out. The held-version rule, in the hook rendered with a stand-in backend that counts versions: the own save advances it (the second save sends `"2"`); a background read does not (the save of the stale form sends `"1"`, is refused, the other person's change stays) and does not refill the form; a reload does (the next save sends `"2"`). Also: "changed elsewhere" told, not told for the own save while the next read is held back, told again for a change after it; the conflict and both ways out of it; violations at their fields; a routed problem said once. Nine behaviours of the hook were broken one at a time and the tests failed every time. `typecheck` and `lint` pass. In the browser: `/login` and `/` load with the provider in the root layout, no error or warning in the console. No screen uses the client yet; T00-10 is the first.
- **Found on the way:** TanStack Query tells its observers on the next timer tick, so a test of a hook must let one pass before it reads the hook's state (`settle()` in the hook's test).

### T00-10 Session and `/sign-in`

- **Status:** done (2026-12-24)
- **Sources:** ui-status S9.1, S9.2, S1.1 (the mobile gate goes), S7.2 (a password change ends the session); csrf document part 2 (the file-by-file list); guide, "Signing in and the session".
- **Files:** `apps/web/src/app/(auth)/sign-in/**` (moved from `login`; a minimal password form here, track 10 completes it), `apps/web/src/lib/routes.ts`, `apps/web/src/queries/session.ts`, `apps/web/src/hooks/useSession.ts`, every file that links to `/login`, `store/authStore.ts` and `lib/auth-session.ts` (deleted), `nginx/default.conf` if it names `/login`.
- **Do:** the session is the `me` query. Sign in by form post, sign out by `POST /logout`. The two 401s and the password-change 403 are routed as designed. `callbackUrl` is accepted only as a path of this site.
- **Done when:** in the browser: sign in as the seed admin at `/sign-in`; `/login` is not a page; sign in as the same user in a second browser, and the first lands on `/sign-in` with the backend's reason at its next call; sign out works.
- **Done:**
  - `app/(auth)/sign-in/` (moved from `login` with `git mv`): `page.tsx`, `_components/SignInForm.tsx` (username and password, react-hook-form with zod, `FormField`), `_hooks/useSignIn.ts`. The form shows the backend's sentence for a refused sign-in, shows once why the last session ended, and sends someone already signed in on their way.
  - `queries/session.ts`: `sessionQueries.me()`, the one read of who is signed in. A visitor's 401 (`insufficient-authentication-exception`) is the answer "nobody"; the 401 of a session that ended (`unauthorized`) is thrown and routed.
  - `hooks/useSession.ts`: `useSession()` (`user`, `isSignedIn`, `isLoading`, `isError`, `refresh`) and `useSignOut(then)` (`POST /logout`; a session that is already gone counts as signed out; `hasSignedOut` keeps a guard from sending the person elsewhere).
  - `lib/routes.ts`: `ROUTES`, `CALLBACK_PARAM`, `signInUrl`, `isPathOfThisSite`, `afterSignInPath(user, callbackUrl)` (password change first; then the page asked for, if it is a path of this site; then `/admin` for the superadmin and `/` for everyone else). Nobody is sent to `/verify` any more (S1.1).
  - `lib/query-client.ts`: `forgetUser(client)` (the session becomes "nobody", everything read for the user is dropped), used by sign-in, sign-out and the session-ended route.
  - `lib/permissions.ts` exists with `isSuperadmin(user)` only; T00-11 completes it. The admin layout's gate is still "superadmin only" until then.
  - `store/authStore.ts` and `lib/auth-session.ts` are deleted. Their 19 users read the session from `useSession`: the admin layout, sidebar, top bar and user menu, the public header, navbar and footer, the invitation pages, the two listing forms, and track 10's screens (`change-password`, `verify`, `oidc-auth`, `profile`), which keep their look and their legacy calls.
  - Every link to the page `/login` now names `/sign-in`, also in the legacy client. `nginx/default.conf` does not name it. The calls `POST /login` and `POST /logout` keep their names.
- **Checked, in the browser against the real backend** (Edge, driven by Playwright; two separate browser contexts as the two browsers): 17 of 17.
  - A visitor to `/admin/users` lands on `/sign-in?callbackUrl=%2Fadmin%2Fusers`; the seed administrator signs in there and lands on `/admin/users`. Without a page asked for, on `/admin`.
  - Empty fields are asked for before any call. A refused sign-in shows "Bad credentials".
  - The same user signs in from a second browser; the first, at its next call, lands on `/sign-in` with "Session expired: you signed in from another device or browser, or your account was changed", keeps the page to return to, and no longer shows the reason after a reload.
  - Sign out lands on `/sign-in`; `/admin/users` then asks to sign in again.
  - Phone width (390): nothing overflows. Dark and light looked at in screenshots. The keyboard goes username, password, show password, sign in. No console error or warning in any of the three browsers (the browser's own line for a 401 answer left out).
  - `/login` shows no sign-in form. It is answered by the catch-all of the invitation links ("Invalid link", status 200), as every unknown address is; see "Found on the way".
  - The other converted pages were opened as a visitor and as the administrator (`/signup`, `/profile`, `/change-password`, `/verify`, `/admin`, `/admin/listings/new`): each lands where it did before and none has an error of its own.
- **Checked otherwise:** `npx jest` in `apps/web`: 292 tests pass, 26 of them new (`afterSignInPath`, `useSession`, `useSignOut`, `SignInForm` in strict mode on recorded answers). `npm test -w @oxneer/api`: 242 pass. `npm run typecheck` and `npm run lint` pass (no error; no new warning). `check-ui-rules.js` on the new and changed screens: 0 violations.
- **Not checked in the browser:** the route of the password-change 403 and the sign-in of a user with a mailed password. Both need a user whose password came by mail; the unit tests cover them, and track 10 checks them with the mail helper of T00-19.
- **Found on the way:**
  - **Two defects the browser found, both fixed with a test that fails without the fix.** (1) React runs an effect twice in development; the second run found no reason in `sessionStorage` and wiped the one the first run had taken, so the reason never showed. The form's tests now run in `StrictMode`. (2) After a sign-out the admin layout's guard saw "nobody is signed in" and replaced `/sign-in` with `/sign-in?callbackUrl=…`.
  - **Until track 10, the sign-in page has only the password form.** Sign-in by one-time code, by Google, and "forgot password" were on the old form (`components/auth/LoginForm.tsx`); that file compiles and is no longer shown. `/oidc-auth` still works when opened by the backend.
  - **`.next/types` held route types of an old build** (2026-11-23) that still named the login page, so `tsc` failed. `npx next typegen` in `apps/web` writes them again. The folder is not in git.
  - **The legacy client decided "session expired" or "not signed in" by the store in `localStorage`.** It now decides by the backend's code (`unauthorized`). Its wording is unchanged.
  - **`e2e/session-expiry.spec.ts` cannot pass any more:** it is a mocked spec that put the old store into `localStorage`. T00-19 deletes it; only its `/login` became `/sign-in`.
  - **Not of this track, already in ui-status:** a visitor's start page is sent to `/sign-in` after 1.5 s, because the page still calls `GET /auctions/public` (now `/auctions/visible`, part J) and the legacy client answers every 401 with that redirect. Signed in, the same call is a 404. The profile's `GET /master/banks/` is a 404 as well.
  - **Read in the code, not tried:** the legacy axios client sets the names of the CSRF cookie and header but not `withXSRFToken`, and axios sends the header to another origin only with it. If so, every legacy write from `localhost:3000` to `localhost:8090` is refused with 403 until its screen moves to the new client.
  - **Every unknown address is a page** (the catch-all `(main)/[...slug]` of the invitation links answers it with "Invalid link" and status 200). A real 404 needs the catch-all to call `notFound()` for a path it does not know; that page belongs to track 40.
  - The avatar takes a name that is `null` (the backend leaves out or nulls a name it does not have).

### T00-11 Permissions

- **Status:** done (2026-12-24)
- **Sources:** ui-status part 1 S4, S1.3, A1; guide, "Permissions"; design, "How a permission hides or disables an action".
- **Files:** `apps/web/src/lib/permissions.ts` with a test against `GET /permissions`, `apps/web/src/components/common/admin/{Can.tsx,ActionMenuItem.tsx,NoAccess.tsx}`, `components/admin/nav-config.ts`, `app/(admin)/layout.tsx`, `app/(admin)/admin/page.tsx` only as far as the landing redirect (the page itself is track 50).
- **Done when:** in the browser: a user with the role `auctions.admin` enters `/admin`, sees Auctions and no Users entry, and gets `NoAccess` at `/admin/users`; the seed admin sees everything; a participant is sent away from `/admin`.
- **Done:**
  - `lib/permissions.ts`: `P` (all 87 names of `GET /permissions`, by the thing they are about), the type `Permission`, `can` and `canAny` (the superadmin and a system user pass every check), `viewerOf(user)` with `can`, `canAny`, `username` and `canGiveAccess` (roles and permissions are given only by who holds everything; `security.users.update.roles-permissions` opens nothing), the type `ActionState`, and `AREA_OPENED_BY` with `canOpenArea` and `canEnterAdmin`.
  - `useSession()` also gives `viewer` and `can`.
  - `components/common/admin/Can.tsx` (one permission or any of several, with an optional fallback), `ActionMenuItem.tsx` (one `ActionState` in a menu), `NoAccess.tsx`.
  - `components/admin/nav-config.ts`: every entry names its area; `navEntriesFor(viewer)` (no entry the viewer may not open, no empty group), `navItemOfPath`, `firstNavItemFor`. `components/admin/admin-access.ts`: `adminAccess(viewer, pathname)` is `open`, `none` (sent away) or `no-access` (with a page to go to instead).
  - The admin layout uses it: the sidebar and the phone drawer show the viewer's entries, a page of a closed area shows `NoAccess` in place of the screen (the screen is not rendered, so it makes no call), and someone the admin has nothing for is sent to `/`.
  - `/admin` goes to the first area the person may open (it was always `/admin/users`). After a sign-in, everyone who may enter the admin starts there, not only the superadmin.
- **The rule for what opens an area** is under "Questions for the user" above, because the design's "a permission per entry" did not fit: the backend gives an auctioneer the read permissions of four other areas. It is the one decision of this task that is mine.
- **A disabled action stays reachable.** `ActionMenuItem` sets `aria-disabled`, not `disabled`: a disabled Radix item takes neither focus nor pointer, so its reason could not be read by keyboard or on a phone. The reason shows as a tooltip on hover and focus and on a tap (which leaves the menu open), and is part of the item's spoken name.
- **Checked, in the browser against the real backend** (Edge by Playwright; three real users: the seed administrator, an auctioneer made by him with the role `auctions.admin`, a participant who registered): 19 of 19.
  - The auctioneer signs in, lands on `/admin/auctions`, sees one entry, Auctions. At `/admin/users` and `/admin/users/new`: "You don't have access to Users", no call for the users list, and "Go to Auctions" leads there. `/admin` lands on `/admin/auctions`. The phone drawer shows the same entry; nothing overflows at 390; dark and light looked at in screenshots.
  - The seed administrator sees all 13 entries.
  - The participant signs in, lands on `/`, and is sent to `/` from `/admin`, `/admin/auctions` and `/admin/users`.
  - No console error or warning of these pages' own (the browser's lines for refused calls of other tracks' screens left out).
  - `GET /permissions` answers today what the tests ran on: the same 87 names and `implied` lists.
- **Checked otherwise:** `npx jest` in `apps/web`: 362 tests pass, 70 of them new. Each of 15 rules was broken once and a test noticed (the superadmin passing, the three rules of `AREA_OPENED_BY`, a wrong name, the address match, an empty group, sub-entries, the gate, `Can` with several, a disabled action closing the menu, the start page). `npm run typecheck`, `npm run lint` (no error, no new warning), `check-ui-rules.js`: 0 violations.
- **Not checked in the browser:** `Can` and `ActionMenuItem`. No screen uses them yet; their component tests run on the real Radix menu and tooltip. T00-24 checks them on the Users list ("the viewer's own row shows delete disabled with its reason").
- **Found on the way:**
  - **`GET /permissions` lists 87 permissions to an auctioneer and 88 to the superadmin:** the one more is `platform.system`. `platform.superadmin` and `platform.user` are listed to nobody. The design's "88 today" was the superadmin's count; the recorded answer (`168-permissions.json`) is an auctioneer's. `P` holds the 87; the two that hold everything are not in it.
  - A user made by an administrator signs in only after the email is verified and must then change the mailed password; the new password is 6 to 12 characters.
  - The user menu calls everyone in the admin "Administrator". Track 50 owns the top bar's wording.
  - Not of this track: the auction list asks `GET /auctions?statuses=COMPLETED&statuses=AWARDED` and gets 400 (old status names; track 30).

### T00-12 Errors on screen

- **Status:** done (2026-12-24)
- **Sources:** ui-status part 1 S3, S9.3; guide, "Errors"; brief section 5.
- **Files:** `apps/web/src/components/common/admin/{ProblemState.tsx,ConflictDialog.tsx,ChangedElsewhereNotice.tsx}`, `apps/web/src/lib/forms/show-on-fields.ts`, tests; `lib/api-errors.ts` stays until its 47 users are converted (T00-90 deletes it).
- **Done when:** each component is seen in the browser in dark and light, at desktop and phone width; `showOnFields` has unit tests with recorded violations, nested paths included.
- **Done:**
  - `components/common/admin/ProblemState.tsx`: in place of a page's or a list's content when its read failed. By the answer's status: not found (the way back, no "Try again"), a missing permission (`NoAccess`, never the backend's "Access Denied"), a 403 with a code of the backend's own (its `detail`), no connection, 503 ("Try again in a moment"), a server fault (no technical text; the `code` for the bug report), and any other refusal with the backend's `detail`. A fault of the page itself (no `ApiProblem`) shows no technical text either. Props: `problem`, `what`, `onRetry?`, `back?`.
  - `ConflictDialog.tsx`: after a save refused with `resource-changed`. "Reload and keep my changes" (where the keyboard starts) or "Discard my changes"; it closes by one of the two only, and both are disabled while the reload runs.
  - `ChangedElsewhereNotice.tsx`: above a form whose record changed while it was open.
  - `lib/forms/show-on-fields.ts`, completed: every message of a field that broke two rules (joined with " · ", a repeated one once), nested paths and places in a list, the form's own name for a property (`fieldOf`), the cursor into the first field, and the violations without a field given back.
- **Where it differs from the design's listing:** `ChangedElsewhereNotice` takes `onReloadKeepingMine` besides `onReload`. The listing's one "Reload" would drop what the person typed without asking. A form passes it while it holds unsaved changes (`edit.isDirty ? edit.reloadKeepingTyped : undefined`), and the notice then offers "Reload and keep my changes" and "Discard my changes".
- **Checked, in the browser against the real backend** (Edge by Playwright): 18 of 18, run twice. No screen uses the components yet, so a temporary page (`/admin/zz-preview`, deleted again, never committed) fed them with real answers and ran a real edit through `useVersionedEdit`:
  - `GET /users/ffffffffffffffffffffffff`: "This user was not found". A client pointed at a closed port: "The server could not be reached". `GET /users?sort=nope,asc`: "This list could not be loaded" with "Invalid sort property: nope, allowed values are username, emailId, firstName, lastName". As the auctioneer, `GET /scheduler/config`: "You don't have access to this scheduler", and the problem routing's "You don't have permission for this" once.
  - A participant's last name saved as "K2": the backend's message appears beside the field (and is a regular expression: BF-00-21).
  - The same user changed through a second read and write: the notice appears and the form is not refilled. Typing switches it to the keep-or-discard form. A save: 409, the dialog, nothing saved. Escape does not close it. "Reload and keep my changes": the other's first name is in, the typed last name is kept, the next save goes through, and the backend holds both. Again with "Discard my changes": the form shows the backend's record.
  - Each component in dark and light, at 1440 and 390 wide: 28 screenshots looked at; nothing overflows at 390; no console error or warning.
- **Checked otherwise:** `npx jest` in `apps/web`: 388 tests pass, 26 of them new, on recorded refusals (`178-user-patch-invalid`, `022-create-auction-invalid`, `081`, `148`, `182`). 14 rules were broken once each: 13 were noticed, and the fourteenth showed that turning `units[2].name` into `units.2.name` was not needed (react-hook-form reads both), so that code is gone. `npm run typecheck`, `npm run lint` (no error, no new warning), `check-ui-rules.js`: 0 violations.
- **Found on the way:**
  - **BF-00-21:** a pattern violation's message is the regular expression.
  - On a phone the footer of an alert dialog stacks its buttons without a gap unless one of them is the primitive's own Cancel; `ConflictDialog` sets the gap itself.
  - The warning colour as text on its own tint fails contrast in the light theme (`design/contrast.md`), so both components write their text in the foreground colour and use the warning colour for the border and the icon only.
  - `lib/api-errors.ts` stays for its 47 users, as the task says.

### T00-13 Shared auction display

- **Status:** done (2026-12-24); the check owed at T00-21 is paid (below)
- **Sources:** ui-status part 1 S1, S6, A.5, A.7; guide, "Statuses and who sees what"; brief, "Statuses of an auction".
- **Files:** `apps/web/src/lib/auction/status.ts` (the ten statuses, final ones, what each `details` holds) with tests, `components/common/admin/AuctionStatusBadge.tsx`, `components/common/{DateTime.tsx,Countdown.tsx,Money.tsx}`.
- **Done when:** a page of the ten seeded auctions (T00-21; until then the recorded answers in a test) shows ten correct badges; the countdown runs to `closesAt`.
- **Done:**
  - `lib/auction/status.ts`: the ten statuses in order (`AUCTION_STATUSES`), the final ones, `statusNameOf` and `statusLabelOf` (the backend's own word), `statusDetailsOf` (what each status carries, typed per status: the confirmation deadline and `onLapse` of CLOSED, the winner's own participant id, cause and reason of CANCELLED and FAILED, the missed step of UNFULFILLED) and `causeInWords`. Every detail can be missing, because the backend leaves out what the viewer may not read; a cause this version does not know is read as missing, never as a known one.
  - `components/common/admin/AuctionStatusBadge.tsx`: `AuctionStatusBadge` takes the `status` object of any view. "Completed" is gone. The look, by DESIGN.md's tones: Draft muted; Scheduled and Published info; Live success with a pulsing icon; **Closed warning** (no ending: the award waits for the auctioneer); Awarded and Settled success; Cancelled and Unfulfilled destructive; **Failed quiet (outline)**. Ten different icons tell statuses of one tone apart. Closed, Settled, Failed and Unfulfilled had no look before; the brief says "design them", so these four are a choice of this task: one line per status in `STATUS_LOOK` changes it.
  - `components/common/{DateTime,Countdown,Money}.tsx`. `DateTime`: the viewer's zone, and with `auctionZone` both times where the clocks differ, each kept whole so a phone breaks the line between them. `Countdown`: to the instant of the last answer (it follows a close that a soft close moved), once a second, against the server's clock where `clockOffsetMs` is given. `Money`: the currency's own decimals, a dash for a price the viewer may not read.
  - `lib/format`: `formatTimeLeft` moved here from `components/common/admin/format.ts` (which now only passes it on to its users), and `serverClockOffset(serverTime, receivedAt)` for the guide's rule "count down with server time".
- **Files beyond the task's list:** `hooks/useViewerTimeZone.ts` (the device's zone, safe to render on the server).
- **Kept for the screens on the legacy client:** `StatusBadge({ value })` in the same file, for the admin auction list and card, the participant's action panel and the public card. It now knows the ten statuses too. Tracks 20 and 40 move those screens to `AuctionStatusBadge`; T00-90 deletes `StatusBadge` and the passed-on `formatTimeLeft`.
- **Not done here:** ui-status A.5's tabs and A.7 (the list counts down to `schedule.endTime`) are the list's own: T00-25 and track 20. The pieces they need are these.
- **Checked:** `npx jest` in `apps/web`: 470 tests pass, 82 of them new. Ten recorded auctions, one per status, show ten badges with the right word, tone and icon; `statusDetailsOf` is run on the recorded statuses as the auctioneer, the winner, another participant and a visitor read them; the countdown runs to the recorded live auction's `closesAt` second by second, says "Ended", follows a moved close, and counts against the server's clock for a device that is behind or ahead. 26 rules broken once each: 25 noticed; the last is the icon's `aria-hidden`, which lucide sets by itself. `npm run typecheck`, `npm run lint` (no error, no new warning), `check-ui-rules.js` (nothing in these files).
- **Looked at in the browser, not checked against the backend:** the dev database holds no auction before T00-21, so a temporary page (deleted again, never committed) showed the components with fixed values in Edge: 17 of 17. Ten badges in two sizes, dark and light, at 1440 and 390 wide; the countdown moving and reaching its end; a viewer in India and one in Dubai (one time, and both times); nothing overflows at 390; no console error or warning, hydration included. **Owed at T00-21:** the page of the ten seeded auctions, and the countdown to a real live auction's `closesAt`.
- **Paid at T00-21, in the browser against the real backend** (Edge, signed in as the demo auctioneer, on a temporary page that is deleted again): 26 of 26. For each of the ten seeded auctions the badge shows the status and the word the backend answers, in both sizes; FAILED reads "No offers were made" and CANCELLED "Cancelled by the auctioneer" from the real `details`; the countdown of a live auction with 55 minutes left went down three seconds in three seconds and stood within a second of the backend's `closesAt`; the opening price reads `₹10,000.00`, a start `31 Dec 2026, 7:34 PM IST`; nothing is wider than the screen at 1440 and 390 in both themes; no console message, no refused call.
- **Added in T00-15:** the fifth cause of a failed auction, `NO_SECOND_OFFER` (BF-00-26: the guide's table of statuses leaves it out).
- **Found on the way:**
  - A page rendered on the server writes a time in UTC (named as such) until the browser takes over, because the server does not know the viewer's zone. Today's screens read their data in the browser, so nobody sees it.
  - The warning pill (Closed) is below the contrast target in the light theme, as DESIGN.md already says of every tinted pill (`design/contrast.md`: 2.68). It is the shared `Pill`'s, not changed here.

### T00-14 Files on an address

- **Status:** done (2026-12-24)
- **Sources:** UI-CHANGES 2026-12-24 (pictures as addresses, 100 KB and 300 KB); ui-status B1.7, B4.4, A10.1 (the calls; their screens belong to tracks 20 and 50); setup.md, "Files of the auction and of its workflow".
- **Files:** `packages/api/src/files.ts`, `apps/web/src/components/common/files/{FileUpload.tsx,FileList.tsx,Picture.tsx}`, `apps/web/src/lib/files/shrink-image.ts`, tests.
- **Do:** first record real answers of one multipart upload, a list, a download and a delete, and add them to the contract test. Then the generic functions (address in, id out) and the components.
- **Done when:** in the browser a file is uploaded to a draft auction, listed, downloaded and deleted; a file over the limit shows the backend's sentence by its `code`.
- **Done:**
  - **Recorded first:** 12 real answers on a draft auction, `194` to `205` in `packages/api/openapi/answers`: three uploads (a picture, a picture as a document, a PDF), the list, one file, the download, the 413 and the 415, a delete, the 404 after it, and an upload and a read at the workflow's place. The contract test holds all of them against the document; for a download, whose bytes are not kept, it checks that the document names a binary answer.
  - `packages/api/src/files.ts`: a place is the address its calls start with (`filesOfAuction`, `workflowFilesOfAuction`, `filesOfListing`, `propertyFilesOfListing`), and five functions do the same at each: `uploadFile` (one multipart part `file`; `asDocument`), `listFiles`, `getFile`, `deleteFile`, `fileContentAddress`. An upload and a delete give back `{ id, etag }`.
  - `apps/web/src/components/common/files/`: `FileUpload` (button or drop; one or several; "Keep pictures as documents" where offered; each file on its way, and a refused one with the backend's sentence), `FileList` (what the backend read each file as, a small picture, download, delete after a question, skeleton), `Picture` (an address of the API as it comes; the fallback without one and when it answers none).
  - `apps/web/src/lib/files/shrink-image.ts`: `shrinkImage(file, maxBytes)` draws a picture smaller on a canvas until it fits (quality first, then size), with the two limits of UI-CHANGES; `readAsDataUrl` for the request.
- **Files beyond the task's list:** `hooks/useFiles.ts` (`useFileUploads`: the line of uploads; `useFileList`: the list and delete), `queries/files.ts`, `lib/files/uploads.ts` (the line as a reducer, and what to say about a refusal), `lib/files/file-size.ts`; in `packages/api`: three file codes in `PROBLEM_CODES`, `location` and `bytes` on a recorded answer, `__live__/files.live.test.ts`.
- **What the real backend showed:**
  - **An upload or a delete at an auction moves the auction's version** ("1" to "10" over the check) and answers the new one. A form that edits the auction with `If-Match` has to take it: `useFileUploads` and `useFileList` call `onVersion(etag)`. **A listing's version does not move** by an upload, and that answer has no `ETag`. Both are as documented.
  - An auction's list holds its listings' files too (`LISTING_FILE`), which can't be deleted there: the screen says which files are its own (`canDelete`).
  - An auction's list carries no size and no upload time (as documented); a workflow's and a listing's file do. `FileList` shows a size where there is one.
  - Pictures load as an image's source across the two ports with the session's cookie, though the answer is an attachment.
- **Checked, in the browser against the real backend** (Edge by Playwright, signed in as the test auctioneer, on a draft auction made for it through a temporary page that is deleted again and was never committed): 30 of 30.
  - A picture is uploaded, appears in the list as "Picture · image/png" with its small picture loaded, and the backend holds it; the auction's version moved and the screen was told the new one.
  - Two files picked together went over the wire one after another (sent, 201, sent, 201).
  - A picture kept as a document is sent with `document=true` and listed as "Document · image/png".
  - A 1.4 MB picture: "Uploaded file size 1471213B exceeds maximum allowed size 1048576B", no "Try again", nothing stored. A program: "Invalid Media Type application/x-msdownload" and the accepted types under it.
  - The download is the uploaded file byte for byte, under its name. The keyboard reaches the delete button; the question names the file; Cancel deletes nothing; four deletes later the backend holds what it held before, and the version moved again.
  - `shrinkImage` made the 1.4 MB picture an 83 KB JPEG in the browser. Sent as picked, `PATCH /users/me` answers 400 with "The profile picture must be a JPEG, PNG or WebP image of at most 100 KB" on `profilePicture`; the shrunk one is taken, and `Picture` shows it from `/api/v1/users/me/profile-picture?v=…`. Taken away again, the fallback is back.
  - Dark and light at 1440 and 390 wide, looked at; nothing overflows at 390; no console error or warning.
- **Checked otherwise:** `npm run test:live -w @oxneer/api` for the files: 7 of 7 on a listing made and deleted by the run (upload, a misnamed file read by its content, as a document, download byte for byte, 413 with nothing kept, 415, delete and the 404 after it). `npm test -w @oxneer/api`: 271 pass (29 new). `npx jest` in `apps/web`: 561 pass (91 new). 41 rules broken once each: all 41 noticed. `npm run typecheck`, `npm run lint` (no error, no new warning), `check-ui-rules.js`: 0 violations.
- **Not provoked on the real backend, covered by tests only:** the 409 of two changes at the same moment (the file then shows "Try again"; it is never sent again by itself), the 50-file limit, a video sent as a document (no real video was at hand; its refusal is shown by its `detail` like any other).
- **Left for the tracks that own the screens:** `AvatarUpload.tsx` and `CancelChequeUpload.tsx` still take 2 MB and do not shrink (tracks 10 and 50 use `shrinkImage` there); the screens that call the old `/api/v1/blobs` (tracks 20 and 50); a place for a participant's step files and for refund receipts is one function more in `files.ts` (tracks 40 and 50).
- **In the dev database:** the draft auction "Files check …" of the test auctioneer, with two files of its own.
- **Found on the way:** **BF-00-22** (a file's size is a text of bytes), **BF-00-23** (the sentences of the 413 and the 415 are not written for a person), **BF-00-24** (no call gives the accepted types and sizes), **BF-00-25** (the document gives every download as `application/octet-stream`).

### T00-15 Form definitions: the backend's property model

- **Status:** done (2026-12-24); the second half of "Done when" ends with T00-16, T00-17 and tracks 20 and 50 (see "Not yet true")
- **Sources:** ui-status A8.1, A9.4, L.4, B4.9; `ATTRIBUTE_PROTOCOL.md` (grep its headings); participant.md, "The form: GET form and answers".
- **Files:** `apps/web/src/components/common/attributes/protocol.ts` and its tests.
- **Do:** first record a real form definition and a catalogue definition (create them through the API). Then `protocol.ts` reads the backend's model (`GROUP`, `LIST`, `FILE`, `ADDRESS` and the simple kinds) and nothing else.
- **Done when:** unit tests read the recorded definitions; no code refers to `SIMPLE_PROPERTY`, `COMPOSITE_PROPERTY`, `COMPLEX_PROPERTY` or `LIST_PROPERTY`.
- **Done:**
  - **Recorded first:** 13 real answers, `206` to `219` in `packages/api/openapi/answers` (no `209`): the data types and the rules a `STRING` and a `LIST` may have; a catalogue "Mobile phones" and a form "Dealer details" made through the API, each with every kind of property (text, numbers, yes/no, a choice, dates, a file, an address, coordinates, a group with a group inside, a list of texts, a list of groups), read as the type and as its revision; three refusals (a `GROUP` without `properties`, a `LIST` without `items`, a rule that does not suit its data type); the 404 of a revision that is not there. The contract test holds all of them against the corrected document.
  - `apps/web/src/lib/attributes/definition.ts` reads a definition in the backend's model and converts nothing: `dataTypeOf`, `kindOf` (eleven kinds of input over the 26 data types; the table is checked by the compiler against the generated type and by a test against the recorded list), `shapeOf` (`VALUE`, `GROUP`, `LIST`), `isGroup`, `isList`, `propertiesOf`, `itemOf`, `rulesOf`, `ruleOf(definition, 'SIZE')` (typed by the rule's name), `isRequired`, `optionsOf`.
  - `apps/web/src/lib/attributes/protocol.ts`: each key now says the shapes it applies to (`appliesTo: PropertyShape[]`) in place of the four old types; `keyAppliesTo`, `resolveAttrs` and `inactiveReason` take a shape. It no longer imports from `@oxneer/api/legacy`.
  - `packages/api/src/definitions.ts`: the types (`PropertyDefinition`, `ItemDefinition`, `DataTypeName`, `PropertyRule`, `PropertyRuleName`, `PropertyOption`, `DefinitionRevision`) and `getDefinitionRevision(api, typeId, revision)`, the read B4.9 and L.4 name; `apps/web/src/queries/definitions.ts` is its query.
- **The file is where it was:** the task names `components/common/attributes/protocol.ts`; the module is and stays `apps/web/src/lib/attributes/protocol.ts` (pure helpers live in `lib`).
- **Files beyond the task's list:** `lib/attributes/definition.ts` (the reading of a definition, apart from the 900 lines of keys), `lib/attributes/legacy.ts`, `queries/definitions.ts`, `packages/api/src/definitions.ts` with `__live__/definitions.live.test.ts`, `managed-type-revision-not-found` in `PROBLEM_CODES`, a rule in `openapi/overlay.mjs` (BF-00-27), and `ATTRIBUTE_PROTOCOL.md`: its sections that state the model are rewritten ("The property model"), its long example and its curl cookbook are marked as written in the old model (their rewrite belongs to T00-26).
- **Not yet true: "no code refers to `SIMPLE_PROPERTY`, …".** `protocol.ts` and `definition.ts` do not. The screens that still hold the old model do, and they compile through one adapter, `shapeOfLegacyType` in `lib/attributes/legacy.ts` (the pattern T00-17 names: "users in other tracks' files move to `legacy` helpers"). What is left, by who takes it away:
  - **T00-16:** `components/common/attributes/AttrField.tsx` (2).
  - **T00-17:** `AttrValue.tsx` (6), `lib/pathWiseState.ts` (2), `lib/attributes/values.ts` (4: `isListType` and the embedded helpers, with its `isRequired`, `resolveDataType` and the two sets of number types, which `definition.ts` replaces), and their tests (`attributes-render.test.tsx`, `attributes.test.ts`).
  - **Track 50:** `admin/metadata/_components/{types.ts,PropertyRow.tsx,PropertyFormPreview.tsx}` (12), `app/__tests__/metadata-types.test.ts` (2), `admin/listings/[id]/edit/page.tsx` (2). `AttributeEditor.tsx` there got three lines changed by this task (it passes `shapeOfLegacyType(propType)`), so that it compiles.
  - **Track 20:** `admin/auctions/_components/wizard/review/FormFields.tsx` (1).
  - **T00-90:** `lib/attributes/legacy.ts` (4) and `packages/api/src/legacy/metadata.ts` (1), with the last of the above.
- **What the real backend showed:**
  - `required` is the backend's word: it is worked out from the rules on saving, whatever is sent, and every answer carries it. A list's item with a `NOT_BLANK` rule is `required: true`; a group never is.
  - The values of a `ONE_OF` rule are texts also on a number (`"64"` on an `INTEGER`).
  - Attributes come back as given, also keys the protocol does not know; `resolveAttrs` drops those.
  - The read of a revision needs no sign-in (tried as a visitor) and answers `ETag: "0"`. A revision's label can be corrected in place (the document says so), so the query is not kept for good.
  - The pattern rule is `REGEX_PATTERN` with `regex`. A rule name the backend does not know is a 400 `http-message-not-readable-exception` "Malformed request body" without violations.
- **Mine to decide, one line each to change:** the eleven kinds (`KIND_OF_DATA_TYPE`: all dates and times are `CALENDAR`, `DURATION` and `PERIOD` are `TIME_SPAN`); T00-16 splits `AttrField` by them.
- **For T00-16 and T00-17:** a list's item has `attributes` of its own in the backend's model; today a list of single values renders each item with the list's attributes. Which of the two counts is decided there.
- **Checked:** no screen belongs to this task, so nothing was looked at in the browser. Against the real backend: the recordings above, and `npm run test:live -w @oxneer/api` for the definitions, 2 of 2 on a definition made and deleted by the run (a visitor reads the revision with its group and its list; an unknown revision is the 404). `npm test -w @oxneer/api`: 286 pass (the contract test with the 13 new answers). `npx jest` in `apps/web`: 646 pass (`definition.test.ts` and `protocol.test.ts` read the recorded definitions). 30 of 30 planted mistakes were caught. `npm run typecheck` and `npm run lint` are clean (57 warnings in the web app and 1 in `legacy/client.ts`, as before). `check-ui-rules` over `components/common/attributes`: the one violation is the old hex colour in `AttrField.tsx`, which T00-16 rewrites.
- **In the dev database:** the form "Dealer details 90929" (`6b2d003a72f8aec7728fee7d`) and the catalogue "Mobile phones 40283" (`6b2d000872f8aec7728fee79`), kept for the browser check of T00-16.
- **Found on the way:** **BF-00-26** (the fifth cause of a failed auction is missing in the guide; added to `FAIL_CAUSES`), **BF-00-27** (a pattern of the document is Java's, not JavaScript's), **BF-00-28** (a refused definition names the check, not the field).

### T00-16 `AttrField`

- **Status:** done (2026-12-24)
- **Sources:** ui-status L.2, L.4, A6.3, A10.4; brief sections L and S.
- **Files:** `apps/web/src/components/common/attributes/AttrField*.tsx` (split by kind; today one file of 1,450 lines), `components/common/master/AddressField.tsx` (the PIN lookup with `x-expand: state`).
- **Done when:** in the browser a form with one property of each kind is filled; its value is a nested map by property name, as the backend takes it; the PIN lookup fills state and city.
- **Done:**
  - **Recorded first:** 10 real answers, `220` to `229`: the city of a PIN code with its state, the areas of a PIN code, an unknown PIN code (404 `city-not-found`, and `[]` for its areas), the refused `x-expand: state,areas`; on a listing the refused values of a catalogue (seven violations: a text, a choice, a number, inside a group, at a list entry, inside an entry of a list of groups, an unknown key), a property file uploaded and read, the values saved and read back.
  - **`AttrForm`** (`components/common/attributes/AttrForm.tsx`) is what a screen uses: `definitions`, `values`, `onChange`, `errors`, `filePlace`, `disabled`. It keeps no state. The screen holds the values, sends `valuesToSend(properties, values)` and gives the refusal back as `propertyErrorsOf(problem.violations).errors`. `AttrFormSkeleton` stands in while the definition is read.
  - **`AttrField`** is one property and only decides the shape: `AttrFieldValue` (label, control, help, the backend's sentence), `AttrFieldGroup` (a section of its properties), `AttrFieldList` (a section of entries: add, remove, move; the fewest and the most from `form:min-items` / `form:max-items`, else from the `SIZE` rule). `AttrControl` picks the control: by its options if it has any (`AttrFieldChoice`), else by the kind of T00-15: `AttrFieldText`, `AttrFieldNumber`, `AttrFieldYesNo`, `AttrFieldCalendar`, `AttrFieldTimeSpan`, `AttrFieldFile`, `AddressField`, `CoordinatesMapField`. The largest of these files has 270 lines; the old one had 1,450.
  - **The value** (`lib/attributes/form-values.ts`) is the backend's: a map by property name, a map again for a group, an array for a list. A whole number and a floating one are numbers where JavaScript holds them exactly; money (`BIG_DECIMAL`) and a whole number too large stay the text typed; yes/no is a boolean; dates and lengths of time are ISO texts; a file is the id of its upload. `valuesToSend` leaves out what is empty and what the definition does not have, and sends every list, empty when it has no entry (BF-00-31).
  - **The backend judges the values.** The form repeats no rule. It shows each violation's sentence at the field its path names (`display.size`, `colours[1]`, `accessories[0].name`), marks the input (`aria-invalid`, described by the sentence), opens a folded section that holds a refusal, puts the cursor into the first refused field, and shows a sentence about what has no field above the form. A rule only gives a hint: the required mark, `min`/`max`, the longest text, the size of a list, the options of `ONE_OF`.
  - **`AddressField`** is rewritten on the primitives of `@oxneer/ui` and holds the backend's names (`pinCode`, `area`, `city`, `state`, `addressLine1`, `addressLine2`, `landmark`). A whole PIN code is looked up with `getCityOfPinCode` (`x-expand: state`) and fills city and state; the areas of `listAreasOfPinCode` are offered in a dropdown, with "My area is not listed" to type one; an unknown PIN code says "No city is known for this PIN code. Enter the city and the state yourself." Everything stays open to typing. It no longer holds `coordinates`: the backend drops them from an address.
  - `packages/api/src/places.ts` (`getCityOfPinCode`, `listAreasOfPinCode`, `PIN_CODE`), `queries/places.ts`, `fileQueries.one`, and `fieldOf` now reads the path of a property violation (BF-00-30).
- **The file is where it was:** the task names `components/common/master/AddressField.tsx`; the component is and stays `components/common/admin/AddressField.tsx`.
- **A value is changed by its path, in the values as they are now.** The first browser run lost the coordinates: the upload of the invoice answered after they were typed and wrote the values of the moment it was picked. So a field does not pass `{...values, [name]: next}` up the tree; it calls `setValueAt(path, value)` of the form (`useSetValueAt` in `AttrFormContext.tsx`, `withValueAt` in `form-values.ts`). A list's entries have keys that stay with them when they are moved or removed, the file control and the address field write through their newest `onChange` and not at all once they left the screen. Tests hold each: an upload that ends after another field was filled, inside an entry that was moved, inside an entry that was removed; a PIN lookup that ends after another field was filled, after another PIN code was typed, after the field left the screen.
- **The old screens** (track 50's `listings/_components/Step3Catalog.tsx` and `metadata/_components/PropertyFormPreview.tsx`) hold the model of before. Each got one changed line: its import is now `LegacyAttrField`, which turns an old property into a definition (`definitionOfLegacy` in `lib/attributes/legacy.ts`) and shows it through the same fields, without refusals and without a place for files. Both are deleted with those screens (T00-90).
- **Files beyond the task's list:** `AttrForm.tsx`, `AttrFormContext.tsx`, `AttrControl.tsx`, `LegacyAttrField.tsx`, `lib/attributes/{form-values,choices}.ts`, `packages/api/src/places.ts` with its live test, `queries/places.ts`; three `aria-label`s in `CoordinatesMapField.tsx`; `lib/format/__tests__/duration.test.ts` (it reads every duration of the recorded answers and now passes over a calendar period, `P1Y6M`, which the new recordings hold); `ATTRIBUTE_PROTOCOL.md` (a section "The value of a form", its table of source files).
- **Mine to decide, each easy to change:**
  - No rule is checked in the browser before sending. A form with ten mistakes shows all ten after one round trip, in the designer's own words.
  - A list's item attributes count before the list's own (the question T00-15 left).
  - A file can be taken away only where it is not required; taking it away takes its id out of the value. Nothing is deleted: the place of a listing's property files has no delete (BF-00-33).
  - The data type badge that stood beside every label is gone; it was for the designer, and the form is for the person filling it.
  - `style:options` with a look that takes several (`multi-pills`, `checkbox-group`) still joins them into one text, as before. With a `ONE_OF` rule such a look falls back to the dropdown, because the rule allows one value.
- **Not done here:**
  - `CoordinatesMapField` is used as it was: raw inputs, and its place search asks `nominatim.openstreetmap.org` from the browser. It got names for its inputs and nothing else.
  - The date pickers of `@oxneer/ui` take no `aria-invalid`; a refused date has its sentence under it and is not marked on the button.
  - Moving a list entry leaves the cursor on the button that was pressed, which may now be disabled (the first entry cannot move up).
- **Checked:** in the browser (Edge), signed in as the seed admin on the real backend, on a temporary page (deleted again) with the catalogue "Every kind" made for it (14 properties, the eleven kinds) and a listing of its own: 36 of 36 checks. Saved empty, the backend's three sentences stood at their fields, a fourth in the section of the empty list, and the cursor in the first. Every kind was filled (the file uploaded to `/listings/{id}/properties/blobs`, the PIN code 400001 filled Mumbai and Maharashtra and offered its six areas), saved with `PATCH /listings/{id}`, and read back with `x-expand: true`: the stored values equal the sent ones (the backend adds `country: India` to the address and stores `"79900.50"` as `79900.5`). After a reload the stored record filled the form again. Five wrong values came back as five sentences at five fields (a text, a number, inside the group, at the second list entry, inside the first entry of the list of groups). Typing while an upload ran was kept. Dark and light, 1440 and 390 wide (nothing runs off), Tab order, a list entry moved with the keyboard, console clean. `npm run test:live` for the places: 4 of 4. `npm test -w @oxneer/api`: 310 pass (the contract test with the 10 new answers). `npx jest` in `apps/web`: 780 pass. 73 of 73 planted mistakes were caught (the first run missed three: one showed a rule that was more careful than needed, one a guard no button can reach, one a test that looked too early; rule, guard and test are changed). `npm run typecheck` and `npm run lint` are clean (57 warnings in the web app and 1 in `legacy/client.ts`, as before). `check-ui-rules` over `components/common/attributes` and `AddressField.tsx`: no violation.
- **In the dev database:** the catalogue "Every kind 88263" (`6b2d08d072f8aec7728feec6`), beside the two of T00-15. The listings of the checks are deleted again.
- **Found on the way:** **BF-00-29** (an address and coordinates are not checked), **BF-00-30** (a property violation names its path only inside its code), **BF-00-31** (a list that is left out is not checked against its smallest size; the form sends every list), **BF-00-32** (the sentences for a value of the wrong type are written for a developer, and an empty text counts as one), **BF-00-33** (a `FILE` value that names no file is a 404 without the property; no word on what becomes of an upload nobody saved). And one of my own: the T00-14 commit left `BACKEND-FINDINGS.md` with its first 200 lines pasted a second time inside BF-00-22 (a replacement text of my edit script held a dollar sign before a backtick); it is repaired in this commit, each finding is there once.

### T00-17 `AttrValue`; delete `pathWiseState`

- **Status:** done (2026-12-24)
- **Sources:** ui-status A10.4, A10.5, L.2.
- **Files:** `apps/web/src/components/common/attributes/AttrValue*.tsx`, `apps/web/src/lib/pathWiseState.ts` (deleted with its users in this track's files; users in other tracks' files move to `legacy` helpers and are listed here for those tracks).
- **Done when:** the form of T00-16 is shown read-only from the same value; no file owned by track 00 imports `pathWiseState`.
- **Done:**
  - **`AttrValues`** (`components/common/attributes/AttrValues.tsx`) is what a screen uses, the counterpart of `AttrForm`: `definitions` (the properties of the revision the record was written with), `values` (the map the backend answers and the form holds), `filePlace` (where the files of `FILE` properties are read), `title`. The single values and the lists stand in one card as a list of terms, two to a row; each group is a section of its own with its label as the heading. `AttrValuesSkeleton` stands in while the record is read. Nothing is shown for a definition without properties.
  - **`AttrValue`** is one value and only decides the shape: `AttrValueGroup` (the group's layouts: table, definition, grid, card, inline), `AttrValueList` (chips, cards, compact, bullets, numbers, a table with cards in its place on a phone), `AttrValueScalar` (which look), with the looks in `AttrValueLooks.tsx` (badge, pill, tags, options, colour swatch, yes/no, rating, progress) and `AttrValueMedia.tsx` (a file, pictures at an address on the web, an icon, a link, an email, a phone number). `AttrValueParts.tsx` holds what they share, `AttrValuesContext.tsx` the place of the files. The old `AttrValue.tsx` was one file of 991 lines on the model of before; the largest of the new ones has 254.
  - **Where no attribute says otherwise a value reads as its data type means it** (`formatByDataType` in `lib/attributes/values.ts`): a date as `1 Dec 2026`, a month of a year as `Nov 2025`, a time as `10:30 AM`, one with an offset as `10:30 AM (+05:30)` (`lib/attributes/calendar.ts`: read from the text, never through `Date`, so nothing is converted to a time zone and the text is the same on every device); a period as `1 year 6 months`, a duration as `2 hours 30 minutes` (`formatDuration` of `lib/format`); an address in one line; coordinates; a yes/no as "Yes" or "No"; an option of a `ONE_OF` rule by its label (the stored `128` reads "128 GB"); a file by its name, what it is and its size, with its download (`FileOfId` in `AttrFileOfId.tsx`, which the form's file control now uses too).
  - **`pathWiseState.ts` is deleted.** `buildPathWiseState` and the readers of `embedded.properties` (`embeddedToValues`, `mergeDefs`, `EmbeddedProp`) are in `lib/attributes/legacy-values.ts`; `isListType` and `resolveDataType` in `lib/attributes/legacy.ts`. `lib/attributes/values.ts` no longer knows the model of before: its `isRequired`, the two sets of number types, `coerceValue` (used by no screen) and `isEmptyValue` are gone; `hasNothingToShow` says when a value is a dash (a `false` and a `0` are values; a list of empty entries and an address without a part are not).
- **Other tracks' files, imports only** (each still holds the old model and is rebuilt by its track):
  - Track 50: `admin/listings/new/page.tsx` and `admin/listings/[id]/edit/page.tsx` import `buildPathWiseState` from `@/lib/attributes/legacy-values` (they still send `embedded: {typeId, pathWiseState}`, which the backend does not read: A10.4). `admin/listings/_components/ListingDetailContent.tsx` imports `LegacyAttrPropertySections` and the embedded readers from the legacy modules (it still reads `listing.embedded`: A10.5). `admin/metadata/_components/PropertyFormPreview.tsx` imports `LegacyAttrPropertySections`, `isListType`, `resolveDataType` from the legacy modules. When track 50 rebuilds them: `AttrForm` with `valuesToSend`, `AttrValues` with the listing's `properties.values` and `propertyFilesOfListing(id)`, the definitions from `definitionQueries.revision(typeId, revision)`.
  - Track 40: `app/(main)/auctions/_components/wizard/ParticipantCustomForm.tsx` imports `buildPathWiseState` from `@/lib/attributes/legacy-values` (L.2: the backend takes `answers`, the same map `valuesToSend` gives).
  - `LegacyAttrPropertySections` (`LegacyAttrValues.tsx`) shows properties of the model of before through the new views, as `LegacyAttrField` does for the form.
- **Files beyond the task's list:** `AttrValues.tsx`, `AttrValuesContext.tsx`, `AttrFileOfId.tsx`, `LegacyAttrValues.tsx`, `lib/attributes/{calendar,legacy-values}.ts` with their tests, `ATTRIBUTE_PROTOCOL.md` (the read-only view in "The value of a form", the architecture table, the source files).
- **Mine to decide, each easy to change:**
  - A file, an address and a list of groups take the whole row of the card; `list:span` decides where it is given.
  - The single values are a list of terms (`dl`, `dt`, `dd`); a label the designer hid (`list:hide-label`) is still read out.
  - A date with `list:format` is given to that format as before (`date`, `datetime` and `relative` go through `Date` and the device's language); without a format it reads as above.
  - An entry of a list takes the look its item asks for, and the list's where the item says nothing (the rule T00-16 set for the form).
  - A screen without a place for files (the legacy screens) says "The file cannot be shown here."
- **Not done here:**
  - A value of a property the definition does not have is not shown. The backend refuses such a key on saving, so a record has none.
  - A price reads as the browser read it (`79900.5`); a designer asks for money with `list:display: price`. See BF-00-34.
- **Checked:** in the browser (Edge), signed in as the seed admin on the real backend, on a temporary page (deleted again) with the catalogue "Every kind" and two listings made through the API for the run: 31 of 31 checks. The listing saved with a value of every kind showed each of them as written above, the group as a section with "2 fields", the two colours as chips, the accessories as cards; the invoice by its name with a download that answered the PDF; one read each of the revision, the listing and the file; Tab reached the download; no button in the view. Opened in `AttrForm` on the same page, the form held the values the page showed; title, yes/no and a value inside the group were changed and saved, and the page showed them, also after a reload, with the untouched values and the file. The listing without values showed a dash for each of the 13 and "0 fields" for the group, and asked for no file. 390 px: nothing wider than the screen, in both themes; screenshots at 1440 and 390, dark and light, looked at. The console was clean (the one 401 is the visitor's "who am I" on the sign-in page). `npx jest` in `apps/web`: 935 pass (155 new: `AttrValues.test.tsx` on the recorded catalogue, form and listing; `calendar.test.ts`; `legacy-values.test.ts`, which also pins `buildPathWiseState`, untested until now). 113 of 113 planted mistakes were caught (the first run missed seven: a day 00, a text with two `T`s, a badge put into a chip, the length of the look "truncated", a wrapper around every value, an anchor without an address, one not found; the tests are stricter now). `npm run typecheck` and `npm run lint` are clean (57 warnings in the web app and 1 in `legacy/client.ts`, as before). `check-ui-rules` over `components/common/attributes`: 0 violations in 27 files.
- **Found on the way:** **BF-00-34** (money in a record is answered as a JSON number, which a browser cannot read exactly), **BF-00-35** (a revision does not carry the name of its catalogue or form, and a participant can read nothing else).

### T00-18 Boundaries and dead code

- **Status:** done (2026-12-24)
- **Sources:** design, "What is deleted".
- **Files:** the dead components listed in the design (deleted), `app/(main)/**` imports of admin internals (`PublicAuctionSections.tsx` uses `WorkflowStepDetails` and `WorkflowStagesTimeline`: moved to `components/common/auction` only if track 40's files allow, else listed for track 40), `eslint` config (a rule that forbids imports across `app/(admin)`, `app/(main)`, `app/(auth)`).
- **Done when:** `npm run lint` fails on a test import across areas and passes without it; `npm run typecheck` passes after the deletions.
- **Done:**
  - **The rule** is in `apps/web/eslint.config.mjs` (`no-restricted-imports`, an error). A file of `app/(admin)`, `app/(main)` or `app/(auth)` does not import from one of the other two, by `@/app/(…)` or by a relative path. And shared code (`components`, `hooks`, `lib`, `queries`, `store`) does not import from `src/app` at all: that half is beyond the task's words, and without it a shared component could carry one area's internals into another. No import broke it.
  - **Deleted, 4,248 lines:** the eleven dead components of the design (`AddStepDialog`, `PolicyEvaluationDisplay`, `ListingSearchField`, `EditStepDialog`, `ParticipantsTable`, `AuctionParticipantsTab`, `AuctionUnitSection`, `SubCategoryFormDialog`, `ListingsTableToolbar`, `common/Header/index.tsx`, `common/Footer/index.tsx`). A script read every import of `apps/web/src` and `e2e` first: nothing imports any of them, and nothing lives only through them. Also the three deprecated one-line re-exports `components/common/admin/{useConfirmDialog,useFetchList,useFieldErrors}.ts`, which nothing imports (the hooks themselves are in `hooks/admin`).
  - **`ThemeToggle`** was the one live file in `common/Header`; it is `components/common/ThemeToggle.tsx` now, so the folder is gone as the design says.
- **Not moved, listed for the tracks:** the four imports across areas that exist today stay, each under an `eslint-disable-next-line no-restricted-imports` that says which track removes it. A new one fails the lint.
  - Track 40, `app/(main)/auctions/[id]/_components/PublicAuctionSections.tsx`: `WorkflowStagesTimeline`, `TimelineNode` and `WorkflowStepDetails` from `admin/auctions/_components`. Moving them to `components/common/auction` is not a move of two files: `WorkflowStepDetails` brings `PolicyShared` (track 20) and `PropertyFormPreview` (track 50, the property model of before), and the timeline brings `TimelineItem`, its types and `PolicyShared` again. Track 40 builds the public page's steps on `AttrValues` and its own timeline; then the three lines and their comments go.
  - Track 20, `admin/auctions/_components/wizard/review/FormFields.tsx`: `SingleField` from the participant's `ParticipantCustomForm` (track 40's). Track 20 shows a form's fields with `AttrForm` when it rebuilds the review; then the line and its comment go.
- **Other tracks' files, mechanical edits only:** the two files above (a comment above each import); `components/common/auction/AuctionNavbar.tsx` (track 40: the address of `ThemeToggle`). The deleted components lay in track 20's and track 50's folders; this task names them as its own.
- **Left for their tracks, nothing imports them:** `admin/listings/_components/StepIndicator.tsx` (track 50) and `(auth)/oidc-auth/_components/StepIndicator.tsx` (track 10), both deprecated re-exports; the barrels `components/auth/index.ts` (track 10) and `components/common/wizard/index.ts`. `queries/definitions.ts` has no user yet because tracks 20 and 50 are its users.
- **Files beyond the task's list:** `apps/web/src/lib/__tests__/boundaries.test.ts`.
- **Checked:** `npm run lint` with `export { getUserDisplayName } from '@/app/(admin)/admin/users/_lib/display'` in a temporary `app/(auth)/zz-boundary-check.ts`: exit 1, one error, the rule's, at that line; without the file: exit 0 (52 warnings in the web app, five fewer than before because their files are gone, and 1 in `legacy/client.ts`). `boundaries.test.ts` asks ESLint with the app's own configuration about 21 imports (12 refused, 9 allowed, among them an area's own files and names that only look like an area: `@/lib/administration`, `@/components/admin/…`); the rule weakened in eight ways, one at a time, failed it each time. `npm run typecheck` passes after the deletions. `npx jest` in `apps/web`: 956 pass. In the browser (Edge), signed in as the seed admin on the real backend: 18 pages of the three areas opened without a missing module, a build error or a page error, among them the pages beside the deleted files (auctions list, new, view and edit; listings list and new; categories list, new, edit and new sub-category; the three metadata lists; the public home; the profile). The public page of the one auction in the database, a draft, says "Auction unavailable", so `PublicAuctionSections` was compiled and not shown. The theme toggle switched dark to light and back in the public navbar and in the admin top bar.

### T00-19 Playwright on the real backend

- **Status:** done (2026-12-24)
- **Sources:** design, "End-to-end"; `.claude/skills/run-web/SKILL.md`.
- **Files:** `apps/web/playwright.config.ts`, `apps/web/e2e/support/{fixtures.ts,mail.ts,session.ts}`, `apps/web/e2e/00-smoke.spec.ts`, `e2e/home.spec.ts` and `e2e/session-expiry.spec.ts` (deleted).
- **Do:** first try the one untested part of the design: put the two cookies of an API session into the browser context and open `/admin`. If the backend refuses it, sign in through the form once per worker and keep the storage state, and write that here.
- **Done when:** `npm run e2e -w @oxneer/web` passes one spec that opens `/admin` as a seeded administrator without the sign-in form, with the backend started by `scripts/backend.mjs`.
- **Tried first, and it holds:** the browser takes the session an API client has. The backend sets two cookies at the sign-in, `JSESSIONID` (hidden from scripts) and `XSRF-TOKEN` (read by the page for a change), both for the host and `SameSite=Lax`. With those two in the browser context `/admin` opens on the Users page, the sign-in form is never shown, and the API client and the browser both go on using the session. So no spec signs in through the form except the sign-in specs of track 10, and no storage state is kept.
- **Done:**
  - `e2e/support/session.ts`: `signedInSession(credentials)` and `visitorSession()` (a client of `@oxneer/api` with a cookie jar of its own), `giveSessionTo(context, session)`, `userOf(session)`, and `keepSession` / `keptSession` for a session every worker needs.
  - `e2e/support/global-setup.ts`: runs `node scripts/backend.mjs start` (it answers at once when the backend runs, starts it when it does not, and refuses when something else holds the port: a backend started without the mail settings sends real mail), then signs the seeded administrator in **once** and keeps the two cookies in `.backend/e2e/` (not in git). A second sign-in ends the first session, so the workers must not each sign `superadmin` in; they share this one.
  - `e2e/support/fixtures.ts`: `test` with `seededAdministrator` (that session, checked to be alive when a worker starts), `visitor`, and `browseAs(session)`. A spec imports `test` and `expect` from here.
  - `e2e/support/mail.ts`: `inboxOf(address)` made before the call that sends a mail, then `inbox.next('words of the subject')` waits for the next new mail to that address in the sink's folder; `codeIn(mail)` is the six-digit code. A message is read by its parts (the HTML part, by the encoding it names), so the digits of a boundary line are never taken for a code.
  - `playwright.config.ts`: the real backend, no mocks; the dev server is started or the running one used; Edge on Windows (part of the system, nothing to download), Playwright's Chromium elsewhere, `PW_CHANNEL` for another; a test may take 90 seconds (a seeded auction needs up to 30), an expectation 15 (the dev server compiles a page when it is first opened).
  - `e2e/00-smoke.spec.ts`, four tests: the seeded administrator opens `/admin` without the sign-in form; the browser and the API client share the session (the top bar names the user, the page reads the CSRF cookie and not the session cookie, the API client still answers); without a session `/admin` leads to the sign-in form; a visitor asks for a verification code, the mail is read from the sink and the backend takes the code.
  - `e2e/home.spec.ts` and `e2e/session-expiry.spec.ts` are deleted.
- **Files beyond the task's list:** `e2e/support/global-setup.ts`. `packages/api/src/__live__/backend.ts` moved to `packages/api/src/testing/backend.ts` and is exported from `@oxneer/api/testing` (`BASE_URL`, `seedAdmin`, `newSession`, `uniqueName`): the live tests and the end-to-end tests reach the backend the same way; the five live tests change one import. `packages/api/openapi/overlay.mjs` and the generated types: BF-00-36.
- **Mine to decide, each easy to change:**
  - The run refuses a backend it did not start, also one of yours from IntelliJ with the right mail settings. The script cannot tell the two apart, and the mail of the test users must reach the sink's folder to be read.
  - A fixture's second parameter is named `provide`, not `use`: the lint rules of React take a call of `use` for a hook.
  - Running the specs signs `superadmin` in, so it ends a session of that user you have open in a browser.
- **Not done here:** `passwordIn(mail)` for the mailed password of a staff user comes with T00-20, which is the first to need it. A change made through the browser (a `POST` with the CSRF token) is first made by T00-23's spec; here the page is only shown to read the token.
- **Checked:** `npm run e2e -w @oxneer/web`: 4 passed in 11 seconds with the backend running. With the backend stopped: the run started it through the script and passed, 79 seconds in all. With a stand-in listener on port 8090 the run ended before any test with the script's words ("Something this script did not start is on port 8090 …"). Twelve mistakes planted in the support files one at a time (no cookie given, another host, both cookies hidden or both readable, the kept session read back empty, `browseAs` doing nothing, the mail's encoding, parts, markup, subject, recipient and code) each failed the spec; two assertions were added on the way (the cookies a page can read; the backend takes the code). `npm run typecheck`, `npm run lint` (52 and 1 warnings, as before), `npx jest` in `apps/web` (956), the API package's tests (310) and its live tests (35) pass.
- **Found on the way:** **BF-00-36** (the document gives the answer of the code verification no fields; the registration ticket is in it).

### T00-20 Seed: users and listings

- **Status:** done (2026-12-24)
- **Sources:** design, "End-to-end" (the rules the seed follows).
- **Files:** `apps/web/e2e/support/seed/{index.ts,users.ts,listings.ts}`, `scripts/seed-demo.ts`, root `package.json` (`seed:demo`).
- **Done when:** on a reset database `npm run seed:demo` creates an administrator with the role `auctions.admin`, two participants and a listing, all able to sign in; running it twice does not fail.
- **Done:**
  - `e2e/support/seed/users.ts`: `seedStaffUser(administrator, {namePrefix, firstName, lastName, role})`: the administrator creates the user with the id of the role, the mailed password is read from the welcome mail (`passwordIn` in `mail.ts`), the user proves the email with the mailed code, signs in with the mailed password, replaces it and signs in again. `seedParticipant({namePrefix, firstName, lastName})`: proves an email as a visitor, registers with the ticket of that proof, signs in. Both answer `{username, emailId, password, session}`. A username is the prefix, a dot and eight random letters (the backend takes one dot and one underscore); the mail goes to `<username>@oxneer.test`, which the sink keeps.
  - `e2e/support/seed/listings.ts`: `seedListing(seededAdministrator, label?)`: a new listing with a unique name and description under the first sub-category the backend has.
  - `e2e/support/seed/index.ts`: `createSeed(seededAdministrator, names?)` answers `seed.auctioneer()` and `seed.participants()` (each made on first use and then the same for that seed) and `seed.listing()` (a new one on every call). The fixture `seed` is one for each Playwright worker, so each worker has users of its own.
  - `e2e/support/seed/demo.ts` and `scripts/seed-demo.ts` (`npm run seed:demo`): an auctioneer, two participants and a listing on the running backend. Their names and passwords are kept in `.backend/seed/demo.json` (not in git); no password is printed or fixed in the repo. A later run signs each kept user in and reads the kept listing; what still works is kept, what does not is made anew (after a reset: everything).
  - `e2e/00-seed.spec.ts`, four tests: the seeded auctioneer has the role, is not sent to the password change and opens the admin console; a worker's auctioneer and participants are made once and are three people; a participant is signed in, has no staff role and opens the profile; two listings are two, and the backend reads one back by its name.
- **Files beyond the task's list:** `e2e/support/seed/demo.ts` (the work of the script: `scripts/` is not type-checked, `apps/web` is), `e2e/00-seed.spec.ts`, `e2e/support/{fixtures,mail}.ts` (the fixture `seed`, `passwordIn`), `package-lock.json` (one line).
- **Mine to decide, each easy to change:**
  - `seed:demo` runs with `jiti`, declared as a dev dependency of the root. It was in the workspace already (ESLint and Tailwind bring it, 2.7.0), so nothing was downloaded. Node alone cannot run the script: the API package's files import each other without a file ending.
  - The demo users have random names (`demo_auctioneer.rbgaemys`), not fixed ones: a fixed name is taken after the kept file is lost, and then the run would fail.
  - When one of the two kept participants no longer signs in, both are made anew.
  - The task says "administrator with the role `auctions.admin`"; the seed calls that user the auctioneer, as the backend's guides do, and keeps "seeded administrator" for `superadmin`.
- **Found by a refusal:** a staff user who has not proved the email cannot sign in (leaving the proof out failed the spec); a password longer than 12 characters is refused (BF-00-37).
- **Checked:** `node scripts/backend.mjs reset` (94 seconds), then `npm run seed:demo`: exit 0 in 4 seconds, the auctioneer with the role `auctions.admin`, two participants and a listing, all "new". Again: exit 0 in 2 seconds, all "kept". With a wrong password for one kept participant and a kept listing that does not exist: the auctioneer kept, two new participants, a new listing. At an address where no backend answers: exit 1 with "The backend does not answer at … Start it with …". In the browser (Edge) the three demo users signed in through the sign-in form with their kept passwords: the auctioneer came to `/admin/auctions`, each participant to the home page, none to the password change. (Those two pages then show calls the backend refuses, `GET /api/v1/auctions` with 400 and `GET /api/v1/auctions/public` with 403: the old screens of T00-25 and of track 40, both in ui-status.) `npm run e2e -w @oxneer/web`: 8 passed in 20 seconds on 3 workers, on the reset database. Nine mistakes planted in the seed one at a time (no role, another role, the mailed password kept, the email not proved, names swapped, a new auctioneer on every call, both participants one person, a listing told by another name, the username read as the password) each failed the spec. `npm run typecheck`, `npm run lint` (52 and 1 warnings, as before) and `npx jest` in `apps/web` (956) pass.
- **In the dev database now:** it was reset for this task, so the catalogues, the form, the draft auction and the `check.*` and `live.*` users of the earlier tasks are gone. It holds what the backend seeds, the demo users and listing, and the `e2e_*` users and listings of the test runs.
- **Found on the way:** **BF-00-37** (a password may have at most 12 characters and few signs).

### T00-21 Seed: an auction in each status

- **Status:** done (2026-12-24)
- **Sources:** design, the recipe table; setup.md; auctioneer.md, "Status → actions → endpoints".
- **Files:** `apps/web/e2e/support/seed/auctions.ts`, `apps/web/e2e/00-seed-statuses.spec.ts`, `scripts/*.sh` (the seven old seed scripts, deleted), `scripts/add-form-step-to-published.mjs` (deleted if it uses the old API).
- **Done when:** the spec seeds the ten statuses at once and checks each through `GET /auctions/{id}`, in under two minutes; `seed:demo` leaves one auction of each status for looking at screens.
- **Done:**
  - `e2e/support/seed/auctions.ts`: `seedAuction(cast, status, times?)` makes a new auction and brings it to the status through the API, as the design's table says: the auctioneer creates it on a new listing, sets the offer rules (open, steps of 100), one terms step before the auction and the rules after it, schedules and publishes; the two participants join, accept the terms and offer; the backend's own clock opens and closes it. The rules after the close decide the end: none gives SETTLED, an award confirmation CLOSED, a mandatory offline payment AWARDED, that payment with 3 seconds and `END_AUCTION` UNFULFILLED; no offer gives FAILED. It answers only when `GET /auctions/{id}` says the auction is there, and fails at once when the auction ends in another final status.
  - `seed.auction(status)` is a new auction for a test that changes it; `seed.auctionsToRead()` is one of each of the ten, made at once and once for a worker, for tests that only read.
  - `seed:demo` leaves one auction of each status too (the published one starts in a week, the live one runs 12 hours). A later run keeps each auction that is still in its status and makes the others anew.
  - `e2e/00-seed-statuses.spec.ts`: the ten at once, each read back through `GET /auctions/{id}` with its status and title, within the two minutes; the ten are made once for a worker, and `seed.auction` gives another one.
  - The seven `scripts/*.sh` and `scripts/add-form-step-to-published.mjs` are deleted: all eight spoke the API of before (`POST /auctions/{id}/workflow`, `/meta-data/components`), and no document names them.
- **Where the typed client corrected the prototype:** the rules before and after the auction take no `If-Match` (the offer rules and the schedule do); the offer options are a family by mechanism, so the seed reads price, round and price rule from the `OPEN` member with discrete prices.
- **Mine to decide, each easy to change:**
  - The two participants join and offer one after the other, the first before the second, so the second is always the one who leads at the close.
  - `SeedTimes` (how far ahead a waiting auction starts, how long a live one runs) is a parameter: an hour each in tests, a week and 12 hours in the demo.
- **Checked:** `npm run e2e -w @oxneer/web`: 10 passed in 36 seconds on 3 workers; the ten statuses together take 27 to 30 seconds, also when two workers seed ten each at the same time. `npm run seed:demo`: the ten auctions in 28 seconds; again: all kept, 2 seconds; with two kept auctions in another status and one that does not exist: those three made anew, seven kept. Nine mistakes planted in the seed one at a time (no award confirmation, no offers on the one to be settled, one participant only, a live auction of 15 seconds, the ten made again on every call, a draft told as scheduled, answering before the auction is there, a payment deadline of three days, no cancel) each failed the spec. `npm run typecheck`, `npm run lint` (52 and 1 warnings, as before) and `npx jest` in `apps/web` (956) pass.
- **T00-13's owed check is paid here:** see its record.
- **In the dev database now:** the demo's ten auctions, and the seeded auctions of the test runs of this task (about 150, each on a listing of its own, run by `e2e_auctioneer.*` users). `node scripts/backend.mjs reset` and `npm run seed:demo` give a clean database with the demo data only.

### T00-22 Pattern: users list

- **Status:** done (2026-12-24)
- **Sources:** ui-status A2.7, A2.9; brief section S; `.claude/skills/admin-screen/SKILL.md`.
- **Files:** `admin/users/page.tsx`, `_hooks/userQueries.ts` (new), `_hooks/{useUsersList.ts,useUserStatusCounts.ts}` (deleted), `_lib/users-filters.ts`, `_components/**` as needed.
- **Done when:** in the browser the list loads, filters, pages and sorts by the four allowed fields; a user created by the seed while the page is open appears within 30 seconds without a reload; loading, empty and error states and the phone layout are checked in both themes.
- **Done:**
  - `users/_hooks/userQueries.ts`: `list` (a page of rows, read again every 30 seconds, the rows before kept while another page loads), `count` (the number behind a status tab) and `detail`, all under the key `users`.
  - `users/_hooks/useUsersTable.ts` puts them together for the page: the order, the page and its size, the rows, the tabs' counts, the problem of the last read, `refresh`. `useUsersList.ts` and `useUserStatusCounts.ts` are deleted. A page number belongs to the list it was turned in, so other filters, another order or page size begin at the first page without an effect; a page that is gone (its last users deleted elsewhere) turns to the last one there is.
  - `users/_lib/users-list.ts`, new: the four sort properties, the order as the call takes it, the page arithmetic. `users-filters.ts` answers the typed `UserQuery`.
  - `UsersSortMenu`, new: the order by each of the four properties and its direction. The table's headers sort too, but only username and email have a column, and a phone has no headers.
  - The whole feature holds a user as the generated `User` now, not the legacy `UserDetailVM`. The view and the edit page read it with `getUser`; their form and the row actions still send through the legacy client until T00-23 and T00-24.
  - The export reads page after page (100 users each) instead of asking for 5,000 at once: the backend gives at most 2,000 a page, without saying so.
  - `e2e/00-users-list.spec.ts`: 10 tests on the real backend. `_lib/__tests__/users-list.test.ts` and `users-filters.test.ts`: 29 tests.
- **Found on the way:**
  - **BF-00-38:** the backend's pages overlap when the order is not by a unique property, also in its default order: of 141 users 35 were on no page and 32 on two. The list now ends every order in the username.
  - A search phrase may be 100 characters long (`UserApi.java:659`); the UI stopped at 15, so a whole email could not be searched. `MAX_PHRASE_LENGTH` is 100.
  - `profilePictureUrl` is an address relative to the API. The top bar, the sidebar and the account menu gave it to `<img>` as it came, which asks the web app for the picture and gets none. `UserAvatar` takes it as `pictureAddress` now and shows it through `Picture`; the list, the drawer and the view page show a user's picture.
  - The backend answers no `passwordSet`. The view page's "No password set" notice and that line of the account health panel could never show and are removed.
- **Files beyond the list:** `users/_hooks/{useUsersTable.ts,useUserById.ts,useUserActions.ts}`, `users/_lib/{users-list.ts,export-users.ts,account-health.ts,user-display.ts,user-form.ts}` and the type in the feature's other components; `hooks/admin/useRowSelectionOf.ts` (new: a selection that belongs to its page, in place of an effect that cleared it); `components/common/admin/{UserAvatar,PhrasesInput}.tsx` (the search hint stays on one line on a phone); `components/admin/{AdminTopbar,AdminSidebar,UserMenu}.tsx`; `packages/ui/src/index.ts` (exports `DropdownMenuRadioGroup` and `DropdownMenuRadioItem`, which the package had but did not export).
- **Mine to decide, each easy to change:**
  - The list opens sorted by first name, which is the backend's own order, and the menu has no "unsorted". People equal in the first name come by last name, then username.
  - The order, the page and the page size are not in the address (as before); the filters and the open drawer are.
  - `Add user` shows only to a viewer with `security.users.create`. The row actions get their permissions in T00-24.
  - A failed read with rows on the screen keeps the rows under a notice; without rows it shows `ProblemState` in place of the table.
- **Checked in the browser against the real backend** (Edge, the seeded administrator's session): `npm run e2e -w @oxneer/web`, 20 passed in 66 seconds. The users spec: the first two pages share no user, and another page size begins at the first page; a search, the Disabled tab and a role narrow the list, and the role filter finds the same user as the backend asked directly; each of the four orders shows the rows of the page's own sorted read, by the menu and by the two headers; a participant registered through the API while the page showed "No users match" was on the list within 32 seconds, the page not loaded again; a link with `?view=` to a user who is not on the page opens the drawer; a picture set through the API shows in the row; the export held the one user of a search, and everybody once without one; on a phone the users are cards with the order and the filters as buttons.
- **Checked with the answer held back or cut in the browser** (no backend answers like this, so these are not checks of the backend): the skeleton shows while the first answer waits 1.5 seconds; with the list's call cut the page says "The server could not be reached", and "Try again" reads; a later read that fails keeps the rows under the notice.
- **Looked at** in dark and light at 1440 and 390: the list, the sort menu, a user with a picture, the empty state, the drawer and the problem state. Nothing is wider than the screen; no console message and no refused call. The view and the edit page still open.
- **Mutations:** 12 mistakes planted one at a time (the order without its unique end, no polling, a page size that keeps the page number, a tab that filters nothing, headers that do not sort or do not show the order, the by-id read off, no problem state, no loading state, the picture address used as it comes, the menu sorting by the username only, a refresh that reads nothing): each failed the spec, four of them the unit tests too.
- **Not checked in a browser:** the turn back from a page that is gone needs 17 users deleted while the page is open; its two pure functions are unit-tested, the correction in the hook is not exercised. Keeping the rows while another page loads has no test of its own.
- `npm run typecheck`, `npm run lint` (51 and 1 warnings; one fewer in the web app) and `npx jest` in `apps/web` (985) pass.

### T00-23 Pattern: user view, create and edit with `If-Match`

- **Status:** done (2026-12-24)
- **Sources:** ui-status A2.3 to A2.6, A2.8; UI-CHANGES 2026-12-24 (`If-Match` on users; deleted users kept and marked; pictures as addresses).
- **Files:** `admin/users/{new,[id]/edit,[id]/view}/page.tsx`, `_components/user-form/**`, `_lib/user-form.ts` (zod schema, mapping), `_hooks/useUserForm.ts` (deleted).
- **Done when:** in two browsers the same user is opened for editing; the first save succeeds, the second opens the conflict dialog, and "reload and keep mine" saves. A 400 shows on its fields. Roles and permissions are offered only to a viewer who may give them.
- **Done:**
  - `UserEditForm` is `useVersionedEdit` with the user's rules: it sends only what was changed (`userChange`), with the version it holds; a refusal as `resource-changed` opens `ConflictDialog`, a newer version read in the background shows `ChangedElsewhereNotice`. After a save the person stays on the form ("User saved"), which is clean again.
  - `UserCreateForm` with `_hooks/useUserCreation.ts`: react-hook-form with the rules of a new user, the username check on `POST /users/availability`, `createUser`, "Create & add another". It sends only what `UserCreationRQ` takes (`userCreation`).
  - `_lib/user-form.ts`, rewritten: the form's values are named as the backend names them, so a violation finds its field without a table; `newUserRules`, `userChangeRules(held)`, `userToFormValues`, `userChange`, `userCreation`. The old form (`UserForm.tsx`, `useUserForm.ts`) is deleted.
  - The sections take the react-hook-form form. `EditSecuritySection`: enabled, unlock (shown only for a locked account, sent as `unlock: true`), mobile verified, "ask to change the password" (sent as `promptChangePassword`), reset password. Each switch is off for a viewer without its own permission (`enable-disable`, `unlock`, `prompt-change-password`, `update.basic`), because the backend asks for each. `NewUserSecuritySection`: only "enabled", and the sentence of the brief on the mailed password. No "email verified" anywhere.
  - A changed email warns "{name} is signed out and must verify the new address before signing in again", with Undo.
  - The picture: the form shows the saved one through its address, sends a new one as a data URL made small enough first (`shrinkImage`, 100 KB), and an empty text to take it away. `AvatarUpload` no longer has its own 2 MB limit.
  - The edit and the view page read through `userQueries.detail` and show `ProblemState` (not found, no access, no connection). The view page reads again every 30 seconds. `/admin/users/new` shows `NoAccess` to a viewer without `security.users.create`.
  - `e2e/00-user-form.spec.ts`: 8 tests on the real backend. Unit tests: `_lib/__tests__/user-form.test.ts` (29), `_hooks/__tests__/userDuplicates.test.ts` (5), `hooks/admin/__tests__/useNameAvailability.test.tsx` (4), one more in `useVersionedEdit.test.tsx`.
- **Where the pattern did not fit, and what I did** (each is small; say so if you want it otherwise):
  - The design gates the access section with `<Can permission={P.users.updateAccess}>`. The backend gives roles and permissions only for the superadmin and system users, whatever a user holds: a users administrator who holds `security.users.update.roles-permissions` got 403 "You are not allowed to update roles". (`UserService.java:311` says the permission is "seeded still and gives nothing".) So the section is shown by `viewer.canGiveAccess`, which T00-11 made for this, and never on one's own account (`user-self-access-update-not-allowed`).
  - `useVersionedEdit` takes its rules also as a function of the held values (`schema: (held) => rules`), for a rule that depends on what is saved. The user form needs it three times (BF-00-39, BF-00-41). One test added.
  - The design's page shows `ProblemState` whenever the read is in error. A read that fails later (the tab is looked at again while the backend is down) would then take the form away with what was typed. The page shows the form whenever it has the user, and the problem only when it has none.
  - The form does not wait for a fresh read when the user is in the cache. It is then filled from what the cache has and says "changed elsewhere" a moment later if that was old; a save is refused, never wrong.
- **Shared pieces added (track 00's own folders):**
  - `components/common/admin/ControlledFormField.tsx` and `ControlledToggleField.tsx`: `FormField` and `ToggleField` for a react-hook-form form (value, error and the "changed" mark from the form). `FormField` got `inputRef`.
  - `lib/forms/show-problem.ts`: `showProblemOnForm` (violations to their fields, anything else as the backend's sentence, routed problems left to the app) and `tellReadProblem`. `useVersionedEdit` uses them; the creation form does too.
  - `hooks/admin/useNameAvailability.ts` no longer calls a name "available" when the check failed (ui-status A2.6): it then says nothing. The roles and permissions forms of track 50 use the same hook and get the same.
  - `FormErrorSummary` takes the focus when it appears, not each time a field is put right: it took the cursor out of the field being typed in.
  - `AvatarUpload`: `savedAddress` (a picture the backend keeps), `disabled`, and the shrinking. The sign-up, the OIDC form and the profile page use it too and now send pictures of at most 100 KB; their own calls are still the legacy ones (track 10).
- **Found on the way:**
  - **BF-00-39:** an empty `roles` or `permissions` list counts as not sent, so the last role cannot be taken away; the request is answered 200 and changes nothing. The form refuses it at the field.
  - **BF-00-40:** a taken username or mobile number is refused as "The request conflicts with existing data", without a field. Both forms ask the availability call which value is taken and mark it.
  - **BF-00-41:** a mobile number cannot be removed (`mobileNo: ""` is a 400). The form says so instead of sending it.
  - A changed mobile number is always saved as not verified, whatever is sent with it (`UserService.java:832`). The form shows the switch off and locked while the number differs, and holds "not verified" after the save.
  - Checked and not a finding: an email another user has is refused on an update as on a creation (409, "A user with this email address already exists"), in capitals too. My first probe read the opposite; it had compared with the superadmin, who is not in the users list.
  - Seen once and not followed: four users created at the same moment with the same mobile number answered two `conflict` and one "Someone else changed this at the same moment; reload and try again".
- **Files beyond the list:** `users/_hooks/{useUserCreation.ts,userDuplicates.ts}`, the shared pieces above, `hooks/useVersionedEdit.ts` and its test.
- **Not done here, by the plan:** the reset-password button and the delete zone of the edit form still call the legacy client (`useUserActions`); reset password is one of the calls ui-status A2.1 says is broken. T00-24 puts the actions on the new API. The delete zone already shows only with `security.users.delete`.
- **Checked in the browser against the real backend** (Edge; nothing mocked): `npm run e2e -w @oxneer/web`, 28 passed in 1.4 minutes. The form spec: two browsers open one user, the first saves `{firstName}` with `If-Match: "0"` (200), the second's `{lastName}` with `"0"` is answered 409 and opens the dialog, "Reload and keep my changes" shows the first one's name with the typed one, and the save with `"1"` is answered 200; "Discard my changes" takes the other version; a form left open shows the notice after the page reads again and keeps what was typed; the form's own rule sends nothing, an email the backend refuses (two dots) shows "must be a well-formed email address" at the field, a taken email and mobile number are named at theirs; a user is created with exactly `username, emailId, firstName, lastName, enabled`, a taken username is told while typing; the superadmin gives a role and the request holds only `roles`, a users administrator sees no access section on the edit or the new page and saves a name; a 1.4 MB bitmap is sent as a JPEG under 100 KB, shown from the backend's address after a reload, and taken away; an unknown id shows "This user was not found" on the edit and the view page.
- **How the spec reads what the page sends:** Playwright cannot read the body of a request sent as a `Request` object, so the page keeps a copy of each write (`keepWrites`, a wrapper around `fetch` that passes everything on unchanged). The statuses and the `If-Match` header are read from the real request.
- **Looked at** in dark and light at 1440 and 390: the new form (empty, with errors, its access and security sections), the edit form (as opened, the access and security sections, changed elsewhere, the conflict dialog, after "reload and keep") and the view page. Nothing is wider than the screen; the only console message is the browser's own line for the 409.
- **Mutations:** 21 mistakes planted one at a time, 21 caught (a change that sends every field, roles offered to everybody on either form, a duplicate not named, no problem state on the edit or the view page, no email warning, a picture that cannot be removed, is not shrunk or is not shown, a taken username not told or a free one called taken, no error summary, no error beside a field, "reload and keep" that drops and "discard" that keeps, no notice, a creation with a flag the backend does not know, a picked role lost, a changed number left verified, a lock sent).
- **Not checked in a browser:** the unlock switch (no account is locked; `userChange` is unit-tested and T00-24 unlocks one); the switches a viewer lacks the permission for (every seeded role that opens the page holds all of them); "Create & add another"; the access section on one's own account (the superadmin is not in the list, and nobody else may give access).
- `npm run typecheck`, `npm run lint` (51 and 1 warnings, as before), `npx jest` in `apps/web` (1,024) and `check-ui-rules` (0 in 92 files) pass.

### T00-24 Pattern: user actions by permission

- **Status:** done (2026-12-24)
- **Sources:** ui-status A2.1, A2.2, A2.8; UI-CHANGES 2026-12-24 (the fixed delete-confirmation text).
- **Files:** `admin/users/_lib/user-actions.ts` with tests, `_components/UserActionsMenu.tsx`, `_hooks/useUserActions.ts`, `apps/web/e2e/00-users.spec.ts`.
- **Done when:** the journey spec passes: create a user, read the welcome mail, edit, disable, enable, reset the password, delete. A viewer without `security.users.delete` sees no delete; the viewer's own row shows delete disabled with its reason.
- **Done:**
  - `_lib/user-actions.ts` is the feature's table of actions: `userActions(user, viewer)` answers what is offered, in the order of the menu, and what is offered but disabled with its reason (delete and "Manage access" on one's own account). `bulkUserActions(viewer)` the same for the bulk bar, `deleteWarning(user)` the backend's fixed text. Nothing else in the feature asks for a permission of an action.
  - `UserActionsMenu` draws the table with `ActionMenuItem`; it shows no trigger when nothing is left for it. The buttons outside the menu ask the same table (`useUserActionStates`, `isOffered`): the row's edit button (`UserRowActions`, new), the drawer's "Reset password", "Edit user" and "Manage", the view page's "Reset password", "Edit user", "Edit" and "Manage access", the edit form's access section and danger zone. The bulk bar shows Enable and Disable with `update.enable-disable`, "Assign role…" to who may give access.
  - `useUserActions` is on the new API and takes no options: enable, disable, unlock (`unlock: true`, where the old code sent `accountNonLocked`), assign a role, reset the password (`POST /users/{id}/password-reset`, the call ui-status A2.1 names as broken) and delete. It reads the lists again itself. A refusal is said in the backend's sentence; of several in a bulk change the number is said; what the app routes itself (a lost permission, an ended session) is not said twice.
  - `DeleteUserDialog` shows the fixed text of UI-CHANGES and asks for the username.
  - The UI's own rule "a superadmin can't be deleted" is gone (`isSuperAdmin`): the backend has no such rule, and the superadmin is in no list.
- **Where the task's words did not fit the backend:** "the viewer's own row" does not exist. The list never holds the caller (BF-00-43). The disabled delete with its reason is shown, and tested, where one's own account is reached: the menu of its view page and the danger zone of its edit form.
- **Where the pattern did not fit, and what was done:**
  - **A row has no version** (BF-00-42). A row action reads the user and sends the version of that read (`changeUser`). So `If-Match` protects a form (T00-23), not a row action.
  - **A form action beside the save changes the record too.** The password reset moves the user's version ("0" to "1", probed), and the edit form then said "Someone else changed this user" about its own action, or answered the next save with the conflict dialog. `useVersionedEdit` has `actBeside(act)` for it: it runs the action, takes the new version keeping what is typed, and the form does not save until then (`isActingBeside`). Three tests in `useVersionedEdit.test.tsx`.
- **Found on the way, and fixed, in shared code:**
  - **An open row menu closed whenever the list was read again**, that is every 30 seconds since T00-22, and with it any focus inside the table. The page builds its columns on every render to pass them its handlers, and TanStack's `flexRender` draws each `cell` function as a component of its own: new function, new component, mounted again. `DataTable` now calls a column's `cell` and `header` from two components of its own (`CellContent`, `HeaderContent`), so a cell keeps its place whatever the page passes. This holds for every list that uses `DataTable` (auctions, roles, listings, metadata). Tests: `data-table/__tests__/DataTable.test.tsx` (3) and one in the spec, which failed before the change.
  - **A user's bank accounts were asked for whoever looked**: for a viewer without `security.users.bank.details.read` the view page got a 403, showed "Bank accounts 0" and an error in the card. The tab and the card, there and in the drawer, show only with the permission, and the call is not made without it.
  - **`npm run lint` failed after a failed Playwright run**: ESLint read the trace viewer in `apps/web/playwright-report` (133 errors, none in our code). `apps/web/eslint.config.mjs` ignores `playwright-report` and `test-results` now.
  - `passwordIn` (`e2e/support/mail.ts`) reads the reset mail too ("New password"). `seedRole` (`e2e/support/seed/users.ts`, new) makes a role with exactly the permissions a test needs: a role's name takes no digit, and its label and description are unique (BF-00-45).
  - `tellReadProblem` is `tellProblem` (`lib/forms/show-problem.ts`): the row actions say a refusal with it too.
- **Findings:** BF-00-42 (no version on a row), BF-00-43 (the list leaves out the caller, and no document says so), BF-00-44 (an administrator can disable their own account), BF-00-45 (a role's description is unique). None blocks.
- **Checked in the browser against the real backend** (Edge; nothing mocked): `npm run e2e -w @oxneer/web`, 36 passed. `e2e/00-users.spec.ts`, 8 tests:
  - the journey: a user created through the form, the password read from the welcome mail, the last name changed, disabled and enabled from the row's menu (the saved user read back each time), a new password mailed (another one than the first), deleted after the fixed text and the typed username; `GET /users/{id}` then answers 404 `user-not-found`;
  - a locked account is unlocked from its row, and an account that is not locked has no "Unlock account";
  - an open row menu stays open, the same element, while the list is read again;
  - a role made for the test with read, `update.basic` and `update.enable-disable`: the menu is "View details" and "Disable account", the disable works, the view page has no reset and no bank accounts, the edit form no danger zone and no reset, no call of these pages is refused, and the backend answers its `DELETE` 403;
  - a role with read and `update.reset-password`: no edit button on the row, in the drawer or on the view page, no bulk action, no menu on the view page;
  - one's own account (a staff user with `security.users.admin`, in a browser of their own): not found in the list; on its view page "Delete user…" is `aria-disabled` with "You can’t delete your own account" and does nothing when chosen; on its edit form the button is disabled with the reason; no `DELETE` is sent; the backend's own answer is 403 `user-self-delete-not-allowed`;
  - a password reset from the edit form keeps what is typed, shows no "changed" notice, and the save after it is no conflict;
  - two users disabled at once, the change undone, and a role given to both (each read back).
- **Looked at** in dark and light at 1440 and 390: the row menu of the superadmin and of the limited editor, the delete dialog, the bulk bar, the editor's view page and edit form, one's own view page with the disabled delete and its tooltip, one's own edit form. Nothing is wider than the screen; the tooltip shows in all four.
- **Mutations:** 31 wrong lines planted one at a time (the table, the hook, `DataTable`, `actBeside`, the gates of each button outside the menu, the dialog's text): 30 caught at once, one survived (a routed refusal counted into a bulk change's failures) and is caught by a test added for it.
- **Not checked in a browser:** "Manage access" disabled on one's own account (only the superadmin and system users may give access, and the superadmin is in no list and has no page; unit-tested); a refusal of a row action shown as a toast (unit-tested with the backend's recorded sentences).
- **Test data left in the database `oxneer`:** per run of the spec about ten `e2e_*` users, two roles (`test_users_editor.*`, `test_password_desk.*`) and one deleted user; from the probes `probe_ownrow.*`, `probe_reset.*`, `probe_selfdisable.*` (disabled by the probe of BF-00-44) and the role `probe_role.abcdefgh`.
- `npm run typecheck`, `npm run lint` (51 and 1 warnings, as before), `npx jest` in `apps/web` (1,059) and `check-ui-rules` on the feature and on `components/common` (0) pass.

### T00-25 Pattern: the auction list reads and polls

- **Status:** done (2026-12-24)
- **Sources:** ui-status A.1, A.4, A.5, A.7, part 1 S1 and S5; auctioneer.md, "The auction list".
- **Files:** `admin/auctions/page.tsx`, `admin/auctions/_hooks/auctionQueries.ts` (new), `_hooks/{useAuctionsList.ts,useAuctionStatusCounts.ts}`, `_lib/{auctions-filters.ts,auction-display.ts}`, `_components/list/**`. These are track 20's files: track 00 converts only the read side here, before track 20 starts, and touches no row action.
- **Done when:** in the browser an auction seeded as PUBLISHED with its start in 10 seconds goes to Live and then to Failed on the list without a reload; the ten statuses have tabs and badges; the opening price shows with its currency.
- **Done:**
  - `_hooks/auctionQueries.ts` is what the list reads, as `userQueries` is for Users: `all`, `list(query)` and `count(statuses)`. The list asks for `X-Expand: unit` (A.4), keeps the rows before while another page or filter loads, and is read again by `auctionListInterval` (S5): every 5 seconds while an auction on the page is live, every 30 otherwise, not at all once every auction on the page has ended.
  - `auctionListInterval(page, now)` (`lib/polling.ts`) reads fast for one case more than before: a PUBLISHED auction in its last minute before the start, or past it with the status still to follow. Without it the done-when could not hold: the list read every 30 seconds and showed "Published" up to half a minute into the live time. `auctionViewInterval` uses the same test (`isAboutToStart`).
  - `useAuctionsList` is on TanStack Query with the mechanics of `useUsersTable`: `problem`, `hasRowsReadBefore`, `isLoading`, `isReading`, `refresh` (invalidates everything under `auctions`), a page behind the end turns to the last page. `useAuctionStatusCounts` is `useQueries` over the tabs, read again every 30 seconds. When a row of the page on the screen has another status than at the read before, or the page holds other auctions, the counts are read again at once, so the tabs do not disagree with the rows for up to 30 seconds.
  - S1: `_lib/auction-display.ts` reads the status with `statusNameOf`. `auctionStatus` (which read the key `type` as the status), `auctionCurrency`, `openingPrice` and `plural` are gone.
  - A.1 and A.5: the tabs are the design brief's ("Useful tabs"): All, Drafts (`DRAFT`, `SCHEDULED`), Upcoming (`PUBLISHED`), Live, Waiting for my decision (`CLOSED`), Needs settling (`AWARDED`), Ended (`SETTLED`, `FAILED`, `UNFULFILLED`, `CANCELLED`). Each of the ten statuses is under one tab; a test holds that against `AUCTION_STATUSES`. `toAuctionQuery` (was `toApiFilter`) gives a typed `AuctionQuery` and leaves out what is not set. An address with a tab that is gone (`?status=scheduled`, `published`, `cancelled`) opens "All".
  - The rows are typed with the generated `Auction`: the badge is `AuctionStatusBadge` with the backend's word, the price is `Money` with `settings.currency` (A.4), the start is in the viewer's zone (`formatDate`, `formatTimeOfDay`), and "Ends in" of a live auction is a `Countdown` to `closesAt` (A.7).
  - The page shows a failed read as the Users page does: `ProblemState` with "Try again" when nothing was read, and above the rows "The list could not be read again. It shows what was read last." when a later read fails. The refresh button turns while a read is under way.
  - On a phone the strip of tabs is moved to the chosen tab, also when the address names it and as the counts come in (each count pushes the tabs after it).
- **Moved to shared code, because the auction list was the second user:** `lib/pages.ts` (`lastPageOf`, `isBeyondLastPage`, over any `Page`) and `hooks/admin/usePageOf.ts` (a page number belongs to the list it was turned in). `useUsersTable` and `users-list.ts` use them; their tests moved along.
- **New in the seed:** `seed.auctionAboutToRun()` (`seedAuctionAboutToRun` in `e2e/support/seed/auctions.ts`): a PUBLISHED auction that starts in 12 seconds, takes offers for 15 and gets none. It answers at once, for a test that watches a screen follow the backend's clock.
- **The row actions, which this task does not touch:** `useAuctionActions.ts` and `AuctionActionsMenu.tsx` changed only in the type of the auction they are handed. But reading the status right has an effect on them: the row menu offers Edit, Set schedule, Publish, Cancel and Delete by status again (before, no status was recognised and the menu was "View details" alone). Tried in the browser on seeded auctions: **Publish, Cancel and Delete from the row are each refused with 403**, "Your page has no valid security token. Reload the page and try again" (the old client sends `PUT /publish`, `PUT /cancel` and `DELETE` without the token), and say so in a toast. Nothing is changed by them. They are T20-01, with A.2, A.3, A.6 and A.8.
- **Where the task's words did not fit:** "its start in 10 seconds" is 12 in the seed: publishing and two participants joining take a few seconds of them, and the test wants to see "Published" first.
- **BF-00-38 on this list (the task T00-22 left here):** every page of `GET /auctions` read in turn, with 343 auctions: without `sort`, with `sort=title,asc` and `sort=title,desc`, at 16 and at 5 a page, and the 34 drafts alone: each auction came exactly once. The order is still not unique in principle (`Sorting.tieBreakers(sort, start time desc)`, `AuctionRepositoryImpl.java:227`): auctions with the same start and title have no fixed place. And the UI cannot help itself here as it does for users: `sort` takes `title` only. Written into BF-00-38.
- **Findings:** BF-00-46 (the label of an access and of a direction is a sentence; the row shows a word of its own), BF-00-47 (no call counts auctions by status; seven requests per read of the tabs). BF-00-38 extended. None blocks.
- **Checked in the browser against the real backend** (Edge; nothing mocked except a cut connection): `npm run e2e -w @oxneer/web`, 42 passed. `e2e/00-auctions-list.spec.ts`, 6 tests:
  - an auction about to start shows "Published", then "Live" with "Ends in" counting to the backend's `closesAt` (within 3 seconds of it), then "Failed", on one load of the page; while it is live the list is read at least twice (the 5 seconds), and after the end not once in 33 seconds;
  - each of the ten seeded statuses is found under its tab, which asks the backend for that status, with the badge of the status and the backend's word;
  - every tab shows the backend's total for its statuses and only rows of those statuses;
  - the request carries `X-Expand: unit`, the price reads `₹10,000.00` for an auction the backend answers with `INR` and 10000, the tags read "Public" and "Forward" with the backend's sentence as tooltip, the row's actions are on the screen without scrolling sideways, the start shows; a draft reads "Not scheduled" and has its price;
  - the rows' places show while the first answer is on its way; with the connection cut, a later read keeps the rows and says they are old, and a first read says "The server could not be reached" with "Try again", which reads the list;
  - on a phone the auctions are cards with badge, price and countdown, the chosen tab is in view once the counts are shown, and nothing is wider than the screen.
- **Looked at** in dark and light at 1440 and 390: the list, the Live tab with its countdowns, the Ended tab, the row menu of a scheduled auction. Nothing is wider than the screen, the console has no error. The look found two things the tests had not, both fixed and tested since: the tags pushed the row's actions out of the table (BF-00-46), and on a phone the chosen tab sat outside the strip.
- **Tests:** `_lib/__tests__/auctions-filters.test.ts` (15) and `auction-display.test.ts` (5), `_hooks/__tests__/useAuctionsList.test.tsx` (14), `_components/list/__tests__/AuctionListCells.test.tsx` (8, among them the countdown with a close that a soft close moved), `lib/__tests__/pages.test.ts` (4), `hooks/admin/__tests__/usePageOf.test.tsx` (3), `lib/__tests__/polling.test.ts` (19).
- **Mutations:** 39 wrong lines planted one at a time (the polling rule, the page helpers, the tabs, the query, the counts, the hooks, the cells, the page's two error states): 33 caught at once. Five survived and are caught by tests added or sharpened for them: a page that holds rows behind the count of pages; other auctions in the same statuses; the countdown to the scheduled end (the seed has no soft close, so the browser could not tell; a component test does); the fast read while live and the stop after the end (the browser test let a 30-second read pass for both). One is equivalent (the comparison of the rows in `useCountsFollowTheRows`, which the effect's dependencies already make).
- **Not checked in a browser:** a soft close moving the countdown (no seeded auction has one; component test); the turn to the last page when the page shown is gone, and the counts read again when a row moves (hook tests).
- **Not done here, by the task's line:** `sort` by title and the `listings` filter (A.9), "since" on the status, the real start, the standing price, the auctioneers (the section's "Not built yet"), and the row actions: track 20.
- **Test data left in the database `oxneer`:** per run of the spec one more auction that ends FAILED (the ten of `seed.auctionsToRead()` were made before this task too); from the probe of the row actions five auctions `Seeded … auction.*` (a scheduled, two published, two drafts), unchanged by the refused actions.
- `npm run typecheck`, `npm run lint` (51 and 1 warnings, as before), `npx jest` in `apps/web` (1,096) and `check-ui-rules` on the list, the page and the Users feature (0) pass.

### T00-26 Write the pattern down

- **Status:** done (2026-12-24)
- **Sources:** T00-22 to T00-25.
- **Files:** `.claude/skills/admin-screen/SKILL.md`, `.claude/skills/run-web/SKILL.md`, `CLAUDE.md`.
- **Do:** also correct the `run-web` skill: `/sign-in` instead of `/login`, the backend started by `scripts/backend.mjs`, a seeded user instead of a mocked API (moved here from T00-01).
- **Done when:** the skill names the real files of the Users feature for a query, a versioned form, an action table and a journey spec, and `CLAUDE.md` names the commands `backend`, `api:pull`, `api:check`, `seed:demo`.
- **Done:**
  - `admin-screen`: a new section 2, "The data pattern", is a table of what to mirror: a query (`users/_hooks/userQueries.ts`), a list (`useUsersTable.ts`, `users-list.ts`, `usePageOf`, `lib/pages.ts`), a list a job moves (`auctions/_hooks/auctionQueries.ts`), a versioned form (`hooks/useVersionedEdit.ts`, `UserEditForm.tsx`, `[id]/edit/page.tsx`, `_lib/user-form.ts`), a create form (`useUserCreation.ts`), an action table (`_lib/user-actions.ts`, `useUserActionStates.ts`, `UserActionsMenu.tsx`, `UserRowActions.tsx`), row and bulk actions (`useUserActions.ts`), and the specs (`e2e/00-users.spec.ts` the journey; the list, form and auction-list specs). The scaffold, the list page's two failed-read states, what `DataTable` keeps mounted (T00-24), the unique order of a paged list (BF-00-38), the shared display pieces and a section on tests are brought to what the track built. The rule on `toast.error(getApiErrorMessage(…))` is gone with the old client.
  - `run-web`: the backend by `scripts/backend.mjs` with its five commands and whose backend may be stopped; the page is `/sign-in`; a signed-in user is a seeded one in a temporary spec (`browseAs`, `seed`), with an example; the mocked API and the user planted in `localStorage` are gone, and the skill says why a mocked check is not a check. What a look is for is said with the two things the look of T00-25 found.
  - `CLAUDE.md`: the commands `node scripts/backend.mjs …` (`npm run backend -- <command>`), `npm run api:pull`, `npm run api:check` and `npm run seed:demo`, that the Playwright run is on the real backend, and one line that sends from the feature folder convention to the data pattern.
- **Checked:** every file and name the two skills mention exists (listed and searched). The example spec of `run-web` was written out and run exactly as it stands in the skill: passed, 0px wider than the screen, no console error; it was deleted again. `npm run backend -- status` answers what runs and who started it; `npm run api:check` says "The generated types match the snapshot." Prettier passes on the three files.
- **`CLAUDE.md` and the user's own change:** the file held an uncommitted section of the user's ("Git rules"). The commit holds this task's lines only; that section is still in the working tree, uncommitted, as it was. It allows a push to any branch but `main`; `plans/ui/README.md` says "Never push" for these sessions. This track pushed nothing.
- No code changed: no typecheck, lint or test depends on these three files.

### End of the track: the UI review (2026-12-24)

The `ui-review` skill over what the track built or converted: the Users screens, the auction list, and the shared pieces under `components/common`.

- **Pass 1, tokens:** `check-ui-rules` over the Users feature, the auction list and `components/common`: 0 violations in 169 files. Six hand-rolled text buttons ("Clear all" twice, "Reset these" twice, "Undo", "Manage") are one shared `TextAction` now (`components/common/admin/TextAction.tsx`, the `Button` primitive's link variant, as the auction view page already writes such an action). Looked at in dark and light at 1440 and 390: they look as before.
- **Pass 2, structure:** nothing to change: one `PageHeader` with one primary action on each list, statuses as pills from a tone map.
- **Pass 3, states:** covered task by task (T00-22 to T00-25) and held by the specs: skeleton, empty with and without filters, nothing read, a later read failed, busy buttons.
- **Pass 4, responsive and a11y:** every icon-only button of the target has an `aria-label`; every sheet and dialog has a title; nothing is wider than a phone.
- **Left alone, on purpose:**
  - four raw `<button>` elements that are regions and not controls a `Button` would fit: the title area of a card (`UserCard`, `AuctionCard`), a sortable header of `DataTable`, the username suggestions. Each has a focus ring.
  - the contrast of a pill's text in the light theme (`design/contrast.md`: success 3.58, warning 2.68, destructive 4.11, info 4.40 against 4.5) and of destructive text on a card in the dark theme (3.70). These are token values in `packages/ui/src/globals.css`, which is no file of this track; every pill of the app has them.
  - `design/DESIGN.md` still names `toast.error(getApiErrorMessage(…))` for errors. It is right for the screens tracks 10 to 50 have not converted yet, and wrong for the pattern (`ProblemState`, `tellProblem`); the line changes with T00-90.
- **A test made honest on the way:** "every tab counts its auctions" compared the tab with a total read apart from the page, while other workers made auctions: it failed once in a full run (414 against a count read 30 seconds before). It now compares each tab with what the backend answered to the page's own count of that tab's statuses; two wrong lines planted in the counts are caught by it.
- `npm run typecheck`, `npm run lint` (51 and 1 warnings), `npx jest` in `apps/web` (1,096), `check-ui-rules` (0) and `npm run e2e -w @oxneer/web` (42 passed, twice in a row) pass.

### End of the track: the code review (2026-12-24)

A code review over the track's commits (`e31d2d3^..HEAD`) found six things. Each was checked against the code and the backend before it was changed, and each fix has a test that failed first.

1. **`lib/routes.ts`, a way out of the site through `callbackUrl` (confirmed, fixed).** A browser drops a tab and a line break from an address, so `/\t/elsewhere.test` is read as `//elsewhere.test`: another site. `isPathOfThisSite` now refuses control characters and a backslash, and asks the browser's own reading (`new URL`) whether the path stays here. Tests: `lib/__tests__/routes.test.ts` (26).
2. **`app/(auth)/change-password/page.tsx`, a change that worked shown as one that failed (confirmed, fixed in what this track added).** T00-10 put `await refresh()` into the `try` of the change; the backend ends the session with the change (UI-BACKEND-INTEGRATION.md, "One session per user"; `UserApi.java:728`), so the re-read failed and the page said "Failed to change password". The page now forgets the user and goes to `/sign-in` with "Password changed. Sign in again." through a new `endSessionHere(client, why)` in `lib/query-client.ts`, which `sessionEnded` uses too. Test: `lib/__tests__/query-client.test.ts`. **Not seen in a browser:** a spec for the journey was written and failed for another reason, the page's own call: `POST /users/me/change-password` through the legacy client is refused `403 csrf-token-invalid` (ui-status S7 item 1). That call is T10-07's, so the spec was taken out again; its seed stays for T10-07 (`seedInvitedStaffUser` and `newPassword` in `e2e/support/seed/users.ts`). The same shape on `/verify` (two re-reads in the `try` of the proof) and on the profile page was left: there the backend keeps the session, so only a lost connection between the two calls shows the wrong sentence, and both pages are rebuilt by T10-03 and T10-08.
3. **`lib/query-client.ts`, sign-in and a page sending a person back and forth (confirmed, fixed).** `notSignedIn` went to sign-in and kept the user in the cache; the sign-in form sends a signed-in person on, the page is refused again, for up to the session query's minute. It forgets the user first now. Test: `lib/__tests__/query-client.test.ts`.
4. **`components/common/auction/AuctionNavbar.tsx` and `app/(main)/profile/page.tsx`, a broken picture (confirmed, fixed).** T00-10 passed `profilePictureUrl`, an address relative to the API, as a whole address: the browser asked the web server for it. The navbar passes it as `pictureAddress`, the profile page as `savedAddress`. Spec: `e2e/00-public-navbar.spec.ts` (failed with `src="/api/v1/users/me/profile-picture?v=…"`, and again with the profile line put back).
5. **`admin/users/_lib/user-form.ts`, a user who could not be disabled (confirmed, fixed).** `userChangeRules` held every field to its rule on every save, so a user whose saved name is empty (the backend leaves a name it does not have as null) could not be enabled, disabled or unlocked, least of all by a viewer who may not edit the name. A field is held to its rule once it is changed; what is saved is not the form's to refuse. Tests: `_lib/__tests__/user-form.test.ts` (33). Not seen in a browser: no call makes a user without a name.
6. **`AuctionNavbar.tsx`, "Admin panel" leading to a refusal (confirmed, fixed).** The link is shown to whoever may enter the admin, and led to `/admin/users`, which an auctioneer may not open. It leads to `ROUTES.admin`, which opens the first area the person has. Same spec as 4: an auctioneer lands on `/admin/auctions`.

- **Files of other tracks, the smallest change each:** `app/(auth)/change-password/page.tsx` (track 10: the lines T00-10 added), `app/(main)/profile/page.tsx` (track 10: one property), `components/common/auction/AuctionNavbar.tsx` (track 40: two properties, two addresses).
- **New in the seed:** `e2e/support/pictures.ts` (`ONE_DOT_PNG`, moved out of `00-users-list.spec.ts` for a second spec).
- `npm run typecheck`, `npm run lint` (51 and 1 warnings, the baseline), `npx jest` in `apps/web` (1,110), `check-ui-rules` over the changed screens (0) and `npm run e2e -w @oxneer/web` (43 passed) pass.

### T00-27 A lane has its own port

Added on 2026-12-26 with T00-28 and T00-29. Why: three lanes on one machine would otherwise all start their dev server on port 3000, Playwright would reuse whichever answers there (so one lane's journeys would run against another lane's code), and the backend lets a browser call from `http://localhost:3000` only.

- **Status:** done (2026-12-26)
- **Sources:** `README.md`, "Running the lanes"; `../oxneer/iam/src/main/java/com/neolama/oxneer/iam/config/{CorsProperties.java,SecurityConfig.java}` (the bean `corsConfigurationSource`); `../oxneer/app/src/main/resources/config/application.yml`, `oxneer.cors`.
- **Files:** `apps/web/package.json` (the `dev` script), `apps/web/playwright.config.ts`, `scripts/backend.mjs` (`LAUNCH_ARGUMENTS`).
- **Do:**
  - The dev server's port comes from `OXNEER_WEB_PORT`, 3000 when it is not set. The command must work in cmd, PowerShell and bash, so the port is read by a small Node script or by `next dev`'s own `PORT`, not by shell syntax.
  - `playwright.config.ts`: `APP_URL` is `PW_BASE_URL`, else `http://localhost:<OXNEER_WEB_PORT>`, else port 3000. `workers` is `PW_WORKERS` when set.
  - The backend is started with one more launch argument, `--oxneer.cors.allowed-origin-patterns=http://localhost:*`. A launch argument changes no file of the backend, like the five that are there.
- **Check first:** start the backend with the argument and call it from a page on port 3030. Read on 2026-12-26, not run: `SecurityConfig.corsConfigurationSource` sets both the patterns and the allowed origins when both are there, so `http://localhost:3000` from `oxneer.frontend-url` stays allowed and the pattern adds the other ports. If the running backend does not take the pattern, stop: it is a finding (BF-00-…), and until it is answered the lanes take turns on port 3000.
- **Done when:** dev servers on 3000 and 3030 run at the same time, a person signs in on both in the browser, and the console shows no CORS error; `npm run e2e -w @oxneer/web -- 00-smoke` passes on each port.
- **Done:**
  - `scripts/web-dev.mjs` (new) starts `next dev` on `OXNEER_WEB_PORT`, else 3000, and refuses a value that is no port; the `dev` script of `apps/web` runs it. `turbo.json` passes the variable to the `dev` task: turbo hands a task only the variables it is told of, so `npm run dev` from the root started on 3000 whatever was set (seen, then fixed).
  - `apps/web/e2e/support/app-url.ts` (new): `APP_URL` (`PW_BASE_URL`, else the port of the checkout) for both Playwright configs, and `appAddress(path)`. `playwright.config.ts` takes `workers` from `PW_WORKERS`.
  - `scripts/backend.mjs`: the launch argument `--oxneer.cors.allowed-origin-patterns=http://localhost:*`.
- **Checked first:** the running backend takes the pattern. A preflight from `http://localhost:3030` is answered 200 with `Access-Control-Allow-Origin: http://localhost:3030` and `Access-Control-Allow-Credentials: true`; `http://localhost:3000` is allowed as before; `http://elsewhere.test` gets 403 "Invalid CORS request". No finding.
- **Checked:** dev servers on 3000 (this checkout) and 3030 (the worktree `../oxneer-ui-30`) listened at the same time while each ran `00-smoke`, `00-lanes`, `10-sign-in` and `10-sign-in-code`: 25 passed on each. Both sign a person in through the form. A look on 3030 read the console and every refused answer after a sign-in: no CORS error, no failed request; the one 401 (the visitor's session) and the four 403 of `GET /auctions/public` (the home page, track 40's) are the same on 3000.
- **More than the task named, each found by the check:**
  - **Four addresses in track 10's specs named port 3000** (`10-sign-in.spec.ts`, `10-sign-in-code.spec.ts`): they are `appAddress(…)` now, or no lane could run them.
  - **`askForSignInCode` in `10-support.ts` (track 10's):** with two dev servers at work a click on "Sign in with a one-time code" came before the page's script had taken the page over, and did nothing; the spec then waited 90 seconds for the code form. The helper makes the choice until the form is there.
  - **`Profile.test.tsx` (track 10's; shared change 7 of `20-auction-setup.md`):** "a copy read earlier is not what the form starts from" failed in every run of the whole suite with 11 workers (this machine has 12 cores), and passed alone or with 6. Not the form: the test wrote the cached copy without a time, so it was read "now", and when the page opened in the same millisecond the copy counted as read for this visit. The copy is written as read a minute ago. Three whole runs with 11 workers: 2,501 passed each.
  - **`JEST_WORKERS`** (`apps/web/jest.config.ts`, passed on by `turbo.json`): jest takes every core but one, and three lanes that each do would need more memory than the machine has. A lane is started with it, as with `PW_WORKERS`.
  - **The backend's heap** is said by the script (`-Xmx3g`, as a JVM argument of the launch): the terminal this session runs in sets `JAVA_TOOL_OPTIONS=-Xmx1536m`, which held the one backend of three lanes at 1.5 GB. Seen after the restart: `MaxHeapSize` 3 GB.

### T00-28 A lane uses the backend of the main checkout

- **Status:** done (2026-12-26)
- **Sources:** `README.md`, "Running the lanes"; `scripts/backend.mjs` (`STATE_DIR`, `isStillOurs`, `start`); `apps/web/e2e/support/{global-setup.ts,mail.ts}`.
- **Files:** `scripts/backend.mjs`, `apps/web/e2e/support/mail.ts`, a test of the address mapping.
- **Do:**
  - `STATE_DIR` is `OXNEER_BACKEND_HOME` when it is set. A lane then finds the state file of the running backend, so `start` (and with it the global setup of `npm run e2e`) answers "already running", and the lane reads the mails of the one sink. `mail.ts` takes its folder from `OXNEER_MAIL_DIR`, else from `OXNEER_BACKEND_HOME`, else from its own checkout.
  - `stop`, `reset` and `build` refuse with a clear sentence when `OXNEER_BACKEND_HOME` points outside the checkout the script is in: only the main checkout ends, resets or rebuilds the backend.
  - A link taken from a mail names `http://localhost:3000` (the backend's `oxneer.frontend-url`). Whoever follows one in a journey opens its path and query at the run's own `baseURL`: one helper in `mail.ts`. No spec follows a link yet (track 10's take the code out of the mail); the first that do are T30-12, T40-05 and T40-06.
- **Done when:** from a second worktree with the three variables set, `node scripts/backend.mjs status` says the backend was started by this script, `stop` and `reset` refuse and the backend still answers, and `npm run e2e -w @oxneer/web -- 10-sign-in-code` passes on port 3030 (the port, the session and the shared mail folder in one run). In the main checkout without the variables everything behaves as before.
- **Done:**
  - `scripts/backend.mjs`: the state folder is `OXNEER_BACKEND_HOME` when it is set. A checkout that uses another one's folder gets `status`, and "already running" from `start`; `stop`, `reset`, `build`, and a `start` while no backend runs, refuse with one sentence that names the folder and says to tell the user.
  - `apps/web/e2e/support/backend-home.ts` (new): that folder, for the mail (`mail.ts`; `OXNEER_MAIL_DIR` still comes first), the demo seed's file (`seed/demo.ts`) and the kept sessions (`session.ts`).
  - `mail.ts`: a mail has its `links`; `linkIn(mail, words)` takes one and `onThisApp(link)` gives its path, query and fragment, which `page.goto` opens at the run's own `baseURL`.
  - `e2e/00-lanes.spec.ts` (new): the address mapping, the links of a real mail of the backend opened on the run's own app, and the one session below.
- **Not in the task, and without it the lanes do not work: one session of the seeded administrator for every run.** The backend allows a user one session (`maximumSessions(1)` in its `SecurityConfig`), and each Playwright run signed `superadmin` in anew in its global setup. A lane that started a run would have ended the session under the runs of the other two; every seed works with that session. Now `seededAdministratorSession()` (`session.ts`) keeps the session in `<backend home>/e2e`, which the lanes share, and takes it from there for as long as the backend knows it; only when it has ended is the user signed in again, by one process at a time (a lock file). The global setup, the worker fixture and the demo seed all use it, and the demo seed no longer signs the administrator out. A worker that Playwright starts after a failure gets the live session by itself.
  - **What still ends that session:** `npm run test:live -w @oxneer/api` (each file signs the administrator in) and a person who signs in as `superadmin` in a browser. Journeys under way then fail with 401 until their workers start anew; the next run is whole again. So the live tests are run at a merge only, as "Running the lanes" says, and the lanes are told when.
- **Checked,** from `../oxneer-ui-30` with `OXNEER_WEB_PORT=3030`, `OXNEER_BACKEND_HOME` and `PW_WORKERS=3`: `status` says the backend was started by this script and counts the mails of the main checkout's folder; `stop`, `reset` and `build` refuse (exit 1) and the backend still answers; `start` says it is running. `10-sign-in-code` passes on 3030 at the same time as on 3000 (in the 25 of T00-27). In the main checkout without the variables `status`, `stop`, `start` and `npm run seed:demo` (every user and auction "kept") behave as before.
- `npm run typecheck`, `npm run lint` (0 errors, 41 warnings), `npm run api:check`, `npx jest` in `apps/web` (2,501) and every journey of tracks 00 to 20 on port 3000 (`npm run e2e -w @oxneer/web`: 187 passed in 4.3 minutes, 6 workers) pass with T00-27 and T00-28 together.

### T00-29 What three lanes would write into the same lines

- **Status:** done (2026-12-26)
- **Sources:** `20-auction-setup.md`, "Shared changes needed", 2, 4, 5 and 6.
- **Files:** `packages/api/src/index.ts`, six new `index.ts`, `packages/api/src/problem.ts`, `apps/web/src/app/{globals.css,layout.tsx}`, `apps/web/src/components/common/admin/AuctionStatusBadge.tsx`, and track 20's `PublishDialog.tsx`, `NeedsAttention.tsx` and `_lib/publish.ts` for the workarounds that go.
- **Do:**
  - An `index.ts` that exports nothing yet in each of `packages/api/src/{auction-admin,auction-public,roles,master,metadata,listings}`, exported from `packages/api/src/index.ts`. A lane then adds to its own folder and never to the shared file.
  - Shared change 2: the rule `a { color: inherit; text-decoration: none; }` of `globals.css` goes, or moves into `@layer base`; the important marks in `PublishDialog.tsx` go with it. Look at `/sign-in` ("Forgot password?", "Sign up") and at a primary `Button asChild` around a `Link`.
  - Shared change 4: `AuctionStatusBadge` takes `Pick<AuctionStatus, 'type'>`; the cast in `NeedsAttention.tsx` goes.
  - Shared change 5: the seven publish codes are in `PROBLEM_CODES`; `_lib/publish.ts` uses `problem.is(…)`.
  - Shared change 6: a toast no longer covers the wizard's sticky footer (above the footer, or at the top, for the whole app).
- **Done when:** `npm run typecheck`, `npm run lint`, `npm run api:check`, the web jest suite and the journeys of tracks 00 to 20 pass; the four changed places are looked at in the browser, dark at 1440 and light at 390.
- **Done:**
  - `packages/api/src/{auction-admin,auction-public,roles,master,metadata,listings}/index.ts` (new, each exports nothing yet) and their six lines in `packages/api/src/index.ts`.
  - Shared change 2: the rule on `a` is deleted from `apps/web/src/app/globals.css`; Tailwind's base layer gives a link its parent's colour, and a utility on the link wins. The three important marks of `PublishDialog.tsx` are gone.
  - Shared change 4: `AuctionStatusBadge`, `statusNameOf` and `statusLabelOf` take `Pick<AuctionStatus, 'type'>`; `NeedsAttention.tsx` gives `{ type }` without a cast.
  - Shared change 5: the seven publish codes are in `PROBLEM_CODES`; `_lib/publish.ts` asks `problem.is(…)`.
  - Shared change 6: the toasts are at the top, in the middle (`<Toaster position="top-center" />`), for the whole app. Not top right: a page's own actions and the account button are there.
- **Looked at,** dark at 1440 and light at 390: on `/sign-in` "Forgot password?" and "Sign up" are in the primary colour (`rgb(230, 176, 51)` dark, `rgb(204, 151, 25)` light; the heading beside them `rgb(239, 236, 231)` and `rgb(20, 24, 31)`), not underlined, as before the rule; "Edit user" on a user's page, a primary `Button asChild` around a `Link`, has the dark text on gold in both; a toast ("A new password was emailed to …") sits at the top in the middle (16 px from the top on the phone, as wide as the screen less its margins) and covers no footer; the page is not wider than the screen and the console is empty. "Edit" and "Manage access" on that page, links with `text-primary`, are gold now as they were written to be. The status badge of an entry that needs attention is drawn by the same component as before; `20-needs-attention` passes.
- **Every link of the app with a colour utility changes with shared change 2,** as that change said: it now has the colour it was given. The lanes see it on their screens; none was worked around but the three marks above.
- `npm run typecheck`, `npm run lint` (0 errors, 41 warnings), `npm run api:check`, `npm test -w @oxneer/api` (590), `npx jest` in `apps/web` (2,501) and every journey of tracks 00 to 20 (`npm run e2e -w @oxneer/web`: 187 passed in 4.2 minutes) pass.

### T00-30 An area of the admin opens for whoever may read it

Added on 2026-12-26, from the user's answer to the question of T00-11: "it depends on if the user has a read, write, delete or any other permission for a resource from the backend; the same should reflect on the UI".

- **Status:** done (2026-12-26)
- **Files:** `apps/web/src/lib/permissions.ts`, `components/admin/{nav-config.ts,admin-access.ts}` and their tests, `app/(admin)/admin/page.tsx` (lane 50's until T50-13: one name changed), `e2e/00-users.spec.ts`.
- **Done:**
  - `AREA_OPENED_BY`: each area is opened by its read permission. Every other permission of an area brings its read along, and `GET /users/me/info` lists what is brought along, so the read stands for "holds anything of this area". How the person came to hold it no longer matters. A test holds this against the `implied` lists of `GET /permissions`, for each of the backend's 76 permissions of the ten areas.
  - So an auctioneer (`auctions.admin`) now sees Users, Roles, Permissions, Categories, Listing Catalogs, Custom Forms and Listings beside Auctions; a participant still sees nothing of the admin.
  - `startNavItemFor` (was `firstNavItemFor`): a person starts in the area they hold the most permissions of, since Users would otherwise be where an auctioneer lands. Someone who holds everything starts at the first entry, as before. T50-13 gives the admin a home page; this rule holds until then.
- **For lane 50:** its lists (roles, permissions, categories, managed types, listings) are now opened by people who may only read them. A screen offers such a reader the list and the view, and no action they do not hold, as Users does (`_lib/user-actions.ts`); a page that only changes something (`new`, `edit`) shows `NoAccess`.
- **Checked:** the new journey in `00-users.spec.ts` on the real backend: an auctioneer opens `/admin` and is at the auctions; the users list shows them no "Add user" and no "Edit", the row's menu holds "View details" alone, a user's page has no "Edit user" and no "Reset password", no call of these pages is refused, and `/admin/users/new` says "You don't have access to this page". `npm run typecheck`, `npm run lint` (0 errors, 41 warnings), `npx jest` in `apps/web` (2,506) and every journey pass.

### T00-31 Two journeys that a full database failed, and an export that says when it was cut off

Added on 2026-12-26, at the merge of lane 50: the two failed in the run after the merge, and neither by the merge (it changed no file of either screen). Both failed alone as well, by what the dev database holds after a day of three lanes.

- **Status:** done (2026-12-26)
- **Files:** `app/(admin)/admin/users/_lib/export-users.ts` with a new test, `users/page.tsx`, `e2e/00-users-list.spec.ts`, `e2e/00-auctions-list.spec.ts`.
- **Done:**
  - **The users export.** One file holds at most 5,000 users (`EXPORT_LIMIT`), and the database held 5,669. The test expected everybody; worse, the screen said "Exported 5000 users" and nothing of the 669 left out. `exportUsersCsv` now answers what the file holds and how many users the backend counts for the filters, and a file that was cut off is said as a warning: "Exported the first 5,000 of 5,669 users. Search or filter the list to export the others." The journey expects the smaller of the two numbers, and that sentence when the database holds more than the limit.
  - **The auctions list.** "The row fits the table" was asserted as "its actions button is wholly on the screen", which also asks that the row is not below the fold. "Needs attention" above the table had grown to several entries (seeded auctions of earlier runs that wait for a decision; a viewer who reads every auction sees them all) and the first row stood 900 px down a window of 720. The test now asks what it means: no box around the row that scrolls sideways, nor the page, has anything to scroll (`sidewaysScrollNeededFor`). That the block can push the list off the first screen is a matter of the screen: T20-27.
- **Checked:** both journeys failed before (twice, alone too) and pass now; `npm run typecheck`, `npm run lint` (no errors), the unit tests of Users (7 suites, 98 tests, 5 of them new) and every journey (236) pass.

### T00-32 The administration's guard keeps the whole address through the sign-in

Added on 2026-12-26, at the merge of lane 30 (its shared change, T30-12).

- **Status:** done (2026-12-26)
- **Files:** `apps/web/src/app/(admin)/layout.tsx`, `e2e/30-email-link.spec.ts`.
- **Done:** someone not signed in who opens an address of the administration was sent to the sign-in with the path alone, so `/admin/auctions/<id>/view?participant=…&step=…` came back as the view without the participant and the step. The guard now names the path with its query, as `lib/query-client.ts` does for a session that ended.
- **Checked:** the last test of `30-email-link.spec.ts` asks for the whole address in `callbackUrl`: it failed before the change (the path alone) and passes after it, with the other four of the spec; `npx tsc`, eslint on the file.

### T00-33 Five shared changes of the lanes, in shared pieces a reader meets

Added on 2026-12-26, after the three merges: the lanes could not make them, since the files are not theirs.

- **Status:** done (2026-12-26)
- **Done,** each with a test that failed first (`components/common/admin/__tests__/required-and-refusals.test.tsx`, `components/admin/__tests__/nav-titles.test.ts`, `components/common/__tests__/SiteFooter.test.tsx`):
  - **The footer's account links follow the session** (track 40's shared change 6): a visitor is offered "Sign in" and "Create account", someone signed in "Profile", and neither while the session is not read. `SiteFooter` is a client component for it.
  - **A required field says so** (track 40's 20): `FormField` and `TextareaField` put `aria-required` on the control and hide the asterisk from a screen reader.
  - **`ErrorAlert` is announced** (track 30's): the box has `role="alert"` itself. The four wrappers that gave it one (`EntryDialog`, `StepDialog`, `FormStep`, `BankStep`) lost theirs, so nothing is announced twice.
  - **The way out of a question can be named** (track 30's, twice): `cancelLabel` on `ConfirmDialog` and `TypeToConfirmDialog`. Cancelling an auction (list and view) offers "Keep auction", cancelling an invitation "Keep invitation", where "Cancel" stood beside "Cancel auction".
  - **A sub-category's edit page is titled "Edit sub-category"** (track 50's 10), where the category's pattern matched it first.
- **Checked:** `npm run typecheck`, `npm run lint` (no errors), the UI rules, the web unit tests (4,339 in 249 suites), every journey (408 of 408; `30-cancel-delete.spec.ts` presses "Keep auction"); the footer seen as a visitor and signed in, dark at 1440 and light at 390.

### T00-90 After tracks 10 to 50: delete `legacy`

- **Status:** done (2026-12-26)
- **Sources:** design, "What is deleted".
- **Files:** `packages/api/src/legacy/**`, `apps/web/src/lib/api-errors.ts`, `hooks/admin/{useFetchPaginatedList.ts,useFetchList.ts}`, `packages/api/package.json` (axios).
- **Done when:** nothing imports `@oxneer/api/legacy` or axios; every journey spec passes in one run.
- **Done:**
  - **What no route reached** (found with the import graph of `apps/web`, from every route file, journey and configuration file; 33 files and five tests of them alone): the earlier timeline and step details of the auctions feature (`WorkflowStepDetails.tsx`, which put an auction's terms into the page as HTML, `PolicyShared.tsx`, `AuctionShared.tsx`, `timeline/**`, `wizard/review/{FormFields.tsx,timeline.ts}`, `wizard/ui/revealIssue.ts`, `_lib/wizard/{deadlines,workflow}.ts`), the earlier property model (`metadata/_components/{PropertyFormPreview.tsx,types.ts}`, `components/common/attributes/LegacyAttr*.tsx`, `lib/attributes/{legacy,legacy-values}.ts`, `hooks/useManagedType.ts`), the last file of the earlier steps wizard (`(main)/auctions/_components/wizard/ParticipantCustomForm.tsx`), `hooks/usePublicAuctions.ts`, `components/common/{workflow-steps.ts,auction/auction-timing.ts,wizard/**}`, `components/common/admin/{CancelChequeUpload,GroupedSubcategorySelect,ListToolbarActions,ListingThumbnail,PhraseSearchBar}.tsx` and `lib/utils.ts`. No page shows HTML written by a user any more: `dangerouslySetInnerHTML` is in no file.
  - **What still called the old client, moved to `@oxneer/api`:**
    - `hooks/useCategories.ts` builds the categories with their sub-categories from `categoryQueries` (moved to `hooks/categoryQueries.ts`, since shared code may not import from `src/app`) with `categoryTree` (moved to `components/common/category-tree.ts`; the Categories screen's `_lib/category-tree.ts` keeps its search and hands the tree on). A filter does not read them again every 30 seconds.
    - `useAccessCatalog` is the Users feature's (`users/_hooks/`), its only user, and reads `roleQueries.list()` and `permissionQueries.list()`: the Users screens share those reads with the Roles and the Permissions screens.
    - The wizard's mapping of a saved auction (`_lib/wizard/editWizardMapping.ts`, on the old client's auction and policy types) is `savedShapes.ts` on `Auction`: `savedBasicsOf` (the Basics form and the unit's kind) and `savedScheduleOf` (the shape the price rules' time track reads, with the soft close from `savedSoftCloseOf`). The offer rules, the participation and the award of the old wizard's state had no reader and are gone.
    - Types only: `permission-matrix.ts`, `effective-permissions.ts`, `UsersBulkBar.tsx` (`Permission`, `Role`), `UserBankAccounts.tsx` (`ListedBankAccount`), `category-options.ts` (its own `FilterCategory`).
  - **Deleted with it:** `components/common/ApiSessionWatcher.tsx` (only the old client raised its event), `lib/api-errors.ts` (the Basics form says "Could not save Basics and unit." for what is no answer of the backend), `hooks/admin/{useFetchList,useFetchPaginatedList,useAllStates}.ts`, the bank number patterns `lib/validation.ts` passed on, `StatusBadge` for an untyped status, and `cancelCheck` beside `cancelCheckUrl` on a listed bank account.
  - **Then** `packages/api/src/legacy/**` (12 files, 2,786 lines), its `./legacy` export and axios.
- **Closes, of the tracks' shared changes:** track 10's 5 and 12; track 20's 10 and 11; track 40's 1, 2, 11, 14 and 15; track 50's 1, 2, 6, 19 and 20.
- **Left as they are:** `components/common/admin/{RowActions,StepIndicator,LabelWithTip}.tsx` have no user either, but `design/DESIGN.md` offers them to a new screen. `_lib/wizard/types.ts` still holds the old wizard's whole state, of which the screens read the Basics, a price rule and the schedule.
- **Checked:** `npm run typecheck`, `npm run lint` (no errors), `npm run api:check`, the UI rules (only the Google mark's colours); the web unit tests (4,325 in 246 suites), the API package's (889 in 56), the live tests (35); `grep` finds `@oxneer/api/legacy`, axios and `dangerouslySetInnerHTML` in no source file. Every journey in one run: 408 of 408. The run before it failed one, `50-roles.spec.ts` "a label another role has is refused at its field, before anything is sent": the test saved before the list of all roles, which the form checks a label against, had answered (the form is read by its own call; when the list is late the backend refuses and the form names the field all the same). The test now waits for that list.
