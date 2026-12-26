# Oxneer

Auction platform. Zustand stores live in `apps/web/src/store`.

## Current work: the plan in `plans/ui`

The UI is being brought up to the backend's current API. Before any task read `plans/ui/README.md` (the decisions, the tracks, the rules, how the backend runs on this machine), then the track file you work in. Its "Resume here" says where to go on. Tracks 30, 40 and 50 run side by side as lanes, each a session in its own worktree: "Running the lanes" in that README says how, and "Prompts" holds the prompt that starts each session.

The backend is `../oxneer`, served at `http://localhost:8090`. Never change a file there: what has to change is written into `plans/ui/BACKEND-FINDINGS.md` and told to the user. Its documents, in `../oxneer/docs/`, are the source for every screen:

- `ui-integration/ui-status.md`: what each screen must change, with file and line.
- `UI-BACKEND-INTEGRATION.md`: sessions, errors by `code`, `ETag` and `If-Match`, time, money, statuses, polling, email links.
- `ui-integration/setup.md`, `auctioneer.md`, `participant.md`, `offers.md`, `payments.md`: the journeys, call by call.
- `UI-DESIGN-BRIEF.md`: the screens as they should be.
- `UI-CHANGES.md`: what changed in the API, newest first.

Where a document and the running backend disagree, the backend counts, and the disagreement is a finding.

## Commands (run from repo root)

- `npm run e2e -w @oxneer/web` runs Playwright (`apps/web/e2e`) against the real backend, and starts it when it is down
- `node scripts/backend.mjs status | start | stop | reset | build` (or `npm run backend -- <command>`) runs the backend `../oxneer` for UI work and tests. `stop` ends only what the script started; `reset` drops the dev database `oxneer`.
- `npm run api:pull` reads the OpenAPI document of the running backend and regenerates the types of `packages/api`; `npm run api:check` fails when the committed types differ from what the committed document generates
- `npm run seed:demo` gives the running backend an auctioneer, two participants, a listing and an auction in each status to look at
- `npx jest <path>` from `apps/web` runs one test file
- `node .claude/hooks/check-ui-rules.js <file-or-dir>` audits `.tsx` files against the mechanical UI rules
- Format with prettier. A hook formats files as Claude edits them, and lint-staged runs eslint and prettier on commit.

Run `npm run typecheck` and `npm run lint` before you call UI work done.

## Git rules

- You may push to any branch except `main` without asking. Don't push to `main`.
- Never create a new branch unless the user specifically asks for one. Commit on the current branch; if that is `main`, commit there without pushing. The user asked for the three lane branches `ui/30-auction-running`, `ui/40-participant` and `ui/50-other-admin` (`plans/ui/README.md`, "Running the lanes"); a lane commits on its own and never merges or pushes it.

## UI rules (read `design/DESIGN.md` before building or changing any screen)

