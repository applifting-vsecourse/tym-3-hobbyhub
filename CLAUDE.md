# HobbyHub

App for filling the missing players at sports and hobby events: pnpm monorepo with two apps and their E2E tests.

- `apps/backend` — NestJS + Prisma + Postgres. Auth: BetterAuth (mounted at `/api/auth/*`, treat as a black box). API docs: Swagger at `/api/docs`.
- `apps/frontend` — React + Vite + TanStack Router/Query, Tailwind + shadcn/ui, `ky` + `zod` API client. Feature folders under `src/features/`.
- `apps/e2e` — Playwright tests of the main flows over both apps.

The worked example is events: `Event` model → seed → repository → service → `GET`/`POST /api/events` (DTO-validated, organizer taken from the session) → zod schema → TanStack Query → list page + form (`src/features/event/`). Copy its pattern for new features.

**Before writing or changing any UI, read [`DESIGN.md`](DESIGN.md).** It is a contract, not a suggestion — it exists to stop generated screens drifting into generic nested cards.

## Commands

- `pnpm dev` — everything: env files, Postgres (Docker), migrate, seed, both dev servers
- `pnpm check-all` — lint + type-check + tests + build (same as CI)
- `pnpm backend test` / `pnpm frontend test:ci` — unit tests
- `pnpm e2e test` — E2E tests on their own ports and temporary database; not part of `check-all` or PR CI
- `pnpm backend prisma:migrations:run` — create/apply migrations after schema changes

## Migrations

Prisma migrations live in `apps/backend/prisma/migrations/`. Production runs `prisma migrate deploy` on every push to `main`: it applies every migration folder not yet recorded in the database, in timestamp order, and does not check that order against what is already applied.

- **Never edit a migration that is already on `main`.** It is frozen and CI enforces it (`Check migrations on base branch are unchanged`). Editing its SQL changes nothing in production and forces a database reset for everyone locally. Need to fix or extend it? Write a new migration with `pnpm backend prisma:migrations:run`.
- **A migration added in a PR must sort after every migration on `main`.** CI enforces this (`Check migrations order`). When it fails, or after merging `main` into a branch that adds migrations, run `scripts/rebase-migrations.sh` (agents: the `rebase-migrations` skill): it renames the branch-only migrations to fresh timestamps with their SQL unchanged, replays every migration into an empty local database and checks the result against `schema.prisma`. Only when that fails — a newer migration on `main` changes the same table — does it delete them and let Prisma regenerate one, and then it lists the hand-written SQL (CHECKs, partial indexes, views, data steps) Prisma could not write; add those back by hand and run the script again. Never regenerate a migration by hand to fix its order: Prisma writes only what `schema.prisma` knows and drops the rest without a word.

## Architecture decisions (ADR)

Decisions about the domain model and architecture live in `docs/adr/`, one file per decision, from [`_adr-template.md`](docs/adr/_adr-template.md).

- **The author approves an ADR and vouches for it.** Only the person named as **Autor** moves it from „Navrženo ❓“ to „Přijato ✅“. Nobody approves an ADR on someone else's behalf; taking one over means putting your own name in **Autor** first.
- **Approve before code depends on it.** A migration built on a proposed ADR is frozen once it reaches `main`, so the ADR is accepted in the same PR at the latest, where the review sees both.

## Git Commits

- **Format**: `type(scope): short description` - single line, no body
- **Scope**: workspace names like `backend`, `frontend`, `lib` (can combine: `admin, api, worker`)
- **Types**: `feat`, `fix`, `refactor`, `chore`
- **No multi-line descriptions** - single line only
- **Language**: Czech
- Example: `feat(backend): add Stripe subscription`

## Conventions

Deliberately sparse — this file grows as the team learns what it expects from generated code. Add rules here when you find yourself repeating the same review feedback.

### Backend module layers

Every module under `apps/backend/src/modules/<entity>/` has the same four folders, and a request runs through them in order: controller → service → repository → database. `domain/` is the vocabulary the other three share. `event` is the fullest example; `level` the smallest.

- `domain/` — plain TypeScript: no Nest, no Prisma, no HTTP. Types (`Event`), limits as constants (`EVENT_TITLE_MAX_LENGTH`), derived values (`occupancyOf`) and rule functions (`eventRuleViolations`) that return violation codes and never throw. Tested by calling the function.
- `controllers/` — HTTP only: routes, status codes, guards, Swagger, `dto/`. Reads the body, calls the service, maps the result with `ResponseDto.fromDomain`. No rules, no Prisma. The module's `ValidationPipe` lives in its own file (`events-validation.pipe.ts`) so the DTO spec validates exactly what the endpoints do.
- `services/` — the orchestration: runs the domain rules and turns violations into `apiError(...)` (see below), asks other modules' _services_ (never their repositories) for what it needs, fills in what the client must not send, calls the repository. Tested with a mocked repository.
- `repositories/` — the only place that touches Prisma. Queries and the mapping from rows to domain types; the rest of the module never sees a column name like `locationStreet`. Validates neither shape nor rules — it trusts the layers above, with one exception: a rule that depends on state others can change meanwhile (see below).

