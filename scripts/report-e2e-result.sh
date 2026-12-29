#!/usr/bin/env bash
# Tells the team how the E2E run over `main` went (.github/workflows/e2e.yml).
# The first failure opens an issue, the next ones comment on it, and the first
# green run closes it.
set -euo pipefail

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

body="E2E testy nad \`main\` neprošly (výsledek: \`$RESULT\`).

- [Běh a jeho log]($RUN_URL)
- $report
- Playwright Trace: artefakt \`e2e-traces\` u běhu, otevře se přes \`pnpm e2e exec playwright show-trace <trace.zip>\`
- Commit: $COMMIT"

if [[ -n "$open_issue" ]]; then
  gh issue comment "$open_issue" --body "$body"
else
  gh label create "$LABEL" --color b60205 --description "Denní běh E2E testů nad main selhal" --force
  gh issue create --title "E2E testy nad main selhávají" --label "$LABEL" --body "$body"
fi
