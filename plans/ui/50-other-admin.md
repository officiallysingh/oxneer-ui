# Track 50: the other admin screens

ui-status part 2, group 3: A1 (admin home), A3 to A10. Users (A2) is the pattern screen of track 00. Starts after track 00. The rules and permissions of `README.md` apply.

**Owns:** `apps/web/src/app/(admin)/admin/{page.tsx,roles,permissions,master,metadata,listings}/**`, `components/common/master/**` except `AddressField.tsx`, `packages/api/src/{roles,master,metadata,listings}/**`, `apps/web/e2e/50-*`.

**From track 00, already there:** the Users feature as the pattern (queries, a versioned form with `If-Match`, the action table, a journey spec), `can` and the menu guards, the file components, the attribute renderer and `protocol.ts` on the backend's property model (A8.1, L.4), the PIN lookup (A6.3).

**Verdict:** fix roles, permissions, categories, states, cities, areas and banks in place: they are small lists. Rebuild components and managed types as one feature (today an own property model and two near-copies). Keep the listings list and rebuild its forms and media: files and catalog values moved.

**Lane 50** (`README.md`, "Running the lanes"): worktree `../oxneer-ui-50`, branch `ui/50-other-admin`, web port 3050. It shares the backend and its data with lanes 30 and 40.

**`If-Match`** is required on listings, components, managed types and roles (UI-CHANGES 2026-12-24). Use `useVersionedEdit`.

## Resume here

- **Next task:** T50-01.
- **State:** nothing started.

## Questions for the user

(none yet)

## Shared changes needed

- **Agreed on 2026-12-26 (`README.md`, "Rules of a lane"):** this track takes over two files of track 20, which wrote them because track 50's folders did not exist yet. T50-07 moves the form types' calls of `packages/api/src/auction-setup/form-types.ts` into `packages/api/src/metadata/`, and T50-09 the listing calls of `packages/api/src/auction-setup/listings.ts` into `packages/api/src/listings/`. The old file re-exports them or is deleted, and the wizard's imports follow (`20-auction-setup.md`, shared changes 8 and 3). No other lane touches these files.

## Tasks

Sources name ui-status items (`A10.4`) and the brief `../oxneer/docs/UI-DESIGN-BRIEF.md`, section "S. Administration of the other modules". Paths are below `apps/web/src/app/(admin)/admin/`. Follow `.claude/skills/admin-screen/SKILL.md`. Every "done when" is checked in the browser against the running backend, on the lane's own port, in two looks: dark at 1440 wide and light at 390 wide. All four combinations are looked at in the track's ui-review (`README.md`, "Checks").

### T50-01 Roles

- **Status:** todo
- **Sources:** A3.1, A3.2; UI-CHANGES 2026-12-24 (`If-Match` on roles); brief S.
- **Files:** `roles/**`, `packages/api/src/roles/roles.ts`.
- **Done when:** a role cannot be saved without a permission; a change is sent with `If-Match` and a stale one opens the conflict dialog; a viewer who is neither superadmin nor system sees the screen read-only.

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
