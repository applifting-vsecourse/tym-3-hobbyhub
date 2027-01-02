# HobbyHub

HobbyHub helps people fill the missing players for sports and hobby events before the event gets cancelled. An organizer posts an event and says how many people it still needs to reach the minimum; others find the free seats on the map or in the list, ask to join, and the organizer approves them.

Team 3's project for [4IT580](https://4it580.vse.cz), built on the course's full-stack starter template.

**Stack:** React + Vite + TanStack Router/Query + Tailwind/shadcn (frontend) · NestJS + Prisma + PostgreSQL + BetterAuth (backend) · pnpm workspaces.

What the app does today:

- **Accounts** — sign-up and login (BetterAuth), onboarding after registration: favourite activities, the town or neighbourhood you live in and how far you'll travel, a picture and a bio, and at the end a few events you can join.
- **Events** — create an event in three steps (what and when, who and how many, details), edit or cancel it; browse upcoming events as a list or on a map, search and filter them, and open a public event detail with participant statistics.
- **Participation** — ask to join an event; the organizer approves or rejects the requests and sees the participants. A rejected request is final for that event ([ADR-0013](docs/adr/adr-0013.md)).
- **Groups** — create a group, browse the list of groups, ask to become a member; the group's founder and admins handle the requests and manage members ([ADR-0007](docs/adr/adr-0007.md), [ADR-0014](docs/adr/adr-0014.md)).
- **Czech and English** — Czech is the default language.

Domain and architecture decisions are recorded in [`docs/adr/`](docs/adr/), wireframes in [`docs/wireframes/`](docs/wireframes/).

## Prerequisites

- Node.js 24 — the version in [`.nvmrc`](.nvmrc). With nvm or fnm, `nvm use` picks it up from anywhere in the repo (they search parent directories), and every `package.json` declares it too, so pnpm warns if you are on an older one.
- pnpm — `corepack enable` picks the version from `package.json`
- Docker (for the database)

## Quick start

```shell
pnpm install
pnpm dev
```

`pnpm dev` does everything: creates `.env` files from examples, starts Postgres in Docker, applies migrations, seeds demo data, and runs both dev servers.

| What               | Where                                                |
| ------------------ | ---------------------------------------------------- |
| Frontend           | http://localhost:3050                                |
| API                | http://localhost:4050/api                            |
| API docs (Swagger) | http://localhost:4050/api/docs                       |
| Auth API docs      | http://localhost:4050/api/auth/reference             |
| DB browser         | `pnpm backend prisma:studio` → http://localhost:5555 |

The ports are deliberately odd — 3050, 4050, and Postgres on 5433 rather than the usual 3000, 4000 and 5432 — so the stack doesn't fight whatever else you have running. They're pinned rather than auto-incremented: the API only accepts requests from the frontend's exact origin, so a port that silently moved would surface as an unexplained CORS error.

### Seeded users

| Email                          | Password        |
| ------------------------------ | --------------- |
| `caffeinatedduck@example.com`  | `password1`     |
| `deepduckthoughts@example.com` | `password2`     |
| `breadcritic@example.com`      | `password3`     |
| `migrationseason@example.com`  | `password4`     |
| `pondadmin@example.com`        | `password5`     |
| `freshduckling@example.com`    | `password6`     |
| `lostgosling@example.com`      | `password7`     |
| `admin@example.com`            | `adminpassword` |

`admin@example.com` signs in to the administration at http://localhost:3050/admin. The first sign-in asks to set up two-factor authentication with an authenticator app ([ADR-0046](docs/adr/adr-0046.md)); it stays set up until the database is wiped. Lost it? `pnpm backend admin:reset-mfa --email admin@example.com`.

