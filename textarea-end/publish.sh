#!/bin/sh
# From an SDK checkout with its build tools installed.
set -eu
export EXACT_ROOT="$PWD"
proof=$(cd "$(dirname "$0")" && pwd)
out=$1
case "$out" in /*) ;; *) echo "Give an absolute output path" >&2; exit 2 ;; esac
side=$2
mkdir -p "$out"/src/notes "$out/$side"
cp apps/notes/document/app.contract "$out/src/notes/"
cat > "$out/src/notes/app.json" <<'JSON'
{
  "name": "Notes",
  "app": { "id": "dev.example.notes", "name": "Notes" },
  "lang": "en",
  "web_live_markdown": true
}
JSON
for name in field input locked plain; do
  mkdir -p "$out/src/$name"
  cp "$proof/app.json" "$out/src/$name/"
  case $name in
    field) cp "$proof/app.contract" "$out/src/$name/" ;;
    input) sed 's/textarea value/input value/' "$proof/app.contract" > "$out/src/$name/app.contract" ;;
    locked) sed 's/input=edit/readonly=true/' "$proof/app.contract" > "$out/src/$name/app.contract" ;;
    plain) sed 's/line-height=1.55/line-height="1.55em"/' "$proof/app.contract" > "$out/src/$name/app.contract" ;;
  esac
done
cargo build --locked -p exact-cli --bin exact
for app in notes field plain input locked hello; do
  src="$out/src/$app"
  if [ "$app" = hello ]; then src="$EXACT_ROOT/apps/hello"; fi
  (
    cd "$src"
    "$EXACT_ROOT/target/debug/exact" --static-web build . --out "$out/$side/$app" --json > "$out/$side/$app.json"
  )
done
