#!/usr/bin/env bash
# Escreve a seção de uma versão do CHANGELOG.md, para usar como descrição da release.
# Uso: scripts/notas-release.sh v1.5.0
set -euo pipefail
v="${1#v}"
notas="$(tr -d '\r' < "$(dirname "$0")/../CHANGELOG.md" | awk -v v="[$v]" '
  /^## /          { dentro = ($2 == v); next }
  /^\[[^]]+\]: /  { if ($1 == v ":") link = $2; next }
  dentro          { print }
  END             { if (link ~ /\/compare\//) print "\n**Diferença completa:** " link }')"
if ! grep -q '[^[:space:]]' <<< "${notas%%\*\*Diferença completa*}"; then
  echo "CHANGELOG.md não tem a seção [$v]" >&2
  exit 1
fi
sed '/./,$!d' <<< "$notas"