Besides them there are 60 players to promote events to (#300): `hracpraha01`–`hracpraha40` and `hracbrno01`–`hracbrno20` `@example.com`, all with `password8`. Every popular activity has 6 or 7 of them in Prague, the 20 most popular ones also in Brno, so promoting an event there reaches someone, your own events included. `caffeinatedduck` has premium, and every `pnpm dev` (or `pnpm backend seed`) gives them all 3 promotions back.

Locally, every email lands in **Mailpit at http://localhost:8025**, a local inbox that `pnpm dev` starts with the database. Nothing leaves your machine. `apps/backend/.env.example` points SMTP at it (`SMTP_HOST=localhost`, `SMTP_PORT=1025`, `SMTP_ALLOW_SELF_SIGNED=true` for Mailpit's self-signed STARTTLS certificate, accepted only with `NODE_ENV=development`). An `apps/backend/.env` created before Mailpit keeps its old values: copy the `SMTP_*` lines over to use it. With `SMTP_HOST` empty, emails are only printed to the backend terminal (console mailer).

Every email — verification, password reset and each notification — is first a row in the `email_delivery` table; a poller in the backend sends it within a few seconds, retries temporary failures and records the outcome (ADR-0018). To see why an email did not arrive, look at its row (`status`, `lastError`, `skipReason`), e.g. in `pnpm backend prisma:studio`.

## Everyday commands

```shell
pnpm check-all                     # lint + type-check + tests + builds (what CI runs)
pnpm backend test                  # backend unit tests (jest)
pnpm frontend test:ci              # frontend component tests (vitest)
pnpm e2e test                      # end-to-end tests (Playwright), see below
pnpm backend prisma:migrations:run # create + apply a migration after schema changes
scripts/rebase-migrations.sh       # move branch-only migrations after main's, then verify
pnpm backend prisma:studio         # browse/edit the database
pnpm backend seed                  # re-seed the database
pnpm dev:down                      # stop the database container
```

### End-to-end tests

`apps/e2e` clicks through the main flows in Chromium, Firefox and WebKit against the real frontend, backend and database ([ADR-0054](docs/adr/adr-0054.md)).

```shell
pnpm e2e browsers:install          # once: the browsers Playwright drives
pnpm e2e test                      # the whole suite
pnpm e2e test tests/events.spec.ts --project=chromium
pnpm e2e test:ui                   # step through the tests
pnpm e2e report                    # HTML report of the last run, with traces of failures
```

It needs only the containers (`pnpm backend docker:up:wait`), not the dev servers: a run builds the app, serves it on ports 3150 and 4150 and makes its own temporary database, which it drops at the end. Your development database is never touched. Payments go through the mock gateway, e-mails to Mailpit, Mapbox is simulated.

The suite does not run on pull requests. The [E2E workflow](.github/workflows/e2e.yml) runs it once a day over `main`, or by hand from the Actions tab; the report and the traces are artifacts of the run. When it fails, it opens an issue labelled "E2E selhání", and closes it once a run passes again.

## Merging to `main`

A pull request needs one approval, a green `verify` check and a branch up to date with `main`; GitHub enforces it and the `review-PR` skill follows it.

## Deployment

The whole app ships as one Docker Compose stack — Postgres, the backend, and the frontend (built to static files, served by nginx). See [`docker-compose.yml`](docker-compose.yml).

```shell
cp .env.example .env     # then edit: secrets, and the public URLs
docker compose up --build
```

On **Coolify** (Hetzner): create a Docker Compose resource pointing at this repo, set the variables from `.env.example` in the resource's environment, and assign domains to the `frontend` and `backend` services. Coolify's proxy handles TLS, so the published host ports only matter for local runs.

Two things worth knowing:

- **You set exactly two URLs**, `BACKEND_URL` and `FRONTEND_URL`. The backend uses them for CORS, BetterAuth trusted origins and password-reset links; the frontend's API URL is derived from `BACKEND_URL`. Point them at the real domains or the backend rejects the browser.
- **The frontend bakes its API URL in at build time** (`VITE_*` are build args, not runtime env), so changing `BACKEND_URL` needs a rebuild, not just a restart.
- **E-mail settings come from GitHub, not Coolify.** Coolify's variables are fixed by the course, so `deploy.yml` bakes them into the backend image: repository variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM` and secrets `SMTP_USERNAME`, `SMTP_PASSWORD` (Settings → Secrets and variables → Actions). Without `SMTP_HOST` the backend only logs e-mails. Anyone who can pull the image can read the password. **Google sign-in** works the same way: the repository variable `GOOGLE_CLIENT_ID` and the secret `GOOGLE_CLIENT_SECRET` come from GitHub (without them Google sign-in is off). In Google Cloud Console the OAuth client needs `https://<backend domain>/api/auth/callback/google` as a redirect URI and the frontend's address as an authorized JavaScript origin, and the consent screen has to be published (Audience → Publish app) for anyone to sign in. **Payments** too: with the secret `STRIPE_SECRET_KEY` (a Stripe test-mode key, `sk_test_…`) the app pays through Stripe Checkout, without it through the mock gateway; a live key stops the backend from starting ([ADR-0045](docs/adr/adr-0045.md)).
- **Production migrates but does not seed** — the container runs `prisma migrate deploy` then starts. A fresh deployment has an empty database, so the first account is created through the sign-up form. The lookup tables (activities, levels, cancellation reasons) are data migrations, so they are there from the first deployment; demo events and groups for testing come from a one-off data migration too (issue #120), attached to whoever has signed up by then.

## When something goes wrong

| Symptom                                                  | Cause / fix                                                                                                                                                                                                                                                 |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev` fails immediately, Docker errors              | Docker Desktop isn't running. Start it and retry.                                                                                                                                                                                                           |
| `Port 3050 is already in use`                            | Another app has it. Stop it — the port is pinned on purpose, because the API only accepts requests from `http://localhost:3050`.                                                                                                                            |
| Page loads but login fails, console shows a CORS error   | The frontend is on a different port than the API expects. See above.                                                                                                                                                                                        |
| `EADDRINUSE :::4050`                                     | An old backend is still running: `lsof -i :4050` then kill the process.                                                                                                                                                                                     |
| Prisma: "column does not exist" after editing the schema | You changed `schema.prisma` without migrating: `pnpm backend prisma:migrations:run`.                                                                                                                                                                        |
| Want the demo data back / a clean database               | `pnpm backend db:reset && pnpm backend seed` — the first wipes the database and replays the migrations, the second fills in the demo data. (`pnpm backend seed` alone does **not** wipe a database with users; it only adds the examples that are missing.) |
| A commit is blocked by lint or formatting                | The pre-commit hook auto-fixes what it can; fix the rest, or `git commit --no-verify` to bypass it once.                                                                                                                                                    |
| Browser shows a red error overlay while typing           | That's the type/lint checker, not a crash. Read the message — the app is still running.                                                                                                                                                                     |

## Layout

```
apps/backend/   NestJS — src/modules (features), src/core, src/shared; prisma/ (schema, migrations)
apps/frontend/  React — src/routes (pages), src/features (feature folders), src/components (UI kit)
apps/e2e/       Playwright — tests, pages (page objects), fixtures, data, environment (servers, temporary database)
```

Working conventions for AI-assisted development: [`CLAUDE.md`](CLAUDE.md). UI rules every screen must follow: [`DESIGN.md`](DESIGN.md).
