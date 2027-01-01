# HobbyHub Backend

The REST API behind [HobbyHub](../../README.md): NestJS, Prisma and PostgreSQL, with sign-in by [BetterAuth](https://www.better-auth.com). It serves the app at `/api` and the administration at `/api/admin`; administrators have their own accounts and sign-in (`/api/admin-auth`).

## Running it

`pnpm dev` from the root starts everything; the [root README](../../README.md#quick-start) has the prerequisites, the addresses and what to do when something goes wrong. To run only the backend:

```shell
pnpm env:check              # creates the missing .env files from .env.example
pnpm backend docker:up:wait # Postgres and Mailpit
pnpm backend migrate        # applies the migrations
pnpm backend seed           # demo data
pnpm backend start:dev      # watch mode
```

| What                   | Where                                    |
| ---------------------- | ---------------------------------------- |
| API                    | http://localhost:4050/api                |
| Swagger                | http://localhost:4050/api/docs           |
| BetterAuth's endpoints | http://localhost:4050/api/auth/reference |
| Health check           | http://localhost:4050/api/health         |
| Postgres               | `localhost:5433`, user, password and database `quacker`  |
| Mailpit                | http://localhost:8025, SMTP on 1025      |

The variables are explained in [`.env.example`](.env.example). `src/shared/config/config.service.ts` reads and validates them on start, except `DATABASE_URL`, which Prisma takes straight from the environment.

## Structure

```
prisma/          schema.prisma and migrations/
src/modules/     features, one folder per entity
src/shared/      what several modules use: sign-in, error bodies, payment gateway, audit log
src/core/        what would fit any application: Prisma client, e-mail
src/scripts/     seed and the administrators' scripts
src/test/        helpers of the tests
src/visibility-matrix/  tests of who sees what, over HTTP
```

The layers of a module, where a check belongs and how a failure is answered are in the root [`CLAUDE.md`](../../CLAUDE.md), section "Backend module layers". Why things are the way they are is in [`docs/adr/`](../../docs/adr/), who may see which data in the [visibility matrix](../../docs/visibility-matrix/README.md).

### Modules

| Module                  | What it does                                                              |
| ----------------------- | ------------------------------------------------------------------------- |
| `account`               | Download of a person's own data and deletion of their account             |
| `activity`              | Activities and their categories                                           |
| `administrator`         | Administrators: invitations, access, reset of their MFA                   |
| `audit-log`             | Reading what administrators did                                           |
| `cancellation-reason`   | Reasons an organizer can cancel an event for                              |
| `direct-message`        | Private messages between friends                                          |
| `event`                 | Events: writes, lists, detail, moderation, topping, statistics, reminders |
| `event-interest`        | Saved events and watching a full one for a free seat                      |
| `event-message`         | Noticeboard of an event, with reactions and polls                         |
| `event-promotion`       | Promoting an event to people who play its activity                        |
| `friendship`            | Friend requests and friends                                               |
| `group`                 | Groups, their members and their administration                            |
| `group-invitation`      | Invitations to a group                                                    |
| `landing`               | The landing page, put together from other modules                         |
| `legal-document`        | Versions of the terms of use and the privacy policy                       |
| `level`                 | Levels of a player                                                        |
| `membership-request`    | Requests to join a group                                                  |
| `my-events`             | The signed-in user's own overview of events                               |
| `notification`          | Notifications in the app and by e-mail                                    |
| `onboarding`            | The steps after registration                                              |
| `participation-request` | Requests to join an event, seats and attendance                           |
| `partner`               | "Najdi parťáka": a deck of players to swipe                               |
| `profile`               | Own and public profile, and users in the administration                   |
| `rating`                | Ratings between organizer and participants after an event                 |
| `report`                | Reports of events and users, and their queue in the administration        |
| `report-reason`         | Reasons for a report                                                      |
| `subscription`          | HobbyHub Premium: payments, renewals, refunds                             |
| `user-block`            | Blocking between people                                                   |
| `welcome`               | The API's welcome message and the health check                            |

## Database and migrations

```shell
pnpm backend prisma:migrations:run      # create and apply a migration after a change of schema.prisma
pnpm backend prisma:migrations:generate <name> # only write it, to add SQL by hand first
pnpm backend prisma:studio              # browse the data
pnpm backend db:reset                   # wipe and replay the migrations; no users until you run the seed
```

Since Prisma 7 none of them generates the client: `start:dev`, `seed` and `build` do it first, `pnpm backend prisma:generate` does only that.

A migration on `main` is frozen and a new one must sort after it: the rules, and `scripts/rebase-migrations.sh` that fixes the order, are in [`CLAUDE.md`](../../CLAUDE.md), section "Migrations".

After a change of BetterAuth's options or plugins in `src/shared/auth/config/better-auth.config.ts`, which the running app and the CLI share, `pnpm backend auth:generate` writes the tables it needs into `schema.prisma`.

### Seed

On a database with users, `pnpm backend seed` deletes nobody: it adds the examples that are missing and gives `caffeinatedduck` its promotions and toppings back. Without users it starts from scratch and clears what is there, administrators included. The accounts and their passwords are in the [root README](../../README.md#seeded-users), the code in `src/scripts/seed/seed/`. Activities, levels and other lookup tables come from migrations, so production has them without a seed.

## Tests

```shell
pnpm backend test                       # unit tests; those that need Postgres are skipped
DB_TESTS=1 pnpm backend test            # all of them, as CI runs them
DB_TESTS=1 pnpm backend test event-schema # one file
```

With `DB_TESTS` the specs connect to `DATABASE_URL` from `.env`, which has to have the migrations applied, and clean up after themselves.

A `*.http.spec.ts` goes through the whole application: `createHttpTestApp()` from `src/test/http-test-app.ts` starts it the way `main.ts` does, and `aSignedInUser()` gives a person with the cookie of a real session. Use it where the guard, the DTO or the response is what matters; rules and services have unit tests.

## E-mails

Every e-mail of the running app is a row in `email_delivery` first and a poller sends it ([ADR-0018](../../docs/adr/adr-0018.md)), so a module calls the outbox (`@InjectEmailOutbox()`), never an adapter. The adapter follows from `.env`: Resend with `RESEND_API_KEY`, else SMTP with `SMTP_HOST`, `SMTP_USERNAME` and `SMTP_PASSWORD`, else the log. `.env.example` points SMTP at Mailpit, so nothing leaves the machine.

The templates are React components in `src/core/email/templates/`; `pnpm backend email:dev` previews them.

## Payments

Premium, topping and promotion are paid through `PaymentGateway` (`src/shared/payment-gateway/`). Without `STRIPE_SECRET_KEY` it is a mock with its own page ([ADR-0032](../../docs/adr/adr-0032.md)); with a Stripe test key (`sk_test_…`) it is Stripe Checkout ([ADR-0045](../../docs/adr/adr-0045.md)). A live key stops the backend from starting.

## Administrators

```shell
ADMIN_PASSWORD='…' pnpm backend admin:create --email jana@example.com --name "Jana"
pnpm backend admin:reset-mfa --email jana@example.com
```

The first creates an account, and leaves an existing one alone. The second is for an administrator who lost both the authenticator and the backup codes when no colleague can reset it: it signs them out and the next sign-in sets MFA up again ([ADR-0046](../../docs/adr/adr-0046.md)). In the production container they are `admin:create:prod` and `admin:reset-mfa:prod`.