- **Design system:** `design/DESIGN.md` is the source of truth for color, type, spacing, components and page patterns. Use the rest of the `design/` folder for all UI work too: `design/tokens/*.json` to look up token names and what each is for, `design/contrast.md` to check a color pair before using it (generated, don't edit), and `design/preview.html` to see the components rendered. `packages/ui/src/globals.css` wins if a token value differs. After changing a token in `globals.css`, update `design/tokens/*.json` and run `npm run design:check` (and `npm run design:report` to refresh the contrast report).
- **Primitives:** import from `@oxneer/ui` (`Button`, `Dialog`, `Sheet`, `Select`, `toast`, `cn`, …). Never create a one-off button, input, dialog or card in `apps/web`. If a primitive is missing, add it to `packages/ui/src/components` and export it from `packages/ui/src/index.ts`. Write components the React 19 / shadcn v4 way: a plain `function` typed with `React.ComponentProps<'div'>` or `React.ComponentProps<typeof Primitive.Part>` (it carries `ref`, so no `forwardRef` or `displayName`), with a `data-slot="<kebab-name>"` on the root element. Render a context directly as its provider (`<MyContext value={…}>`).
- **Admin building blocks:** reuse `apps/web/src/components/common/admin/*` (`PageHeader`, `SectionCard`, `DetailRow`, `Pill`, `ListState`, `ErrorAlert`, `ConfirmDialog`, `TypeToConfirmDialog`, `FormField`, `FormSection`, `StickyActionBar`, `FacetFilter`, `SearchInput`, `Tip`, `SaveButton`, …) and `components/common/data-table` (`DataTable`).
- **Colors:** use semantic token classes only (`bg-background`, `text-muted-foreground`, `bg-primary`, `text-success`, `bg-warning/15`, …). No raw palette classes (`bg-blue-500`, `text-gray-400`) and no hex values in TSX.
- **Icons:** `lucide-react` only, and don't add new `react-icons` usages.
- **Theme:** the app ships dark by default (`<html className="dark">`). Every screen must work in both dark and light.
- **Tailwind:** v4, CSS-first (no `tailwind.config`). Tokens are full `hsl()` values in `:root`/`.dark` and are mapped to utilities in the `@theme inline` block of `packages/ui/src/globals.css`; add or change tokens there, not in feature code. Use v4 syntax: `outline-hidden`, `shadow-xs`, `w-(--var)` for CSS variables. Animations come from `tw-animate-css`. In inline styles use `var(--primary)`, or `color-mix(in oklab, var(--primary) 20%, transparent)` for transparency (not `hsl(var(--x))`).
- **Class merging:** use `cn()` from `@oxneer/ui`, not template-string concatenation, for conditional classes.

## Code conventions

- **Write for the human reader.** Use descriptive names, small single-purpose functions and components, early returns instead of deep nesting, and no clever one-liners. Add a short comment only where the _why_ isn't obvious from the code, for example a legacy mapping or a backend quirk.
- **DRY.** Before writing a helper, hook or component, search the feature, `components/common` and `@oxneer/ui` for an existing one. If the same logic shows up a second time, extract it: within one feature into its `_lib`/`_hooks`, across features into `components/common` or a package. Don't copy-paste and then tweak.
- **Pages stay thin.** A `page.tsx` reads route params, calls hooks, picks the loading/error/content state and composes components. Data fetching, state machines and transformations don't live in pages or in presentational components.

## Feature folder convention (admin)

Split each feature by responsibility, as in `app/(admin)/admin/auctions/`:

```
app/(admin)/admin/<feature>/
  page.tsx, new/, [id]/edit/, [id]/view/   thin route files
  _components/   presentational UI; group a large flow into subfolders by area (e.g. wizard/steps, wizard/shell, wizard/review)
  _context/      React context providers + their use<X>() hooks for state shared across a component tree; re-export from _context/index.ts
  _hooks/        data fetching, API calls, form/controller and persistence logic (use<Feature>List, use<Feature>Actions, …)
  _lib/          pure, framework-free helpers (mapping, validation, filters, display, export); unit tests in _lib/**/__tests__
```

- Use a context only when several nested components share the same state. Otherwise pass props.
- Each context file throws a clear error from its hook when it's used outside its provider.
- When a hook grows past about 200–300 lines, split it by concern, the way `useWizardPersistence` is separated from `useAuctionWizardController`.
- For simple list/detail screens, `app/(admin)/admin/users/` is the reference implementation. It is also the pattern for data: `@oxneer/api` and TanStack Query (`_hooks/userQueries.ts`), a form saved with `If-Match` (`hooks/useVersionedEdit.ts`), actions by permission from one table (`_lib/user-actions.ts`) and a journey spec on the real backend (`e2e/00-users.spec.ts`). The `admin-screen` skill names the file to mirror for each.

## Every screen must have

Loading (skeleton matching the final layout), empty (with or without filters), error (`ErrorAlert` / `toast.error(getApiErrorMessage(...))`), a mobile layout (cards instead of table rows at `< md`), keyboard and focus states, and `aria-label` on icon-only buttons.

## Project skills

For Oxneer screens the project skills (`admin-screen`, `ui-review`, `run-web`) come before the general design skill (`impeccable`), which is for new visual direction on public or marketing surfaces.

## Reference docs (read when the task touches them)

- `AUCTION_CREATION_FLOW.md`: auction wizard steps, lifecycle and participant journey.
- `ATTRIBUTE_PROTOCOL.md`: component properties and the `ui:` / `form:` / `list:` namespaces. It's about 1,000 lines, so grep its headings and read only the section you need.
