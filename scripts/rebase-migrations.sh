#!/usr/bin/env bash
# ============================================================
# Move every Prisma migration that exists on this branch but not
# on main after main's newest migration, and prove the result.
#
# 1. Rename: the branch-only migrations get fresh timestamps and
#    keep their SQL byte for byte. Most migrations carry SQL that
#    Prisma cannot write (CHECKs, partial indexes, views, data
#    steps), so renaming is the default.
# 2. Verify: the local database is dropped, every migration is
#    replayed from scratch and `prisma migrate diff` checks that
#    the result matches schema.prisma. Both pass = done.
# 3. Fallback, only when step 2 fails (typically a newer migration
#    on main changes the same table): the branch-only migrations
#    are deleted and Prisma generates one from main's history to
#    schema.prisma. Prisma writes only what schema.prisma knows,
#    so the script then lists every statement of the deleted
#    migrations missing from the new one (e.g. "missing CHECK
#    (score BETWEEN 1 AND 5)"). Add them back by hand, then run
#    the script again.
#
# Usage:
#   scripts/rebase-migrations.sh [<migration-name>] [--yes] [--dry-run] [--regenerate]
#     <migration-name>  kebab-case, e.g. f-03-event-schema; names the
#                       migration the fallback generates (default: the
#                       name of the newest branch-only migration)
#     --yes             skip the confirmation prompts
#     --dry-run         only show what would be renamed
#     --regenerate      skip renaming and go straight to the fallback,
#                       e.g. to squash a noisy chain of migrations
#
# Needs the local dev database running (`pnpm dev` starts it).
# The database is reset: local data is replaced by the seed.
# Nothing is committed.
# ============================================================
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

MIGRATIONS_DIR="apps/backend/prisma/migrations"
BASE_REF="origin/main"
NAME=""
YES=0
DRY_RUN=0
REGENERATE=0

usage() {
  sed -n '2,35p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-1}"
}
die() { echo "Error: $*" >&2; exit 1; }
step() { echo; echo "==> $*"; }
confirm() {
  (( YES )) && return 0
  echo
  read -r -p "$1 [y/N] " answer
  [[ "$answer" =~ ^[Yy]$ ]]
}

for arg in "$@"; do
  case "$arg" in
    --yes|-y) YES=1 ;;
    --dry-run) DRY_RUN=1 ;;
    --regenerate) REGENERATE=1 ;;
    -h|--help) usage 0 ;;
    -*) die "unknown option '$arg'" ;;
    *) [[ -z "$NAME" ]] && NAME="$arg" || die "unexpected argument '$arg'" ;;
  esac
done
[[ -z "$NAME" || "$NAME" =~ ^[a-z0-9][a-z0-9_-]*$ ]] || die "migration name must be kebab-case (a-z, 0-9, -, _)"

list_at_ref() { git ls-tree -d --name-only "$1" "$MIGRATIONS_DIR/" | xargs -n1 basename | sort; }
list_worktree() { find "$MIGRATIONS_DIR" -mindepth 1 -maxdepth 1 -type d -exec basename {} \; | sort; }
list_branch_only() { comm -13 <(echo "$base_migrations") <(list_worktree); }
# Not `pnpm --filter`: it turns every failure into exit code 1.
prisma() { (cd apps/backend && pnpm exec prisma "$@"); }

# Drops the local database, replays every migration in the folder and checks
# that the result is schema.prisma. Returns 1 when the migrations themselves
# are at fault (the fallback may help). Any other failure of the reset stops
# the script: the database was then not replayed from scratch, and checking it
# as it is could pass on a database migrated long ago.
replay_and_diff() {
  local reset_log diff_status=0
  reset_log="$(mktemp)"
  step "Replaying every migration into an empty local database"
  # Prisma 7's `migrate reset` does not seed; the caller seeds afterwards.
  if ! prisma migrate reset --force 2>&1 | tee "$reset_log"; then
    if grep -qiE 'migration failed to apply|P3018' "$reset_log"; then
      rm -f "$reset_log"
      echo "  FAILED: a migration does not apply (see the error above)"
      return 1
    fi
    rm -f "$reset_log"
    die "prisma migrate reset failed, and not on a migration (see above): Postgres down or Prisma refusing the reset. Nothing is verified. Fix that, then run the script again; renamed migrations stay renamed."
  fi
  rm -f "$reset_log"

  step "Checking that the migrated database matches schema.prisma"
  # --exit-code: 0 = no diff, 2 = diff, 1 = error
  prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code || diff_status=$?
  if (( diff_status == 2 )); then
    echo "  FAILED: the migrations do not add up to schema.prisma (the diff above is what is missing)"
    return 1
  fi
  (( diff_status == 0 )) || die "prisma migrate diff could not run (see above)"
  echo "  database schema == schema.prisma"
}

