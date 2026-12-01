#!/usr/bin/env bash
# Publish new benchmark results to the website.
# Usage: npm run publish-results -- [--no-push] [--dry-run]
#   BENCH_REPO=/path/to/mini-vending-bench   (default: ../mini-vending-bench)
set -euo pipefail

LIVE_URL="https://vending.kour.me/"
PUSH=1
DRY=0
for arg in "$@"; do
  case "$arg" in
    --no-push) PUSH=0 ;;
    --dry-run) DRY=1 ;;
    -h|--help) sed -n '2,4p' "$0"; exit 0 ;;
    *) echo "Unknown option: $arg (use --no-push or --dry-run)" >&2; exit 1 ;;
  esac
done

SITE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BENCH="${BENCH_REPO:-$SITE/../mini-vending-bench}"

if [ ! -f "$BENCH/scripts/export_results.js" ]; then
  echo "Error: benchmark repo not found at: $BENCH" >&2
  echo "Expected $BENCH/scripts/export_results.js. Set BENCH_REPO to its folder." >&2
  exit 1
fi
BENCH="$(cd "$BENCH" && pwd)"

cd "$SITE"

# Safety: refuse to run if anything outside public/data is modified.
OTHER="$(git status --porcelain | grep -v -E '^.. "?public/data(/|"|$)' || true)"
if [ -n "$OTHER" ]; then
  echo "Error: the website repo has uncommitted changes outside public/data:" >&2
  echo "$OTHER" >&2
  echo "Commit or stash them first." >&2
  exit 1
fi

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [ "$PUSH" = 1 ] && [ "$DRY" = 0 ] && [ "$BRANCH" != "main" ]; then
  echo "Error: you are on '$BRANCH', not main. Switch to main or use --no-push." >&2
  exit 1
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
OUT="$TMP/data"

echo "==> Exporting results from $BENCH"
node "$BENCH/scripts/export_results.js" "$OUT"

if [ ! -f "$OUT/runs.json" ] || [ ! -f "$OUT/leaderboard.json" ]; then
  echo "Error: export did not produce runs.json and leaderboard.json." >&2
  exit 1
fi
N_RUNS="$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).length)' "$OUT/runs.json")"
echo "    $N_RUNS runs exported"

echo "==> Replacing public/data"
rm -rf "$SITE/public/data"
mkdir -p "$SITE/public"
cp -R "$OUT" "$SITE/public/data"

# Community submissions are NOT part of the export. The export above replaced public/data wholesale,
# which also removed public/data/runs/community. Those files are rebuilt from submissions/ by
# scripts/ingest_submissions.js, which runs as part of "npm run build" (and in the deploy workflow).
# Here we build with plain vite so the committed data stays maintainer-only.
echo "==> Building the site"
npx vite build

CHANGES="$(git status --porcelain -- public/data)"
if [ -z "$CHANGES" ]; then
  echo "No changes in public/data. Nothing to publish."
  exit 0
fi

if [ "$DRY" = 1 ]; then
  echo "==> Dry run: these changes would be committed:"
  git status --short -- public/data | head -50
  echo "    ($(echo "$CHANGES" | wc -l | tr -d ' ') changed paths, $N_RUNS runs)"
  echo "Dry run: public/data was replaced locally but nothing was committed."
  echo "To undo: git checkout -- public/data && git clean -fd public/data"
  exit 0
fi

MSG="Update results ($(date +%Y-%m-%d), $N_RUNS runs)"
git add -A public/data
git commit -m "$MSG"

if [ "$PUSH" = 1 ]; then
  git push origin main
  echo "==> Pushed. The site will redeploy in a minute or two."
else
  echo "==> Committed locally (--no-push). Push with: git push origin main"
fi
echo "Live site: $LIVE_URL"
