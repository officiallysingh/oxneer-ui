# Track 50: the other admin screens

ui-status part 2, group 3: A1 (admin home), A3 to A10. Users (A2) is the pattern screen of track 00. Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/(admin)/admin/{page.tsx,roles,permissions,master,metadata,listings}/**`, `components/common/master/**` except `AddressField.tsx`, `packages/api/src/{roles,master,metadata,listings}/**`, `apps/web/e2e/50-*`.

**From track 00, already there:** the Users feature as the pattern (queries, a versioned form with `If-Match`, the action table, a journey spec), `can` and the menu guards, the file components, the attribute renderer and `protocol.ts` on the backend's property model (A8.1, L.4), the PIN lookup (A6.3).

**Verdict:** fix roles, permissions, categories, states, cities, areas and banks in place: they are small lists. Rebuild components and managed types as one feature (today an own property model and two near-copies). Keep the listings list and rebuild its forms and media: files and catalog values moved.

**Lane 50** (`README.md`, "Running the lanes"): worktree `../oxneer-ui-50`, branch `ui/50-other-admin`, web port 3050. It shares the backend and its data with lanes 30 and 40.

**`If-Match`** is required on listings, components, managed types and roles (UI-CHANGES 2026-12-24). Use `useVersionedEdit`.

## Resume here

- **Next task:** T50-02.
- **State:** T50-01 done (2026-12-26).
- **The journeys on this machine** run with `PW_CHANNEL=chrome` (`PW_CHANNEL=chrome npx playwright test 50-roles` in `apps/web`): Playwright's own Chromium is not installed here, the installed Google Chrome is, and `playwright.config.ts` takes the channel from that variable. Lane 30 runs the same way. Nothing was installed.
- **To call the backend by hand** a lane uses the kept session of the seeded administrator (`$OXNEER_BACKEND_HOME/e2e/seeded-administrator.json`: the session cookie and the CSRF token), never a sign-in of its own.

## Questions for the user

(none yet)

## Shared changes needed

1. **`hooks/admin/useAccessCatalog.ts` (track 00) still reads roles and permissions through `@oxneer/api/legacy`.** Since T50-01 the Roles screen reads them with `roleQueries.list()` (`admin/roles/_hooks/roleQueries.ts`) and `permissionQueries.list()` (`admin/permissions/_hooks/permissionQueries.ts`). Its users left are `admin/users/page.tsx` and `users/_components/user-form/AccessSection.tsx` (track 00), and `permissions/page.tsx` until T50-02. Moving those two to the queries lets T00-90 delete the hook and `adminApi.getRoles` / `getPermissions`; a role given in the Users form would then also show in the Roles list without a reload, since both read one cache.
2. **`lib/access/permission-matrix.ts` (track 00) types its permissions as the legacy `PermissionVM`.** The new `Permission` of `@oxneer/api` fits it by shape, so nothing breaks; the import should become `Permission` when `legacy` goes (T00-90).
3. **`lib/validation.ts` (track 00): `ROLE_NAME_PATTERN`, `ROLE_NAME_ERROR` and `ROLE_NAME_TIP` have no user any more**, and were wrong: they allowed digits, which the backend refuses in a role's name (BF-50-01). The role form has its own rules (`roles/_lib/role-form.ts`). They can be deleted.
4. **The `Sheet` of `packages/ui`, app-wide: a sheet opened again 150 to 300 ms after it was closed shows its overlay above its content**, dimmed and not clickable (a click on it closes the sheet). Seen on Roles with Escape and a click on a row right after it; Users' drawer has the same parts. Cause: overlay and content are two portals with two closing animations (150 ms and 300 ms); the overlay has left and comes back after the content, which never left. Giving `SheetOverlay` the content's closing duration (`data-[state=closed]:duration-300`) keeps their order. Not changed here: `packages/ui` is not this track's.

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

- **Status:** todo
- **Sources:** A4.1 to A4.3; brief S.
- **Files:** `permissions/**` (`CreatePermissionForm.tsx` and the delete action are removed), `packages/api/src/roles/permissions.ts`.
- **Done when:** the list shows the backend's permissions with what each implies; only label and description can be changed; there is no create and no delete.

### T50-03 Categories and sub-categories

- **Status:** todo
- **Sources:** A5.1; brief S.
- **Files:** `master/categories/**`, `packages/api/src/master/categories.ts`.
- **Done when:** list, create, change and delete work for both levels without the parameters the backend does not take; the dead `SubCategoryFormDialog` is not brought back.

### T50-04 States, cities, areas

- **Status:** todo
- **Sources:** A6.1, A6.2, A6.4; brief S.
- **Files:** `master/{states,cities,areas}/**`, `packages/api/src/master/locations.ts`.
- **Done when:** cities and areas are searched with `phrases` on the list calls; a state is read as `{id, code, name, isUT}` and its cities by their own call; create, change and delete work on each level.

### T50-05 Banks

- **Status:** todo
- **Sources:** A7.1, A7.2; brief S.
- **Files:** `master/banks/**`, `packages/api/src/master/banks.ts`.
- **Done when:** the list loads and a bank is created, changed and deleted (the paths without a trailing slash).

### T50-06 Components

- **Status:** todo
- **Sources:** A8.1; UI-CHANGES 2026-12-24 (`If-Match` on components); `ATTRIBUTE_PROTOCOL.md` (grep its headings); brief S.
- **Files:** `metadata/components/**` (`ComponentForm.tsx`), `packages/api/src/metadata/components.ts`.
- **Done when:** a component with a simple property, a group and a list is created, read back and changed with `If-Match`, in the backend's property model.

### T50-07 Managed types as one feature

- **Status:** todo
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
