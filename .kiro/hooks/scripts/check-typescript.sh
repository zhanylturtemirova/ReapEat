#!/bin/sh
# Runs after a spec task (hook: typescript-checks-after-task.json).
# Runs `npx tsc --noEmit` and `npm run lint` in ReapEat/ when a TypeScript/TSX
# file (or tsconfig/eslint config) is newer than the stamp written by the
# last passing run. Exit 0 = skipped or passed, 1 = a check failed.
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
STAMP="$ROOT/.kiro/hooks/.last-typescript-check"
cat > /dev/null   # the hook event arrives as JSON on STDIN; not needed

cd "$ROOT/ReapEat" || { echo "ReapEat/ folder not found" >&2; exit 1; }

CHANGED=""
# Fixed file names (no spaces)
for f in App.tsx tsconfig.json .eslintrc.js package.json; do
  [ -f "$f" ] || continue
  if [ ! -f "$STAMP" ] || [ "$f" -nt "$STAMP" ]; then CHANGED="$f"; break; fi
done
# Source and test files (file names may contain spaces)
if [ -z "$CHANGED" ]; then
  if [ -f "$STAMP" ]; then
    CHANGED="$(find src __tests__ -type f \( -name '*.ts' -o -name '*.tsx' \) -newer "$STAMP" 2>/dev/null | head -n 1)"
  else
    CHANGED="$(find src __tests__ -type f \( -name '*.ts' -o -name '*.tsx' \) 2>/dev/null | head -n 1)"
  fi
fi

if [ -z "$CHANGED" ]; then
  echo "TypeScript checks skipped: no TypeScript changes since the last passing run."
  exit 0
fi

OUT="$(mktemp)"
FAILED=""
echo "Running TypeScript checks (first changed file: $CHANGED)"
npx tsc --noEmit > "$OUT" 2>&1 || FAILED="tsc"
if [ -z "$FAILED" ]; then
  npm run lint >> "$OUT" 2>&1 || FAILED="eslint"
fi

if [ -n "$FAILED" ]; then
  echo "TypeScript checks FAILED ($FAILED). Fix before continuing:"
  tail -n 60 "$OUT"
  echo "TypeScript checks failed: $FAILED" >&2
  rm -f "$OUT"
  exit 1
fi

touch "$STAMP"
rm -f "$OUT"
echo "TypeScript checks passed: tsc --noEmit and npm run lint, exit 0."
exit 0