final_checks() {
  step "Type-checking backend against the regenerated Prisma client"
  pnpm --filter backend exec tsc --noEmit -p tsconfig.build.json

  step "Checking migration order against $BASE_REF"
  scripts/check-migrations-order.sh "$BASE_REF"
}

# N consecutive migration timestamps (UTC, one second apart), the first one
# after both now and NEWEST_ON_MAIN, which may carry a hand-picked future time.
next_timestamps() {
  node -e '
    const [count, newest] = process.argv.slice(1);
    const m = newest.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
    const afterNewest = m ? Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5], m[6]) + 1000 : 0;
    const first = Math.max(Math.floor(Date.now() / 1000) * 1000, afterNewest);
    for (let i = 0; i < Number(count); i++) {
      console.log(new Date(first + i * 1000).toISOString().replace(/\D/g, "").slice(0, 14));
    }
  ' "$1" "$2"
}

# ---------- 1. pre-flight ----------
step "Pre-flight"
branch="$(git branch --show-current)"
[[ -n "$branch" ]] || die "detached HEAD; check out your feature branch first"
[[ "$branch" != "main" ]] || die "refusing to run on main"
git fetch --quiet origin main

base_migrations="$(list_at_ref "$BASE_REF")"
branch_only="$(list_branch_only)"
last_base="$(echo "$base_migrations" | tail -n1)"
last_base_ts="${last_base%%_*}"

# Migrations shared with main must be byte-identical: they are frozen.
scripts/check-migrations-frozen.sh "$BASE_REF" >/dev/null \
  || { scripts/check-migrations-frozen.sh "$BASE_REF" || true; die "fix the frozen migrations above before rebasing"; }

echo "Branch: $branch"
echo "Newest migration on $BASE_REF: $last_base"

# Rename only when something is out of order; then every branch-only migration
# moves, so they keep their relative order after main's newest one.
renames=()
if [[ -n "$branch_only" ]] && (( ! REGENERATE )); then
  misplaced=0
  while IFS= read -r dir; do
    ts="${dir%%_*}"
    [[ "$ts" =~ ^[0-9]{14}$ ]] && (( ts > last_base_ts )) || misplaced=1
  done <<< "$branch_only"
  if (( misplaced )); then
    count="$(wc -l <<< "$branch_only" | tr -d ' ')"
    timestamps=()
    while IFS= read -r ts; do timestamps+=("$ts"); done < <(next_timestamps "$count" "$last_base_ts")
    i=0
    while IFS= read -r dir; do
      renames+=("$dir ${timestamps[$i]}_${dir#*_}")
      i=$((i + 1))
    done <<< "$branch_only"
  fi
fi

if [[ -z "$branch_only" ]]; then
  echo "No branch-only migrations. A migration will be generated only if schema.prisma differs from $BASE_REF."
elif (( REGENERATE )); then
  echo "--regenerate: these branch-only migrations will be DELETED and Prisma will generate one in their place:"
  echo "$branch_only" | sed 's/^/  /'
