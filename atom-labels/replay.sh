#!/usr/bin/env bash
# Run from the root of the Exact checkout. Keep this directory outside it.
set -eu
lab=$(cd "$(dirname "$0")" && pwd)
export EXACT_ROOT="$PWD"
mkdir -p "${OUT:?Choose an output directory for both revisions}"
out=$(cd "$OUT" && pwd)
case "$1" in
  base|ready)
    side="$1"
    mkdir -p "$out/$side"
    rustc --edition=2021 -O -Cpanic=abort --crate-name=exact_markdown --crate-type=rlib \
      -Cmetadata="${side/ready/change}" markdown/src/lib.rs -o "$out/lib$side.rlib"
    cargo build --locked -p exact-cli --bin exact -p contract --bin contract
    cp layout/api/tests/support/allocations.rs "$out/"
    src="$out/$side/input"
    mkdir -p "$src"
    cp "$lab/app.json" "$lab/app.contract" "$src/"
    (cd "$src" && "$EXACT_ROOT/target/debug/exact" --static-web build . --out "$out/$side/citations" --json)
    ;;
  compare)
    cp "$lab/bench.rs" "$lab/parity.rs" "$out/"
    cd "$out"
    flags=(--edition=2021 -O -Cpanic=abort --extern base=libbase.rlib --extern change=libready.rlib)
    rustc "${flags[@]}" bench.rs -o bench
    rustc "${flags[@]}" --cfg counts bench.rs -o counts
    rustc "${flags[@]}" parity.rs -o parity
    for seed in 73 101 96201 817231 1458 907 432345 1785021; do ./parity "$seed"; done
    ./counts > allocations.csv
    for run in {1..6}; do
      uptime
      ./bench > "$run.csv"
    done
    ;;
  browser)
    cd "$out"
    SIDES=base,ready node "$lab/play.mjs" "$2" 6 marked:4096 marked:1024 plain:4096 \
      marked:8 other:1024 split:1024 > "$2.jsonl"
    ;;
  *) exit 2 ;;
esac
