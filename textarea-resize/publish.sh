#!/bin/sh
# Run in the SDK checkout. Keep the same output root for both revisions.
set -eu
export EXACT_ROOT="$PWD"
out=$1
case "$out" in /*) ;; *) echo "Use an absolute output directory" >&2; exit 2 ;; esac
case "$2" in base|fix) ;; *) echo "Choose base or fix" >&2; exit 2 ;; esac
mkdir -p "$out/src/notes" "$out/src/field" "$out/$2"
cp apps/notes/document/app.contract "$out/src/notes/"
cat > "$out/src/notes/app.json" <<'JSON'
{
  "name": "Field log",
  "app": { "id": "dev.example.fieldlog", "name": "Field log" },
  "lang": "en",
  "web_live_markdown": true
}
JSON
cp "$out/src/notes/app.json" "$out/src/field/"
cat > "$out/src/field/app.contract" <<'CONTRACT'
component Sample:
  state draft = ""
  action edit(value: string):
    draft = value
  view:
    column height="100%":
      textarea value=draft input=edit aria-label="Note" flex=1
CONTRACT
cargo build --locked -p exact-cli --bin exact
for app in notes field; do
  (
    cd "$out/src/$app"
    "$EXACT_ROOT/target/debug/exact" --static-web build "$PWD" --out "$out/$2/$app" --json > "$out/$2/$app.json"
  )
done
