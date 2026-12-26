---
name: admin-screen
description: Use when building a new admin screen or feature in apps/web/src/app/(admin)/admin (list page, detail/view page, create/edit form, or details sheet).
---

# Building an Oxneer admin screen

Read `design/DESIGN.md` (sections 6–8 and 10) first. The reference implementation is `apps/web/src/app/(admin)/admin/users/`. Open its files and mirror them; don't invent new patterns. If the pattern doesn't fit a screen, stop and say so instead of bending it.

## 1. Scaffold the feature folder

```
app/(admin)/admin/<feature>/
  page.tsx                      list page
  new/page.tsx                  create form
  [id]/edit/page.tsx            edit form
  [id]/view/page.tsx            detail page (optional if a Sheet is enough)
  _components/
    <feature>Columns.tsx        buildXColumns(handlers): TanStack ColumnDef[]
    <Feature>ListStates.tsx     XListSkeleton + XEmptyState({ filtered, onClearFilters })
    <Feature>ActionsMenu.tsx    the row menu, drawn from the action table
    <Feature>RowActions.tsx     the buttons of a row beside the menu
    <Feature>Card.tsx           mobile card (renderMobileCard)
    <Feature>StatusBadge.tsx    status → Pill tone map
    <Feature>DetailsSheet.tsx   right Sheet, opened by row click
    Delete<Feature>Dialog.tsx
    <Feature>FilterBar.tsx      (+ MobileFiltersSheet if it has more than 2 filters)
    <area>/                     group a large flow into subfolders by area (e.g. auctions/_components/wizard/steps, shell, review)
  _context/                     only when several nested components share state (see auctions/_context)
  _hooks/
    <feature>Queries.ts         what the feature reads: query options and their keys
    use<Feature>Table.ts        the list: page, order, rows, the tabs' counts
    use<Feature>Filters.ts      URL-synced filters
    use<Feature>Actions.ts      what changes a record from a row, a menu or a bulk bar
    use<Feature>ActionStates.ts the action table for the signed-in viewer
  _lib/                         pure, framework-free helpers: filters, list query, actions, display, form, export
    __tests__/                  unit tests for _lib helpers
```

Each folder has one job: UI goes in `_components`, shared state in `_context`, data, API and controller logic in `_hooks`, pure logic in `_lib`. Pass props instead of adding a context. A context file is re-exported from `_context/index.ts`, and its `use<X>()` hook throws a clear error when it is used outside its provider. When a hook grows past about 200–300 lines, split it by concern, the way `useWizardPersistence` is separated from `useAuctionWizardController`.

Add the route to `apps/web/src/components/admin/nav-config.ts`, and what opens the area to `AREA_OPENED_BY` in `apps/web/src/lib/permissions.ts`.

## 2. The data pattern (the real files of Users)

The backend is called through `@oxneer/api` (generated types, `api` from `@/lib/api`). A failure is an `ApiProblem` (`status`, `code`, `title`, `detail`, `violations`); show its `detail`, never parse it. A named value comes as `{"LIVE": "Live"}`: read it with `nameOf` and `labelOf`.

| For                      | Mirror                                                                                                                                       | What it holds                                                                                                                                                                                                                                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A query                  | `users/_hooks/userQueries.ts`                                                                                                                | `queryOptions` per read, every key starting with the feature's name (`userQueries.all` is what a change invalidates). The list keeps the rows before with `placeholderData: keepPreviousData` and is read again by an interval from the `POLL` table in `lib/polling.ts`.                                                                      |
| A list                   | `users/_hooks/useUsersTable.ts`, `users/_lib/users-list.ts`, `users/page.tsx`                                                                | The page number belongs to the list it was turned in (`usePageOf` from `@/hooks/admin`); a page behind the end turns to the last one (`lib/pages.ts`). The hook answers `problem`, `hasRowsReadBefore`, `isLoading`, `isReading`, `refresh`. Tab counts are one `useQueries`.                                                                  |
| A list a job moves       | `auctions/_hooks/auctionQueries.ts`, `useAuctionsList.ts`                                                                                    | The interval is a function of what was read (`auctionListInterval`): fast while a row can move, off once none can.                                                                                                                                                                                                                             |
| A versioned form         | `hooks/useVersionedEdit.ts`, used by `users/_components/user-form/UserEditForm.tsx`; `users/[id]/edit/page.tsx`; `users/_lib/user-form.ts`   | The record is read with its `ETag` (`Versioned<T>`) and saved with `If-Match`. The version moves only by the form's own save or an explicit reload; a change by someone else shows `ChangedElsewhereNotice`, a 409 `resource-changed` opens `ConflictDialog`. An action beside the save that changes the record goes through `edit.actBeside`. |
| A create form            | `users/_hooks/useUserCreation.ts`, `UserCreateForm.tsx`                                                                                      | A mutation; a refusal is put at its field with `showProblemOnForm` (`lib/forms/show-problem.ts`).                                                                                                                                                                                                                                              |
| An action table          | `users/_lib/user-actions.ts` (+ tests), `users/_hooks/useUserActionStates.ts`, `users/_components/UserActionsMenu.tsx`, `UserRowActions.tsx` | One pure function answers what the viewer may do to a record, in the menu's order, and what is offered but disabled with its reason. Every button and menu asks it (`isOffered`, `stateOf`); nothing else in the feature asks for a permission of an action. The menu draws it with `ActionMenuItem`.                                          |
| Row and bulk actions     | `users/_hooks/useUserActions.ts` (+ tests)                                                                                                   | `useMutation` per action. A list row has no version, so an action reads the record and sends the version of that read. After it the feature's queries are invalidated; a refusal is said with `tellProblem`, and what the app routes itself (`isRoutedProblem`) is not said twice.                                                             |
| A journey spec           | `apps/web/e2e/00-users.spec.ts`                                                                                                              | Create, read the mail, edit, disable, enable, reset, delete, each read back from the backend; one test per limited role, made with `seedRole`.                                                                                                                                                                                                 |
| A list spec, a form spec | `apps/web/e2e/00-users-list.spec.ts`, `00-user-form.spec.ts`, `00-auctions-list.spec.ts`                                                     | Loading, filters, pages, order, a cut connection, a phone; a conflict of two editors; a status the backend's clock moves.                                                                                                                                                                                                                      |