elif (( ${#renames[@]} == 0 )); then
  echo "Branch-only migrations already come after $last_base; they stay as they are:"
  echo "$branch_only" | sed 's/^/  /'
else
  echo "Branch-only migrations that will be RENAMED (their SQL stays unchanged):"
  for pair in "${renames[@]}"; do echo "  ${pair% *}  ->  ${pair#* }"; done
fi

if (( DRY_RUN )); then echo; echo "Dry run: stopping here."; exit 0; fi
confirm "Continue? Local database data will be replaced by the seed." || { echo "Aborted."; exit 1; }

# ---------- 2. rename + verify ----------
if (( ! REGENERATE )); then
  if (( ${#renames[@]} > 0 )); then
    step "Renaming branch-only migrations"
    for pair in "${renames[@]}"; do
      mv "$MIGRATIONS_DIR/${pair% *}" "$MIGRATIONS_DIR/${pair#* }"
      echo "  ${pair% *} -> ${pair#* }"
    done
  fi

  if replay_and_diff; then
    step "Seeding"
    pnpm --filter backend seed \
      || die "the migrations replay into schema.prisma, but the seed failed (see above), so the local database is empty. Fix the seed and run \`pnpm backend seed\`; renamed migrations stay renamed."
    final_checks
    step "Done"
    if (( ${#renames[@]} > 0 )); then
      echo "Renamed:"
      for pair in "${renames[@]}"; do echo "  ${pair% *} -> ${pair#* }"; done
    else
      echo "Nothing renamed."
    fi
    cat <<MSG
Every migration replays from scratch and the result matches schema.prisma.
Nothing has been committed. Commit the renamed folders, e.g.:
  git add $MIGRATIONS_DIR && git commit -m "chore(backend): přeřazení migrací za main"
MSG
    exit 0
  fi

  step "Renaming is not enough"
  cat <<MSG
The migrations above do not replay into schema.prisma. Typically a newer
migration on $BASE_REF changes the same table as a migration of this branch.

Fallback: delete the branch-only migrations and let Prisma generate one from
$BASE_REF's migrations to schema.prisma. Prisma writes only what schema.prisma
describes: hand-written SQL (CHECKs, partial indexes, views, data steps) will
be listed afterwards, for you to add back by hand.
MSG
  confirm "Run the fallback?" || { echo "Stopped. The renamed migrations are left in place."; exit 1; }
fi

# ---------- 3. fallback: regenerate ----------
branch_only="$(list_branch_only)"
if [[ -z "$NAME" ]]; then
  newest_branch_only="$(echo "$branch_only" | tail -n1)"
  [[ -n "$newest_branch_only" ]] || die "no branch-only migration to take a name from; pass <migration-name>"
  NAME="${newest_branch_only#*_}"
fi

tmp_root="${TMPDIR:-/tmp}"
backup_dir="$(mktemp -d "${tmp_root%/}/rebase-migrations.XXXXXX")"

# Lists every hand-written statement of the deleted migrations that no
# migration has now. Runs right after Prisma generated the new migration and,
# as a trap, whenever the script ends before that, so a failing later step
# never hides what was lost.
missing=0
lost_sql_reported=0
report_lost_sql() {
  (( lost_sql_reported )) && return 0
  lost_sql_reported=1
  [[ -n "$branch_only" ]] || return 0
  step "Looking for hand-written SQL that no migration has now"
  node scripts/find-missing-migration-sql.js "$MIGRATIONS_DIR" "$backup_dir"/*/migration.sql || missing=$?
  echo "  (copies of the deleted migrations: $backup_dir)"
}
trap report_lost_sql EXIT

if [[ -n "$branch_only" ]]; then
  step "Deleting branch-only migrations (copies in $backup_dir)"
  while IFS= read -r dir; do
    cp -R "$MIGRATIONS_DIR/$dir" "$backup_dir/"
    rm -rf "${MIGRATIONS_DIR:?}/$dir"
    echo "  removed $dir"
  done <<< "$branch_only"
fi

step "Resetting local database to $BASE_REF's migrations"
# Prisma only needs the database at main's migrations to generate the next one.
# A failed reset (Postgres down, Prisma refusing it) is fine only when the
# database already is exactly there; `migrate status` checks that. The seed
# runs once the new migration is applied.
if ! prisma migrate reset --force; then
  echo "  (reset reported an error; checking whether the database itself is fine)"
fi
prisma migrate status \
  || die "database is not at $BASE_REF's migration state; is Postgres running? (pnpm backend docker:up:wait)"

step "Generating migration '$NAME' from $BASE_REF's schema to schema.prisma"
before="$(list_worktree)"
prisma migrate dev --name "$NAME"
new_migration="$(comm -13 <(echo "$before") <(list_worktree))"
if [[ -n "$new_migration" ]]; then
  [[ "$(wc -l <<< "$new_migration")" -eq 1 ]] || die "expected exactly one new migration, got:"$'\n'"$new_migration"
  echo "  created $new_migration"
else
  echo "  Prisma created no migration: schema.prisma already matches $BASE_REF after the deletions."
fi
report_lost_sql

step "Seeding"
pnpm --filter backend seed

step "Checking that the migrated database matches schema.prisma"
prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code \
  || die "schema.prisma and the migrated database differ (see diff above); do not commit this migration"
echo "  database schema == schema.prisma"

final_checks

# ---------- 4. report what Prisma could not write ----------
(( missing == 0 || missing == 3 )) || die "could not compare the migrations (see above)"

if (( missing == 0 )); then
  step "Done"
  cat <<MSG
Deleted:  $(if [[ -n "$branch_only" ]]; then echo "$branch_only" | tr '\n' ' '; else echo "(none)"; fi)
Created:  ${new_migration:-(none)}

Nothing has been committed. Review the SQL, then commit the removed and the
new migration together, e.g.:
  git add $MIGRATIONS_DIR && git commit -m "chore(backend): sloučení migrací $NAME"
MSG
  exit 0
fi

step "NOT done: hand-written SQL is missing"
if [[ -n "$new_migration" ]]; then
  where="$MIGRATIONS_DIR/$new_migration/migration.sql"
else
  where="a new migration: pnpm backend prisma:migrations:generate $NAME"
fi
cat <<MSG
The hand-written statements listed under "Looking for hand-written SQL" were
in the deleted migrations and no migration has them now; Prisma cannot
generate them. For each one still needed, copy it from the old SQL in
$backup_dir into
  $where
adjusted to the tables as they are now. Then run this script again: it renames
nothing and only replays and checks the migrations.
MSG
exit 3
