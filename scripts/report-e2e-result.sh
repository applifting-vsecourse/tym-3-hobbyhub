#!/usr/bin/env bash
# Tells the team how the E2E run over `main` went (.github/workflows/e2e.yml).
# The first failure opens an issue, the next ones comment on it, and the first
# green run closes it. A run somebody cancelled says nothing about `main`, so it
# changes nothing.
set -euo pipefail

if [[ "$RESULT" != "success" && "$RESULT" != "failure" ]]; then
  echo "Result '$RESULT': nothing to tell."
  exit 0
fi

LABEL="E2E selhání"

open_issue=$(gh issue list --label "$LABEL" --state open --limit 1 --json number --jq '.[0].number // empty')

if [[ "$RESULT" == "success" ]]; then
  if [[ -n "$open_issue" ]]; then
    gh issue close "$open_issue" --comment "E2E testy nad \`main\` zase procházejí: [běh]($RUN_URL), commit $COMMIT."
  fi
  exit 0
fi

if [[ -n "${REPORT_URL:-}" ]]; then
  report="[HTML report]($REPORT_URL) ke stažení"
else
  report="HTML report nevznikl, běh spadl dřív"
fi

if [[ -n "${TRACES_URL:-}" ]]; then
  traces="[Playwright Trace a snímky]($TRACES_URL) ke stažení, trace otevře \`pnpm e2e exec playwright show-trace <trace.zip>\`"
else
  traces="Playwright Trace nevznikl"
fi

body="E2E testy nad \`main\` neprošly.

- [Běh a jeho log]($RUN_URL)
- $report
- $traces
- Commit: $COMMIT"

if [[ -n "$open_issue" ]]; then
  gh issue comment "$open_issue" --body "$body"
else
  gh label create "$LABEL" --color b60205 --description "Denní běh E2E testů nad main selhal" --force
  gh issue create --title "E2E testy nad main selhávají" --label "$LABEL" --body "$body"
fi
