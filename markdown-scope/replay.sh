#!/usr/bin/env bash
# Run from the root of an Exact checkout. Both versions use the same output directory.
set -eu
lab=$(cd "$(dirname "$0")" && pwd)
export EXACT_ROOT="$PWD"
out=${OUT:-"$lab/out"}
mkdir -p "$out"
out=$(cd "$out" && pwd)
case "$1" in
  base|change)
    dir="$out/$1"
    if [[ "${2:-}" == web && -e "$dir/mini" ]]; then
      echo "Already built $dir/mini. Use a fresh OUT for a new pair of web builds." >&2
      exit 1
    fi
    mkdir -p "$dir"
    cargo build --locked --release -p exact-markdown
    cp "$lab/bench.rs" layout/api/tests/support/allocations.rs "$dir/"
    flags=(--edition=2024 -O -Cpanic=abort --extern exact_markdown=target/release/libexact_markdown.rlib)
    rustc "${flags[@]}" "$dir/bench.rs" -o "$dir/bench"
    rustc "${flags[@]}" --cfg counts "$dir/bench.rs" -o "$dir/counts"
    # Give the two dependency-free builds distinct IDs for the parity executable.
    rustc --edition=2021 -O -Cpanic=abort --crate-type=rlib --crate-name=exact_markdown \
      -Cmetadata="$1" markdown/src/lib.rs -o "$dir/libexact_markdown.rlib"
    cp llp/1190-incremental-demand-driven-core-and-aot-ir.rfc.md "$out/paper"
    cp rules/DEFERRED.md "$out/rules"
    if [[ "${2:-}" != web ]]; then exit 0; fi
    cargo build --locked --bin exact --bin contract
    for page in mini no-select plain notes; do
      src="$dir/src/$page"
      mkdir -p "$src"
      cp "$lab/app.json" "$src/"
      case "$page" in
        mini) cp "$lab/app.contract" "$src/" ;;
        no-select) sed 's/ select=inspect//' "$lab/app.contract" > "$src/app.contract" ;;
        plain) sed 's/ markup="markdown" select=inspect//' "$lab/app.contract" > "$src/app.contract" ;;
        notes) cp apps/notes/document/app.contract "$src/" ;;
      esac
      if ! (cd "$src" && "$EXACT_ROOT/target/debug/exact" --static-web build . --out "$dir/$page" --json) > "$dir/$page.json"; then
        cat "$dir/$page.json" >&2
        exit 1
      fi
    done
    ;;
  compare)
    cd "$out"
    shift
    for side in base change; do
      "$side/counts" "$@" paper rules > "$side/allocations.csv"
    done
    for pair in {0..5}; do
      sides=(base change)
      if (( pair % 2 )); then sides=(change base); fi
      for side in "${sides[@]}"; do
        uptime
        "$side/bench" "$@" paper rules > "$side/$pair.csv"
      done
    done
    python3 "$lab/report.py"
    ;;
  parity)
    cd "$out"
    rustc --edition=2024 -O -Cpanic=abort --extern base=base/libexact_markdown.rlib \
      --extern change=change/libexact_markdown.rlib "$lab/parity.rs" -o parity
    for seed in 73 101 96201 817231 1458 907 432345 1785021; do ./parity "$seed"; done
    ;;
  browser)
    cd "$out"
    engine=${2:-chromium}
    log="$engine${PROBE:+-probe}.jsonl"
    node "$lab/play.mjs" "$engine" 6 mini:list mini:unicode mini:fenced mini:continuous \
      mini:tiny no-select:list plain:list notes:list:enter notes:list:bold > "$log"
    python3 "$lab/report.py" "$log"
    ;;
  *) echo 'Choose base, change, compare, parity or browser.' >&2; exit 1 ;;
esac