Where a check goes:

- **Shape and single fields** (type, required, length, range) → the DTO, with `class-validator` decorators reading the limits from `domain/`.
- **Rules between fields of one entity** (end after start, min ≤ max) → a pure function in `domain/`, called by the service. The form checks the same ones before sending; the server is the one that counts.
- **Rules that need data from elsewhere** (the activity exists, the user may do this) → the service.
- **Rules on state that can change between the read and the write** (free seats, a limit, a payment's state) → the service first, then again in the repository under a row lock, in the same transaction as the write. New code locks with `SELECT … FOR NO KEY UPDATE`; `FOR UPDATE` only when the transaction deletes the row or changes its key, because it also blocks inserts that reference the row. The repository returns the violation, the service turns it into `apiError`. No row lock where one conditional write or a unique index settles it, and an advisory lock for a count that no single row stands for (promotions per recipient). When to use which, and the order of locks: [ADR-0062](docs/adr/adr-0062.md).
- **The database** keeps the same limits as CHECK constraints in the migration — the last line of defence, kept in step by hand and covered by `event-schema.spec.ts` (`DB_TESTS=1 pnpm backend test event-schema`).

Every failure answers with one body ([#374](https://github.com/applifting-vsecourse/tym-3-hobbyhub/issues/374)): `{ statusCode, code, violations, message, details? }`. `code` is the main reason and always `violations[0]`; `violations` are all the reasons a rule returned; `message` is English for logs and Swagger and is never shown; `details` carries data the client shows beside the reason (`blockers`, `nextAllowedAt`), never a reason of its own.

- **Backend:** throw `apiError(HttpStatus.X, violations, { messages?, message?, details? })` from `src/shared/http/api-error.ts`, never `new BadRequestException('sentence')` or codes in `message`. Use the domain's violation codes where they exist. The global `ApiErrorFilter` gives anything else the same shape (`NOT_FOUND` for a bare `NotFoundException`, `INTERNAL_SERVER_ERROR` for a crash), and every module's pipe comes from `apiValidationPipe()` so a refused DTO is `VALIDATION_FAILED` with `details.fields`.
- **Frontend:** read a failure only through `src/lib/apiError.ts` — `refusalOf(error, codesSchema)` for the codes a feature explains, `isRefusedFor`, `errorDetailsOf` — never `error.data` or `response.status` for a refusal. Say it with `errorText(t, error, "feature.refused")`: the feature's sentence of the code, else the shared `errors.codes.<CODE>`, else a general one. A new code the user can meet gets an `errors.codes` key. Tests build bodies with `apiErrorBody`/`apiRefusal` from `src/test/apiError.ts`.

A DTO is the HTTP contract of its own module. One that several modules use (`ActivityResponseDto`, `EventListItemResponseDto`) lives in `src/shared/dto/`; ESLint refuses an import from another module's `controllers/dto`.

`src/shared/` is the one place besides `repositories/` that may touch Prisma, and only for a read several modules share that would otherwise make them depend on each other in a circle: `UserBlockVisibility` (who must not see whom) is the example. Anything else that queries goes in a repository.

Who acts comes from the session (`@User()`), never from the request body: the organizer of an event, the user asking to join one.

### E2E tests

`apps/e2e` covers whole flows, not details: a rule or a state of one component belongs to a unit test. It runs daily over `main` ([ADR-0054](docs/adr/adr-0054.md)). A change of the UI should touch one layer:

- `tests/` — the story and its business result, one file per area. A toast is not a result: check what another person sees, or the page after it loads again. No locators, no API calls (ESLint refuses them).
- `pages/` — the only place with locators: role, label or text, never CSS, `data-testid` or a wait for time. When the UI has no name to grab, give it one in the frontend.
- `data/` — `reference.ts` (what migrations put in), `accounts.ts` (people, one set per worker), `scenarios.ts` (events, groups, requests of one test, made through the API). `database.ts` only for what the API cannot do.
- `fixtures/` — hands the above to a test and cleans up after it. `environment/` — servers, temporary database, simulated services.

Names come from `unique()`, so tests can run in parallel. No retries: a flaky test is a bug to find.

### Folders follow topics

A folder of components that grows past about ten splits into lowercase topic folders, keeping at its top only what several topics use or what fits none of them (`Loader`, `Logo`, `AdminTable`, `ShareEventSheet` with its `ChatShare`; a demo on `/design-system` is not a use): `components/hobbyhub/` (`seats/`, `map/`…) and the `event`, `admin`, `group` and `friendship` features are split (`features/event/components/form/`); a flat feature folder past the mark (today `auth`, `participation-request`) is split by the PR that next adds a component to it. A PascalCase folder holds one component's own parts, next to its file; `components/Header/` and `components/Error/` are older exceptions. Imports name the file, never an `index.ts`.

### A component does one thing

Split a component when you can name a second thing it does: a sheet or dialog of its own, a block with its own state, a long branch per state of the page. Logic without markup goes to a hook, plain functions to `lib/`. ESLint warns when a function in a `.tsx` file passes 150 lines (`max-lines-per-function`, blank lines and comments not counted). Don't add to a component that already warns: split it, or put the new part in its own file. Don't silence the warning with a disable comment.

One component per file, named after it (`react/no-multi-comp` is an error; tests may keep their harness components). A part used only by one component goes to a folder named after that component, next to it (`MyEventsOverview.tsx` + `MyEventsOverview/LoadMore.tsx`); a part several components use sits next to them. Parts of parts sit flat in the same folder. A type or constant a child shares with its parent goes to a `.ts` file beside them, a function to `lib/` — a child never imports from its parent. The shared `components/hobbyhub/` stays the home of its components, however few use them. In `src/routes/`, the folder is named after the route file with a leading `-`, so the router skips it (`ratings.tsx` → `-ratings/`, `__root.tsx` → `-root/`, `groups/index.tsx` → `groups/-index/`), and the route's own helpers live in it.

### Comments say why, not what

Comment what the code can't say for itself: a reason, a contract, a trap the next reader would fall into ("distinct keys, or React reuses the button and submits the form"). Names and types already say what something is; a comment that repeats them goes. No issue numbers (`#215`) or spec ids (`F-06.4`), in comments or test names: the PR links the issue, `git blame` finds the PR, and the number stays behind when a later issue changes the behaviour. A link to an ADR may stay — it is where the reason lives. Migrations already on `main` are frozen, comments included.

### UI controls come from the kit

Need a control that isn't in `src/components/ui/`? Add it with `pnpm dlx shadcn@latest add <name>` — don't hand-roll one in a feature folder, even where a native input would do the job. One accessibility implementation to reason about beats a per-control judgement call.

The CLI sometimes writes `import { cn } from "cn"` and installs an unrelated `cn` package — change the import to `@/lib/utils` and `pnpm remove cn`.

The CLI puts `shadow-xs`/`shadow-sm` on inputs, textareas and cards. [`DESIGN.md`](DESIGN.md) keeps shadows for things that genuinely float — dialogs, dropdowns, toasts. Strip them.

### Every page sits in `AppShell`

A route outside `_ProtectedPages` wraps its content in `AppShell` itself (pass the page's column as `className`) — never a bare `Header` with its own `<main>`, which silently drops the navigation; only sign-in/sign-up (`AuthLayout`) and the crash screen (`RootErrorBoundary`) go without it. The administration is an exception: `/admin/*` sits in `AdminShell` (its own header and navigation, no user navigation) and `/admin/login` in `AuthLayout` ([ADR-0010](docs/adr/adr-0010.md)). The onboarding (`/onboarding` and its last page) sits in `OnboardingFrame`, without any navigation on purpose; its routes call `requireSession` themselves.

### Forms go through `AppForm`

Build every form with `AppForm` from `src/components/form/AppForm.tsx`, never with `Form` from the kit (ESLint refuses that import). `AppForm` is the `<form>` element, the react-hook-form provider and the unsaved-changes guard in one: leaving a page with a dirty form, inside the app or by closing the tab, asks first, until a submit succeeds. Let a failed save throw from `onSubmit` so react-hook-form records it; the page shows the error from its mutation state. Pass `isGuarded={false}` only where half-typed input costs nothing (sign-in, a one-line post). Tests of guarded forms render through `renderWithRouter` from `src/test/`, because the guard needs the router.

### The app is already running

Assume the dev servers are up. If something is listening on the app's ports, that is this application: use it. Don't start a second instance, don't restart it, don't run `pnpm dev`.

Don't reach for the browser to check your own work. Tests and type-checks are the evidence; open the running app when asked to, not on your own initiative. The exception is a change to how the UI looks or behaves on phones: check it in the iOS Simulator (its `localhost` is this machine). jsdom and a desktop browser don't show iOS zoom on focus, native date inputs, the on-screen keyboard or bars fixed to the bottom.

### Text lives in translations

No user-facing strings in components — not text, `aria-label`s, placeholders or validation messages. Add the key to both `apps/frontend/src/i18n/locales/cs/common.json` and `.../en/common.json` and read it with `useTranslation()`. Czech is the default and types the keys; a test fails if the two files drift apart. Plurals use `_one`/`_few`/`_other` keys, dates and numbers go through `Intl`. `i18next/no-literal-string` warns about what is still hardcoded.

### Who sees what lives in the visibility matrix

[`docs/visibility-matrix/README.md`](docs/visibility-matrix/README.md) says which role sees which data. Read it before adding a field to a response DTO or a page that shows someone's data, and update it in the same PR when you add a field or a role. A cell marked ❓ is undecided: ask, don't pick an answer in code.

### Legal documents are versions in the database

The terms of use and the privacy policy live in `legal_document` ([ADR-0047](docs/adr/adr-0047.md)); a sign-up records the versions valid at that moment. Rows are only added, in a new migration, with a new `version` and the day it is valid from: never change or delete one, someone agreed to it. A change in what personal data the app collects, whom it passes it to or what it keeps in the browser needs a new version of the privacy policy. An optional cookie goes through `OPTIONAL_COOKIES` in `src/features/legal/lib/optionalCookies.ts`, which turns the cookie banner on.
