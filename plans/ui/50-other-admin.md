# Track 50: the other admin screens

ui-status part 2, group 3: A1 (admin home), A3 to A10. Users (A2) is the pattern screen of track 00. Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/(admin)/admin/{page.tsx,roles,permissions,master,metadata,listings}/**`, `components/common/master/**` except `AddressField.tsx`, `packages/api/src/{roles,master,metadata,listings}/**`, `apps/web/e2e/50-*`.

**From track 00, already there:** the Users feature as the pattern (queries, a versioned form with `If-Match`, the action table, a journey spec), `can` and the menu guards, the file components, the attribute renderer and `protocol.ts` on the backend's property model (A8.1, L.4), the PIN lookup (A6.3).

**Verdict:** fix roles, permissions, categories, states, cities, areas and banks in place: they are small lists. Rebuild components and managed types as one feature (today an own property model and two near-copies). Keep the listings list and rebuild its forms and media: files and catalog values moved.

**Lane 50** (`README.md`, "Running the lanes"): worktree `../oxneer-ui-50`, branch `ui/50-other-admin`, web port 3050. It shares the backend and its data with lanes 30 and 40.

**`If-Match`** is required on listings, components, managed types and roles (UI-CHANGES 2026-12-24). Use `useVersionedEdit`.

## Resume here

- **Next task:** T50-07 (doing).
- **State:** T50-01 to T50-06 done (2026-12-26).
- **Decided by the user on 2026-12-26: what the backend lets a person read, the admin shows them.** An area opens by its read permission alone (T00-30 on `feature/auction`, commit `bde01d6`; it comes to this lane with the next merge). So every screen of this track gives a reader the list and the view and no action they do not hold, as Users does (`_lib/user-actions.ts`); a page that only changes something (new, edit) shows `NoAccess`. Each screen is checked once as a seeded auctioneer (`seed.auctioneer()`), who holds `security.roles.read`, `security.permissions.read`, `master.data.categories.read`, `templates.managed-types.read`, `listings.read` and `listings.update`. `firstNavItemFor` is renamed `startNavItemFor` there: a change of `admin/page.tsx` before T50-13 leaves that import as it is.
- **Until that merge the auctioneer's tests fail on this branch alone** (`50-roles.spec.ts`, `50-permissions.spec.ts`, `50-categories.spec.ts` and the reader's test of `50-components.spec.ts`, one test each): the admin layout of this branch does not let a reader in. They were run, and the screens looked at, with T00-30's four source files laid over the worktree and taken off again, never committed: `git show bde01d6:<file> > <file>` for `apps/web/src/lib/permissions.ts`, `components/admin/admin-access.ts`, `components/admin/nav-config.ts` and `app/(admin)/admin/page.tsx`, then `git checkout -- <file>`. A session that goes on before the merge does the same for its auctioneer check, and runs `npm run typecheck` with the files taken off.
- **The journeys on this machine** run with `PW_CHANNEL=chrome` (`PW_CHANNEL=chrome npx playwright test 50-roles` in `apps/web`): Playwright's own Chromium is not installed here, the installed Google Chrome is, and `playwright.config.ts` takes the channel from that variable. Lane 30 runs the same way. Nothing was installed.
- **To call the backend by hand** a lane uses the kept session of the seeded administrator (`$OXNEER_BACKEND_HOME/e2e/seeded-administrator.json`: the session cookie and the CSRF token), never a sign-in of its own.

## Questions for the user

(none yet)

## Shared changes needed

1. **`hooks/admin/useAccessCatalog.ts` (track 00) still reads roles and permissions through `@oxneer/api/legacy`.** Since T50-01 the Roles screen reads them with `roleQueries.list()` (`admin/roles/_hooks/roleQueries.ts`) and `permissionQueries.list()` (`admin/permissions/_hooks/permissionQueries.ts`). Its users left are `admin/users/page.tsx` and `users/_components/user-form/AccessSection.tsx` (track 00), and `permissions/page.tsx` until T50-02. Moving those two to the queries lets T00-90 delete the hook and `adminApi.getRoles` / `getPermissions`; a role given in the Users form would then also show in the Roles list without a reload, since both read one cache.
2. **`lib/access/permission-matrix.ts` (track 00) types its permissions as the legacy `PermissionVM`.** The new `Permission` of `@oxneer/api` fits it by shape, so nothing breaks; the import should become `Permission` when `legacy` goes (T00-90).
3. **`lib/validation.ts` (track 00): `ROLE_NAME_PATTERN`, `ROLE_NAME_ERROR` and `ROLE_NAME_TIP` have no user any more**, and were wrong: they allowed digits, which the backend refuses in a role's name (BF-50-01). The role form has its own rules (`roles/_lib/role-form.ts`). They can be deleted.
4. **The `Sheet` of `packages/ui`, app-wide: a sheet opened again 150 to 300 ms after it was closed shows its overlay above its content**, dimmed and not clickable (a click on it closes the sheet). Seen on Roles with Escape and a click on a row right after it; Users' drawer has the same parts. Cause: overlay and content are two portals with two closing animations (150 ms and 300 ms); the overlay has left and comes back after the content, which never left. Giving `SheetOverlay` the content's closing duration (`data-[state=closed]:duration-300`) keeps their order. Not changed here: `packages/ui` is not this track's.
5. **`lib/validation.ts` (track 00): `PERMISSION_RESOURCE_PATTERN`, `PERMISSION_ACTION_PATTERN`, `PERMISSION_RESOURCE_ERROR` and `PERMISSION_ACTION_ERROR` have no user any more** since T50-02 removed the form that created a permission. They can be deleted.
6. **`@oxneer/api/legacy`: no screen of this track calls `adminApi.getRoles`, `createRole`, `updateRole`, `deleteRole`, `checkRoleNameExists`, `getPermissions`, `createPermission`, `updatePermission`, `deletePermission` or `checkPermissionNameExists` any more.** What is left of them is `useAccessCatalog` (item 1). For T00-90.
7. **Two new files in `components/common/admin`, written by this lane (T50-02): `TextareaField.tsx` and `ControlledTextareaField.tsx`**, the counterparts of `FormField` and `ControlledFormField` for a text of several lines. A description of up to 255 characters was cut off in a one-line field, worst where it is only read. Used by the descriptions of a role and of a permission; nothing that was there is changed. The hand-written textareas of `auctions/_components/CancelAuctionDialog.tsx` and `wizard/basics/AuctionRows.tsx` (track 20) could use them.
8. **One more new file in a folder of track 00 (T50-03): `packages/api/src/testing/recorded-folder.ts`**, `clientAnsweringFrom(folder, ...files)`: a test client for a folder that keeps its recorded answers beside its tests, as `roles/__tests__/answers` and `master/__tests__/answers` do. `clientAnswering` of `fake-backend.ts` could be written with it.
9. **`listSubCategories` and `SubCategoryOption` live in `packages/api/src/auction-setup/model.ts` (track 20)** and are what the Categories screen reads its sub-categories with. They belong beside the other category calls in `packages/api/src/master/categories.ts`; `model.ts` can re-export them. Not moved here: the file is track 20's.
10. **`components/admin/nav-config.ts` (track 00): the page of a sub-category's edit, `/admin/master/categories/<id>/subcategories/<subId>/edit` (new in T50-03), is titled "Edit category" in the top bar**, since `/categories\/.+\/edit$/` matches it. It needs an entry of its own before that one: `/\/admin\/master\/categories\/.+\/subcategories\/.+\/edit$/`, "Edit sub-category".
11. **`components/common/EmojiPicker.tsx` (track 00, used by this track's forms): seven of its emojis are one character long and the backend refuses them as an icon** (⭐ ✨ ⌚ ⛵ ⚽ ⚾ ☕; BF-50-04). The category form refuses them with a sentence. Until the backend takes them the picker should not offer them. Its buttons are also hand-made (`<button>` with their own classes), where the rules ask for the primitives.
12. **A list's first read that is under way when something changes puts the rows of before the change on the screen (found in T50-04, true of every list of the pattern).** `invalidateQueries` does not start a query's first read again: it lets the one under way finish, and then takes the query for fresh. A search typed just before a save is such a read. Seen in `50-locations.spec.ts`: an area moved to another city showed its old city until the next poll. The location screens drop what is being read before they read again (`readLocationsAgain` in `master/_locations/_hooks/locationQueries.ts`: `cancelQueries`, then `invalidateQueries`; its test `_hooks/__tests__/locationQueries.test.ts` fails without the cancel). The Users list (`users/_hooks/useUserActions.ts`) and the auctions list invalidate only; a helper for it belongs in track 00's `lib` (say `lib/read-again.ts`), for every feature to use.
13. **Left without a user by T50-04, in folders of track 00:** `hooks/admin/useLazyChildren.ts`, `hooks/admin/useAllStates.ts` and `hooks/admin/useConfirmDialog.ts` (with their lines in `hooks/admin/index.ts`); in `lib/tree-helpers.ts` everything (`toggleInSet` and `filterByName` were used by the old states tree, `countLabel` puts its count in brackets); in `lib/validation.ts` the `STATE_*`, `CITY_*` and `AREA_*` texts (`*_ERROR`, `*_TIP`); the four patterns (`STATE_CODE_PATTERN`, `STATE_NAME_PATTERN`, `CITY_NAME_PATTERN`, `AREA_NAME_PATTERN`) are used by `master/_locations/_lib/location-forms.ts`. `components/common/admin/SearchInput.tsx` has no accessible name and does not follow a value that is cleared from outside; the location screens use `QuickSearchInput` with `useDebouncedValue`.
14. **`bankOf` in `packages/api/src/account/bank-details.ts` (track 00) throws when an account's bank is `null`** (BF-50-08: the backend deletes a bank that accounts are at). Until the backend refuses that delete, `accountOf` could answer such an account with a bank named "Deleted bank", so that the person's other accounts still show and this one can be removed. And **the legacy `masterApi.getBanks`, `createBank`, `updateBank`, `deleteBank`** (`packages/api/src/legacy/master.ts`) have no user left after T50-05.
15. **A paged list that is searched is written a third time** (`users/_hooks/useUsersTable.ts`, `master/_locations/_hooks/useLocationPage.ts`, `metadata/components/_hooks/useComponentsList.ts`): the typed words held back, the page that belongs to them (`usePageOf`), the turn to the last page, `problem` / `hasRowsReadBefore` / `isReading`. A `usePagedSearch(queryOf)` in `hooks/admin` (track 00) would carry it; so would one `isOffered` for the action tables, which every feature of this track copies.

- **Agreed on 2026-12-26 (`README.md`, "Rules of a lane"):** this track takes over two files of track 20, which wrote them because track 50's folders did not exist yet. T50-07 moves the form types' calls of `packages/api/src/auction-setup/form-types.ts` into `packages/api/src/metadata/`, and T50-09 the listing calls of `packages/api/src/auction-setup/listings.ts` into `packages/api/src/listings/`. The old file re-exports them or is deleted, and the wizard's imports follow (`20-auction-setup.md`, shared changes 8 and 3). No other lane touches these files.

## Tasks

Sources name ui-status items (`A10.4`) and the brief `../oxneer/docs/UI-DESIGN-BRIEF.md`, section "S. Administration of the other modules". Paths are below `apps/web/src/app/(admin)/admin/`. Follow `.claude/skills/admin-screen/SKILL.md`. Every "done when" is checked in the browser against the running backend, on the lane's own port, in two looks: dark at 1440 wide and light at 390 wide. All four combinations are looked at in the track's ui-review (`README.md`, "Checks").

### T50-01 Roles

- **Status:** done (2026-12-26)
- **Sources:** A3.1, A3.2; UI-CHANGES 2026-12-24 (`If-Match` on roles); brief S.
- **Files:** `roles/**`, `packages/api/src/roles/roles.ts`.
- **Done when:** a role cannot be saved without a permission; a change is sent with `If-Match` and a stale one opens the conflict dialog; a viewer who is neither superadmin nor system sees the screen read-only.
- **Done:**
  - `packages/api/src/roles/roles.ts` (list with permissions, read with `ETag`, create, change with `If-Match`, delete, name taken) and `permissions.ts` (the list; T50-02 adds the change), with tests against eleven recorded answers (`roles/__tests__/answers/`).
  - The screen follows Users: `roleQueries`, `useRolesList`, `useRoleCreation`, `useRoleActions`, the action table `_lib/role-actions.ts` (who holds everything edits, copies and deletes; everyone else views), the form's rules and requests in `_lib/role-form.ts`, the list's search and order in `_lib/roles-list.ts`, each with tests (28).
  - The sheet stays a sheet (fix in place) and is opened by the address (`/admin/roles?edit=<id>`), which the Permissions screen already links. A role is read with its version when it opens. `RoleEditForm` saves through `useVersionedEdit`: only what changed, with `If-Match`; `ChangedElsewhereNotice` and `ConflictDialog` as on Users. A change of the permissions is confirmed first ("Everyone who holds this role is signed out and has to sign in again"), the delete says the same.
  - A role needs a permission, a description (BF-50-01) and a name without digits; a label, name or description another role has is refused at its field before sending (BF-50-02).
  - A viewer who does not hold everything sees a note, no "New role", no Edit, a menu of "View role" and "Copy name", and the role with every field and checkbox locked.
  - On a phone a role is a card that opens the role; the sheet's buttons stay side by side.
- **Checked:** `e2e/50-roles.spec.ts`, 4 tests on the real backend (create refused without a permission and nothing sent, created and read back, a rename with `If-Match: "0"`, other permissions confirmed and saved with `"1"`, deleted and 404; a stale save is 409, the conflict dialog, reload keeping what was typed, saved; a duplicate label refused at its field; a viewer with all three role permissions sees it read-only and the page gets no refusal). Looked at in dark at 1440 and light at 390: list, new role with its errors, edit, delete; no console error, nothing wider than the screen.

### T50-02 Permissions

- **Status:** done (2026-12-26)
- **Sources:** A4.1 to A4.3; brief S.
- **Files:** `permissions/**` (`CreatePermissionForm.tsx` and the delete action are removed), `packages/api/src/roles/permissions.ts`.
- **Done when:** the list shows the backend's permissions with what each implies; only label and description can be changed; there is no create and no delete.
- **Done:**
  - `packages/api/src/roles/permissions.ts` has `updatePermission` (label and description, no version: a permission has no `ETag`, the last change wins), with two recorded answers. `POST /permissions` and `DELETE /permissions/{id}` answer 405, as A4 says.
  - Removed: `CreatePermissionForm.tsx`, `DeletePermissionDialog.tsx`, `UnusedPermissionsView.tsx` (it offered "delete" and "add to role"; "Not in any role" is now a filter of the one list), "Add permission" in the header and in the empty states, and the name in the update.
  - The list reads `permissionQueries.list()` and, for who may read roles, `roleQueries.list()` (`usePermissionsList`). A permission shows "Includes: …" with the labels of what it brings along; a name the list does not hold is shown as the name. The roles column, the "Not in any role" tab and the roles in the sheet are there only for a viewer with `security.roles.read`: `security.permissions.update` does not bring it along.
  - The action table `_lib/permission-actions.ts`: who holds `security.permissions.update` edits, everyone else views; both copy the name. The sheet is the form (`usePermissionEdit`: react-hook-form, the rules of `PermissionUpdationRQ` said in sentences, only what changed is sent, a refusal at its field) or the same facts read-only (`PermissionDetails`).
  - A description is required and cannot be emptied, as for a role; a permission's label takes no apostrophe (BF-50-03).
  - On a phone a row's cells stand under each other and the menu is at its top right; nothing scrolls sideways (the old table was 1000 px wide).
  - On Roles, from the same looks: a role's description is a field of several lines, in the form and read-only.
- **Checked:** `e2e/50-permissions.spec.ts`, 4 tests on the real backend (what a permission includes, no create and no delete, the description and then the label changed without a version and read back with name and `implied` untouched, and put back; a label of one letter, a `!` and an empty description refused with nothing sent; a seeded auctioneer gets the list, "View details" and a read-only sheet with no refusal; someone with only `security.permissions.update` changes a description and is not shown roles, with no refusal). `50-roles.spec.ts` has a fifth test: a seeded auctioneer gets the roles and a role to look at. Both auctioneer tests need T00-30 ("Resume here"). Looked at as the administrator and as the auctioneer, dark at 1440 and light at 390: list, search, sheet with an error, read-only sheet, empty search, "Not in any role", a role opened by the auctioneer; no console error, nothing wider than the screen.

### T50-03 Categories and sub-categories

- **Status:** done (2026-12-26)
- **Sources:** A5.1; brief S.
- **Files:** `master/categories/**`, `packages/api/src/master/categories.ts`.
- **Done when:** list, create, change and delete work for both levels without the parameters the backend does not take; the dead `SubCategoryFormDialog` is not brought back.
- **Done:**
  - `packages/api/src/master/categories.ts`: list, create, change and delete of a category, and create, change and delete of a sub-category, with tests against twelve recorded answers. No `phrases`, no `x-expand` on a category, no `code`. Nothing here has a version. The list of all sub-categories with their category is track 20's `listSubCategories` (shared change 9).
  - The list reads both lists whole (`categoryQueries`, `useCategoriesList`) and puts them together (`_lib/category-tree.ts`); the sub-categories are no longer fetched card by card. The search is the page's own, over the names of both levels, since the backend takes none: the old search bar sent `phrases` and found nothing. A category found by a sub-category opens on it.
  - One form for the four pages (`CategoryForm`, `useCategoryForm`, `_lib/category-form.ts`): add and edit of a category, add of a sub-category, and, new, **edit of a sub-category** (`[id]/subcategories/[subId]/edit`): rename, another icon, and a move to another category. A name another category has, or another sub-category in whatever category, is refused before sending, whatever the case; a 409 `conflict` that still comes is put at the name. A change of nothing sends nothing. The note on a rename is under the name: "Listings and auctions that use it keep the name they were saved with."
  - The action table `_lib/category-actions.ts`: each of the three permissions gives its own action, on both levels; a reader gets the cards and the sub-categories with nothing to press but the toggle. The four form pages show `NoAccess` to who lacks the permission.
  - A delete is confirmed with what it does: a category goes with its sub-categories (the count is named), and what uses them keeps the names.
  - A sub-category is a line with its buttons (44 px on a phone), no longer a chip with a 20 px delete button.
- **Findings:** BF-50-04 (an icon cannot be taken away, and an emoji of one character is refused), BF-50-05 (a category in use is deleted without a word). A name that is taken is BF-00-45 again.
- **Checked:** `e2e/50-categories.spec.ts`, 4 tests on the real backend (a category added after three refusals with nothing sent, a sub-category added, renamed and moved in one change, the category renamed with its icon kept, both deleted, each read back; a search by a sub-category, and a category deleted with its two sub-categories; a seeded auctioneer gets the list with one button, the toggle, no refusal, and `NoAccess` on the four form pages; an address of a category that is gone). The auctioneer's test needs T00-30 ("Resume here"). Looked at as the administrator and as the auctioneer, dark at 1440 and light at 390: list with a card open, empty search, delete confirmation, the form of a sub-category with an error, the new form, `NoAccess`; no console error, nothing wider than the screen.

### T50-04 States, cities, areas

- **Status:** done (2026-12-26)
- **Sources:** A6.1, A6.2, A6.4; brief S.
- **Files:** `master/{states,cities,areas}/**`, `packages/api/src/master/locations.ts`.
- **Done when:** cities and areas are searched with `phrases` on the list calls; a state is read as `{id, code, name, isUT}` and its cities by their own call; create, change and delete work on each level.
- **Done:**
  - `packages/api/src/master/locations.ts`: the states (all, create, change, delete), the cities (of a state, a page of all with `phrases` and their state, create under a state, change with `stateId`, delete) and the areas (of a city, a page of all with `phrases` and `x-expand: *`, create under a city, change with `cityId`, delete), with tests against fourteen recorded answers. No `searchText`, no `cityId` filter, no `x-expand` on the states. The types `City` and `Area` are track 00's (`places.ts`).
  - The three screens are one feature, `master/_locations/` (`_lib`, `_hooks`, `_components`, `_context`), since they show the same three levels and each can add, change and delete on the levels it shows; `states/`, `cities/` and `areas/` hold their screen and a thin page. The old dialogs of `components/common/master/` (ten files, 1,755 lines, on the legacy client) are deleted.
  - **States:** every state, searched on the screen by name or code (the backend has no search); a state opens onto its cities and a city onto its areas, each read by its own call when the row opens and counted in the row from then on. A city with many areas (Pune has 810) shows fifty, the next fifty when asked for, and a box narrows them by name or PIN code.
  - **Cities** and **Areas:** a page of twenty at a time, searched by the backend: each word typed is a phrase of its own, since the backend finds what holds all phrases and a phrase of two words finds nothing. Cities are found by their name, areas by name and PIN code (the old placeholders promised a search by state and by city, which the backend does not do). A page behind the end turns to the last one.
  - **Forms** (`useLocationForm`, one for the three; rules in `_lib/location-forms.ts`): a state's code is two letters, saved in capitals, and a code or a name another state has is refused at its field (every state is read); a city needs a state, and the form asks the state's cities before it sends, since the backend takes a second city of one name; an area needs a city (picked through its state), a PIN code of six digits (a space is dropped) and may have coordinates, both or none, on the globe. A saved city moves with another state, a saved area with another city. A save of nothing sends nothing. After a save the row it lies under opens.
  - **Actions** by the table `_lib/location-actions.ts`: `master.data.locations.create` adds on every level, `.update` edits, `.delete` deletes; a reader gets the rows with nothing to press but what opens them. A delete says what goes with it (a state with its cities and their areas, a city with its areas).
  - A row is one line with buttons of 44 px on a phone (the areas were chips with buttons of 20 px); what wraps stays under the name.
  - `master/_hooks/useOpenRows.ts`: which rows are open, for the location screens and the categories page (which had it inline).
- **Findings:** BF-50-06 (a state's name and a city's name in its state are not unique; the lists have no unique order), BF-50-07 (coordinates: any number is taken, and they cannot be removed; the document asks for a PIN code in every change of an area, the backend does not). A code that is taken is BF-00-45 again.
- **Not a finding, noted:** the backend answers states, cities and areas to every signed-in user (`Authorities.Platform.USER`), for the address fields. The three screens open by `master.data.locations.read`, the permission of their area: an auctioneer does not hold it and gets "You don’t have access to States".
- **Checked:** `e2e/50-locations.spec.ts`, 7 tests on the real backend, each in a state of its own that it deletes (the three levels added after refusals with nothing sent; changed and deleted from the tree, each read back; the list of cities searched with two phrases and no `searchText`, a city moved to another state and deleted with its areas; the list of areas searched by PIN code and by name, an area moved to another city and deleted; the pages of the areas and the steps of Pune's 810; a user with only `master.data.locations.read`: three lists, no button that changes, nothing refused; an auctioneer: no access). They pass on this branch without T00-30. Looked at as the administrator and as that reader, dark at 1440 and light at 390: the tree open down to the areas, an empty search, the form of a state with two refusals, the delete confirmation, the list of cities, its form, the list of areas searched, the form of an area with its map; no console error, nothing wider than the screen. After the runs the backend has its 35 states and nothing of a test.

### T50-05 Banks

- **Status:** done (2026-12-26)
- **Sources:** A7.1, A7.2; brief S.
- **Files:** `master/banks/**`, `packages/api/src/master/banks.ts`.
- **Done when:** the list loads and a bank is created, changed and deleted (the paths without a trailing slash).
- **What was built:**
  - **API package:** `packages/api/src/master/banks.ts` (`createBank`, `updateBank`, `deleteBank`; the list is track 00's `listBanks`, which the bank pickers read too), with 8 recorded answers and 6 tests. The paths carry no trailing slash.
  - **Screen** (`master/banks/**`): the legacy page and its two dialogs (470 lines on `masterApi`) are replaced. The banks are read whole (50) from the pickers' own query (`bankQueries.banks()`), here read when the page opens and every 30 seconds, and searched by the page in name and prefix. One dialog adds and changes (`useBankForm` on the shared `useRecordForm`): a name of letters, spaces and `& . ( ) -`, a prefix of four letters saved in capitals; a name (whatever the case) or a prefix another bank has is refused at its field before sending, since the backend's conflict names no field (BF-00-45); a change sends only what differs, and a save of nothing sends nothing. Actions by the table `_lib/bank-actions.ts`: a reader gets the lines with no button.
  - **A delete** asks for the bank's name (`TypeToConfirmDialog`) and warns of the accounts at the bank (BF-50-08).
  - **Shared with the location screens, moved up to `master/`:** `_hooks/useRecordForm.ts` (was `useLocationForm`; it now takes what to read again, and `_locations/_hooks/useLocationForm.ts` is the thin hook that gives it the locations), `_hooks/useDialogTarget.ts`, `_hooks/readAgain.ts` (drop what is being read, then read again: shared change 12), `_components/RecordFormDialog.tsx`, `RowParts.tsx`, `ListParts.tsx`.
- **Findings:** BF-50-08 (a bank that accounts are at is deleted, and those accounts then answer without a bank; `BankUpdationRQ` asks for both fields in the document only; a garbled message for a refused prefix).
- **Not a finding, noted:** the backend answers the banks to every signed-in user, for the pickers. The screen opens by `master.data.banks.read`; an auctioneer does not hold it and gets "You don’t have access to Banks".
- **Left behind by the probe of BF-50-08:** two participants of this lane (`e2e_bankprobe…`), each with one account whose bank is deleted. Nobody else reads them; their bank accounts cannot be opened in the UI, which is the finding.
- **Checked:** `e2e/50-banks.spec.ts`, 3 tests on the real backend, each with a bank of its own that it deletes (added after four refusals with nothing sent, the prefix typed small and saved in capitals, found by its prefix, a save of nothing, renamed, deleted by typing its name, each read back; a reader with only `master.data.banks.read`: the list, no button, nothing refused; an auctioneer: no access). `50-locations.spec.ts` again after the move, 7 tests. Looked at as the administrator and as that reader, dark at 1440 and light at 390: the list, an empty search, the form with refusals, the delete dialog; no overflow, no console error.

### T50-06 Components

- **Status:** done (2026-12-26)
- **Sources:** A8.1; UI-CHANGES 2026-12-24 (`If-Match` on components); `ATTRIBUTE_PROTOCOL.md` (grep its headings); brief S.
- **Files:** `metadata/components/**` (`ComponentForm.tsx`), `packages/api/src/metadata/components.ts`.
- **Done when:** a component with a simple property, a group and a list is created, read back and changed with `If-Match`, in the backend's property model.
- **What was built:**
  - **API package:** `packages/api/src/metadata/components.ts` (`listComponents`, `getComponent` with its `ETag`, `createComponent`, `updateComponent` with `If-Match`, `deleteComponent`), `definition-requests.ts` (a definition as the backend takes it in a request: names where an answer writes `{NAME: "Label"}`, a rule's message optional, without `required`; `propertyToSend`), `model.ts` (`listDataTypes`, `listRulesOfDataType`: the 26 data types and the rules each offers, from the backend), with 14 recorded answers and 11 tests.
  - **The definition editor** (`metadata/_components/editor/**`, `_lib/property-draft.ts`, `property-problems.ts`, `places.ts`, `rule-labels.ts`, `_context/DefinitionEditorContext.tsx`, `_hooks/modelQueries.ts`): written for components and for managed types (T50-08) alike. A field is a card that opens: label, name (written from the label until one is typed), type of value from the backend's list, the rules the backend offers for that type with their numbers, pattern, options and own sentence, a default value, the `ui:`/`html:` attributes (the existing `AttributeEditor`, now told the shape instead of a legacy type), a group's fields and a list's entry (a value or a group) nested to any depth. The draft has the shape of the request, so a violation of the backend (`properties[1].validators[0].min`) lands at its input. `draftProblems` says before sending what the backend would refuse: names, labels, names twice among siblings, an empty group, bounds, a pattern, options. "Preview" shows the fields as a form and as they are shown (`AttrForm`, `AttrValues` of track 00).
  - **Screen** (`metadata/components/**`): the legacy list, form (408 lines on `metadataApi`) and view dialog are replaced. The list is paged by the backend, 20 a page, ordered by name (unique), searched by phrases, each word one; a row opens a read-only sheet with the outline of the fields and the form they make. New and edit share the sections; the edit reads the component with its version and saves only what changed with `If-Match` (`useVersionedEdit`): a change by someone else shows the notice, a stale save the conflict dialog. A delete says that catalogues and forms built with the component keep their copy.
  - **Who may only read** (`templates.components.read`) gets the list and the view and no button (`_lib/component-actions.ts`); `new` and `edit` show no access. An auctioneer holds nothing of components and gets "You don’t have access".
- **Findings:** BF-50-09 (a taken name or description is refused without a field, the description with a sentence that says nothing; tags alone and a description cannot be taken away; an unreadable pattern is "Malformed request body"; `SIZE` without `max` and a rule twice are taken; a default value is never checked; the document's rule inputs require a `message` the backend does not).
- **Good to know for T50-07 and T50-08:** a managed type's description is unique too (`InitMetadataSchema`, a full unique index there, so one of two types without a description may be refused: probe it). The legacy model (`metadata/_components/{types,PropertyBuilder,PropertyRow,ValidatorRow,PropertyFormPreview,ComponentPicker,ManagedTypeViewDialog,MetadataForm}.tsx`) still serves the managed-type pages and `auctions/_components/WorkflowStepDetails.tsx` (track 30's folder: `PropertyFormPreview`); it goes with T50-08, and what the auction screen needs is then a shared change.
- **Checked:** `e2e/50-components.spec.ts`, 4 tests on the real backend, each with components of its own that it deletes: built in the form after refusals with nothing sent (a simple field with a rule, a group, a list), read back in the backend's model, changed with `If-Match: "0"` sending only `properties`, the tags taken away with `"1"` (the name sent with them), deleted from the list; a name and a description another component has named at their field, then a save on a stale version, the conflict dialog, "reload and keep my changes" and the save; a reader with only `templates.components.read` (with T00-30's files laid over, see "Resume here"): list, view, no button, no access on new and edit, nothing refused; an auctioneer: no access. Looked at as the administrator and as that reader, dark at 1440 and light at 390: list, view, editor with a rule, a group and a list of groups open, preview, a refused new form; no page wider than its window, no console error. Unit tests: 43 in `metadata/`, 11 of the API package. `npm run typecheck`, `npm run lint` (no error), `npm run api:check`, `check-ui-rules` on `metadata` (0 in 39 files).

### T50-07 Managed types as one feature

- **Status:** doing
- **Sources:** A9.1, A9.3; brief S.
- **Files:** `metadata/managed-types/**` (new, one feature with the type as a parameter), `metadata/{listing-catalogs,custom-forms}/**` (become thin routes into it), `packages/api/src/metadata/managed-types.ts`.
- **Done when:** catalogues and forms are listed, each under its own menu entry, by the backend's type names; the pick lists read `…/managed-types/summaries`; the two near-copies are one set of components; the form types' calls of `auction-setup/form-types.ts` are in `packages/api/src/metadata/` (see "Shared changes needed").

### T50-08 Managed type: edit and revisions

- **Status:** todo
- **Sources:** A9.2, A9.4; UI-CHANGES 2026-12-24 (`If-Match` on managed types); brief S.
- **Files:** `metadata/managed-types/_components/**`.
- **Done when:** a type with groups and lists is created and shown; an edit sends only what the backend's `PATCH` takes, with `If-Match`; a change of the properties makes a new revision, and the revisions are listed.

### T50-09 Listings: list and view

- **Status:** todo
- **Sources:** A10.3, A10.5, A10.8, A10.9; brief S.
- **Files:** `listings/page.tsx`, `listings/[id]/view/**`, `listings/_hooks/listingQueries.ts`, `packages/api/src/listings/listings.ts`.
- **Done when:** the list shows each listing with its thumbnail and stock (available, reserved, allocated, settled); the view reads files and catalog values from their own calls; a listing an auction was published with is shown read-only with the reason; the listing calls of `auction-setup/listings.ts` are in `packages/api/src/listings/` (see "Shared changes needed").

### T50-10 Listing: details form

- **Status:** todo
- **Sources:** A10.7; UI-CHANGES 2026-12-24 (`If-Match` on listings).
- **Files:** `listings/{new,[id]/edit}/page.tsx` (14 `useState` each, rebuilt thin), `listings/_components/Step1Details.tsx`, `listings/_lib/listing-form.ts`.
- **Done when:** a listing is created; name, description and tags are changed with `If-Match`; the quantity is changed only by the call the backend has for it, or shown read-only with a finding if there is none.

### T50-11 Listing: media and thumbnail

- **Status:** todo
- **Sources:** A10.1, A10.2; brief S.
- **Files:** `listings/_components/Step2Media.tsx` (964 lines, rebuilt on track 00's file components), `ListingMediaComponents.tsx`, `packages/api/src/listings/files.ts`.
- **Done when:** pictures and documents are uploaded to the listing's own address, listed, downloaded and deleted; the thumbnail is set and read through its own calls.

### T50-12 Listing: catalog values

- **Status:** todo
- **Sources:** A10.4, A10.6, A10.10.
- **Files:** `listings/_components/Step3Catalog.tsx`, `packages/api/src/listings/catalog.ts`.
- **Done when:** a catalogue is picked from `…/summaries?type=CATALOGUE` with its latest revision; the values are filled through track 00's renderer and sent as a nested map by name; a `FILE` property uploads to the listing's property address; the saved values are read back.

### T50-13 Admin home and journey

- **Status:** todo
- **Sources:** A1; brief S.
- **Files:** `page.tsx` (the landing redirect itself is track 00's), `apps/web/e2e/50-listing.spec.ts`.
- **Done when:** `/admin` shows a viewer only the areas they may open. The spec passes against the real backend: create a category, a catalogue and a listing with a picture, and find the listing in the auction wizard's picker through the API.