Permissions: `useSession()` gives `viewer` (`viewer.can(P.users.delete)`, names in `lib/permissions.ts`); `Can` hides one element, `NoAccess` stands for a page. The backend decides in the end: a hidden button is a courtesy, and a 403 is still shown.

## 3. List page composition (in this order)

`PageHeader` → status tabs (if the entity has states) → filter bar → the active filter chips (`users/_components/ActiveFilterChips.tsx`) → the notice of a failed later read → bulk bar (if multi-select) → `DataTable` → details sheet → delete dialog. Keep `page.tsx` thin: hooks plus composition, and no fetch logic inline.

A read that fails with nothing read before shows `ProblemState` in place of the table, with `onRetry`. A later read that fails keeps the rows and shows `ErrorAlert` with "The list could not be read again. It shows what was read last."

`DataTable` must receive `loadingState`, `emptyState`, `renderMobileCard`, `mobileFooter`, `itemLabel`, and use `manualSorting` / `manualPagination` for server data. It keeps a cell mounted while the page builds its columns anew, so an open row menu survives a re-read: build the columns in the page and pass the handlers in.

Order every paged list by a property no two records share where the backend allows it (`sortParam` in `users/_lib/users-list.ts`, BF-00-38).

## 4. Rules

- Write for the human reader. Use descriptive names, small single-purpose functions and components, early returns instead of deep nesting, and no clever one-liners. Comment only the non-obvious _why_.
- DRY. Before writing a helper, hook or component, search this feature, `components/common`, `hooks`, `lib` and `@oxneer/ui`. Logic repeated inside a feature moves to its `_lib`/`_hooks`; logic repeated across features moves to `components/common`, `hooks` or `lib`. Never copy-paste and tweak.
- Primitives come from `@oxneer/ui`. Admin building blocks come from `@/components/common/admin/*`. Check that folder before writing any new component.
- Time, money and durations are shown with `DateTime`, `Countdown` and `Money` from `components/common` (`lib/format`); a status of an auction with `AuctionStatusBadge` (`lib/auction/status.ts`).
- Use semantic color tokens only (`text-muted-foreground`, `bg-success/10`, …). No `blue-500` or hex.
- Use `cn()` for conditional classes.
- Give icon-only buttons `aria-label` and wrap them in `<Tip>`.
- Async buttons show `Loader2 animate-spin` and are disabled while busy.
- Destructive actions use `ConfirmDialog`, or `TypeToConfirmDialog` when they are irreversible.
- Where the backend looks wrong or a screen needs what no call gives: don't work around it silently. Write a finding in `plans/ui/BACKEND-FINDINGS.md` and tell the user.
- Write copy in sentence case, with verb + noun buttons.

## 5. Forms

`FormSection` blocks (`space-y-6`), with fields in `grid gap-4 md:grid-cols-2` using `FormField` / `LabelWithTip`. The schema and the mapping to and from the backend's record live in `_lib/<feature>-form.ts`. Show a refusal at its field (`showProblemOnForm`), `FormErrorSummary` on a failed submit, and put Cancel + `SaveButton` in a `StickyActionBar`. Edit and new share the sections (see `users/_components/user-form`).

## 6. Tests

- Pure logic in `_lib/__tests__`, hooks in `_hooks/__tests__` (a `QueryClient` per test, the API function mocked, as in `useUserActions.test.tsx`). Write the test first and see it fail.
- A browser spec in `apps/web/e2e`, on the real backend: `test` and `expect` from `./support/fixtures`, `browseAs(session)`, data from `seed` (`e2e/support/seed`). Nothing is mocked; a route is held back or cut only for what no backend answers (a slow answer, no connection), and the test says so. Never call a mocked check verified.

## 7. Done checklist

- [ ] Loading skeleton, empty (filtered vs. none), error states (nothing read, a later read failed)
- [ ] Mobile: cards, filters in a sheet, primary action in the footer
- [ ] Dark and light both look right
- [ ] Keyboard: tab order, focus ring, Esc closes sheets and dialogs
- [ ] Pages are thin, logic sits in `_hooks`/`_lib`/`_context`, and nothing is duplicated
- [ ] `npm run typecheck`, `npm run lint`, the tests of what you touched and `node .claude/hooks/check-ui-rules.js <feature>` pass
- [ ] The browser spec passes against the real backend
- [ ] Use the `run-web` skill to look at the page at desktop and mobile width, in dark and light, and fix what you see
