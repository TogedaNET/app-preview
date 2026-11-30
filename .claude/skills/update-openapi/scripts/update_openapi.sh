#!/usr/bin/env bash
# Replaces openapi/openapi.yaml with the live spec from prod or dev and
# prints a structural summary of what changed (line diffs are mostly reordering).
# Usage: update_openapi.sh prod|dev
set -euo pipefail

case "${1:-}" in
  prod) URL="https://api.togeda.net/v3/api-docs.yaml" ;;
  dev)  URL="http://test-env-11.eba-mjv4k9hc.eu-central-1.elasticbeanstalk.com/v3/api-docs.yaml" ;;
  *)    echo "Usage: $0 prod|dev" >&2; exit 2 ;;
esac

ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
TARGET="$ROOT/openapi/openapi.yaml"
if [ ! -f "$TARGET" ]; then
  echo "No openapi/openapi.yaml: do the OpenAPI client ticket first." >&2
  exit 1
fi
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Environment: $1"
echo "Source:      $URL"
echo "Target:      $TARGET"

code=$(curl -sS -L --max-time 60 -o "$TMP/new.yaml" -w '%{http_code}' "$URL")
if [ "$code" != "200" ]; then
  echo "ERROR: download failed with HTTP $code; openapi.yaml left untouched." >&2
  exit 1
fi
if ! head -1 "$TMP/new.yaml" | grep -q '^openapi:'; then
  echo "ERROR: response is not an OpenAPI YAML document; openapi.yaml left untouched. First lines:" >&2
  head -5 "$TMP/new.yaml" >&2
  exit 1
fi
if ! ruby --disable-gems -ryaml -e 'YAML.load_file(ARGV[0])' "$TMP/new.yaml"; then
  echo "ERROR: downloaded YAML does not parse; openapi.yaml left untouched." >&2
  exit 1
fi

if cmp -s "$TMP/new.yaml" "$TARGET"; then
  echo "No changes: openapi.yaml already matches $1."
  exit 0
fi

cp "$TARGET" "$TMP/old.yaml"
cp "$TMP/new.yaml" "$TARGET"
echo "Updated openapi.yaml ($(wc -l < "$TMP/old.yaml" | tr -d ' ') -> $(wc -l < "$TARGET" | tr -d ' ') lines)."
echo

ruby --disable-gems "$(dirname "$0")/spec_diff.rb" "$TMP/old.yaml" "$TARGET"
