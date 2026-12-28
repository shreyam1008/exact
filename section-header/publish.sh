#!/bin/sh
# From the SDK root: sh "$proof/publish.sh" "$out" stock|patch
set -eu
proof=$(cd "$(dirname "$0")" && pwd)
out=$1
version=$2
export EXACT_ROOT="$PWD"
tools=${TOOLS:-$PWD/target/debug}
if [ -z "${TOOLS:-}" ]; then
  cargo build --locked -p exact-cli --bin exact -p contract --bin contract
fi
for name in bare fixed duplicate optional; do
  app="$out/$version-$name"
  mkdir -p "$app"
  cp "$proof/app.json" "$app"
  case $name in
    bare) sed '/^        header:/,/text "Deck details"/d' "$proof/app.contract" ;;
    fixed) sed '/^          if name/d; s/^            text/          text/' "$proof/app.contract" ;;
    duplicate) cat "$proof/duplicate.contract" ;;
    optional) cat "$proof/app.contract" ;;
  esac > "$app/app.contract"
  (
    cd "$app"
    for target in ios macos android linux windows web; do
      if [ "$version-$name" = stock-optional ]; then
        if "$tools/exact" check "$target" --strict > "$target.log" 2>&1; then exit 1; fi
        grep -F '[lower-grouped-list] give this `header`' "$target.log"
      else
        "$tools/exact" check "$target" --strict > "$target.log" 2>&1
      fi
    done
    if [ "$version-$name" != stock-optional ]; then
      "$tools/contract" build app.contract --target android -o app.plan
      "$tools/exact" --static-web build . --out site --json > build.json
    fi
  )
  if [ "$version" = patch ] && [ "$name" != optional ]; then
    cmp "$out/stock-$name/site/index.html" "$app/site/index.html"
    cmp "$out/stock-$name/app.plan" "$app/app.plan"
  fi
done
