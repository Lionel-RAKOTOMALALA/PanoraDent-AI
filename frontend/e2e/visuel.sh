#!/usr/bin/env bash
# Captures de comparaison visuelle (refonte de l'interface) sur une stack de test NEUVE.
#
#   frontend/e2e/visuel.sh <dossier du dépôt à servir> reference   # prend les références
#   frontend/e2e/visuel.sh <dossier du dépôt à servir> comparer    # compare aux références
#
# Le dossier servi est un autre worktree (ex. `main` pour la référence, la branche pour
# la comparaison) ; le parcours lancé est toujours celui de CE dossier. La stack de test
# (projet panoradent-e2e, port 3100) est recréée à neuf, puis supprimée.
set -euo pipefail
SERVI="$1"; MODE="$2"
ICI="$(cd "$(dirname "$0")/.." && pwd)"
COMPOSE=(docker compose -p panoradent-e2e -f docker-compose.yml -f docker-compose.e2e.yml)
export E2E_PORT=3100

cd "$SERVI"
"${COMPOSE[@]}" down -v >/dev/null 2>&1 || true
"${COMPOSE[@]}" up --build -d >/dev/null 2>&1
for _ in $(seq 1 60); do curl -sf http://localhost:3100/api/v1/health >/dev/null && break; sleep 5; done

cd "$ICI"
ARGS=()
[ "$MODE" = "reference" ] && ARGS+=(--update-snapshots)
set +e
VISUEL=1 E2E_BASE_URL=http://localhost:3100 npx playwright test e2e/visuel.spec.ts "${ARGS[@]}"
CODE=$?
set -e

cd "$SERVI"
"${COMPOSE[@]}" down -v >/dev/null 2>&1 || true
exit $CODE
