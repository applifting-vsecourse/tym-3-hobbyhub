---
name: rebase-migrations
description: Move all branch-only Prisma migrations after main's newest migration with their SQL unchanged, verify that every migration replays into schema.prisma, and fall back to regenerating them only when that fails. Use when CI's "Check migrations order" fails, after merging main into a feature branch that adds migrations, or when a branch has a noisy chain of incremental migrations before merging.
---

# Rebase migrations

Goal: every migration folder that exists on this branch but not on `main` sorts after `main`'s newest migration, still carries all of its SQL, and the whole chain replays into `schema.prisma`.

Most migrations here carry SQL that Prisma cannot write: CHECK constraints, partial indexes, views, data steps. Regenerating a migration from `schema.prisma` drops all of it without a word, so the script renames first and regenerates only when renaming is proven not to be enough.

All of the work is in a plain shell script so that teammates without an agent can run it too:

```bash
scripts/rebase-migrations.sh [<migration-name>]
```

`<migration-name>` (kebab-case, e.g. `f-03-event-schema`) only names the migration the fallback generates; without it the fallback reuses the name of the newest branch-only migration.

## What the script does

1. Pre-flight: refuses to run on `main`, fetches `origin/main`, lists the branch-only migration folders and stops if any migration that is also on `main` was modified (migrations on `main` are frozen). Shows the planned renames and asks for confirmation.
2. Rename: when a branch-only migration does not sort after `main`'s newest one, every branch-only migration gets a fresh timestamp (in its original order); the SQL stays byte for byte.
3. Verify: `prisma migrate reset` drops the local database and replays every migration from scratch and `prisma migrate diff --exit-code` confirms the result equals `schema.prisma`. Both pass → seed (`migrate reset` does not seed in Prisma 7), type-check, order check, **Done**. When the reset fails on something other than a migration (Postgres down, Prisma refusing the reset), the script stops: nothing was verified, and it never falls back for that. A failing seed stops it too, with the migrations verified.
4. Fallback, only when step 3 fails (typically a newer migration on `main` changes the same table). Asks for confirmation, copies the branch-only migrations to a temp folder, deletes them, resets the database to `main`'s migrations and runs `prisma migrate dev --name <name>`, then seeds and verifies as above.
5. Right after Prisma generated the migration, and before any later step can stop the script, lists every hand-written statement of the deleted migrations that no migration has now, e.g. `missing CHECK ("stars" BETWEEN 1 AND 5) ("rating_stars_range" on "rating")`, `missing partial index ...`, `missing view ...`, `missing data step: ...`, `missing rename: ...`, `missing drop of "payment_event_when_topping": ...` (a dropped or renamed hand-written CHECK or index counts too). DDL Prisma writes itself (tables, columns, keys, plain indexes, enums) is not listed: the new migration has it in its own form. With anything listed, the script ends with exit code 3 instead of reporting Done.

Pass `--yes` to skip the confirmations, `--dry-run` to only print the plan and `--regenerate` to skip renaming and go straight to the fallback (e.g. to squash a noisy chain of migrations; it still lists what was lost).

## Before running it as an agent

The script runs `prisma migrate reset`, and Prisma refuses that command when an AI agent invokes it unless the user explicitly consented. Ask the user first, saying it drops and re-seeds the **local** database (`localhost:5433`, never production), and follow Prisma's own instructions for passing their answer. Without a clear yes, give the user the command to run themselves. When the reset is refused, the script stops with "prisma migrate reset failed, and not on a migration" and does not fall back: never treat that as a reason to regenerate.

## After it finishes

- **Done after renaming:** nothing to review in the SQL; suggest committing the renamed folders, e.g. `chore(backend): přeřazení migrací za main`. **Do not commit automatically.**
- **Exit code 3 (hand-written SQL missing):** show the user the list. For each statement still needed, copy it from the old SQL in the printed temp folder into the new migration (or into a new one from `pnpm backend prisma:migrations:generate <name>` when Prisma generated none), adjusted to the tables as they are now. Statements that `main` already made unnecessary are left out. Then run the script again: it renames nothing and only replays and verifies.
- **Done after the fallback** (nothing missing): review the generated `migration.sql` with the user and suggest committing the removed and the new migration together.
- If Prisma reports "Already in sync" and nothing is missing, the schema matches `main` after the deletions and there is nothing to migrate. Say so instead of inventing a migration.
- If the final verify step fails, the migration does not produce the schema. Show the full output and stop.

## Never

- Edit a migration folder that exists on `main`. Write a new migration instead.
- Regenerate a branch migration by hand (delete + `prisma migrate dev`) to fix its order. The hand-written SQL disappears silently; this script at least lists it.
- Treat the fallback's output as finished while it lists missing statements.
