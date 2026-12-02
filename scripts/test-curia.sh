#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
(cd "$repo/imperio-frontend" && { [[ -d node_modules ]] || npm ci; } && npm run build)
for project in cadastro-back-end imperio-back-end Compartilhamento-back-end notificacao-back-end; do
  (cd "$repo/$project" && "${MAVEN_BIN:-./mvnw}" "$@" package)
done
