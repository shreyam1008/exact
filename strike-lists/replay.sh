#!/usr/bin/env bash
# Run at the root of Exact, keeping this directory outside it.
set -eu
lab=$(cd "$(dirname "$0")" && pwd)
export EXACT_ROOT="$PWD"
mkdir -p "${OUT:?Set OUT to the directory shared by both runs}"
out=$(cd "$OUT" && pwd)
case "$1" in
  base|ready)
    side=$1
    mkdir -p "$out/$side/input"
    rustc --edition=2021 -O -Cpanic=abort --crate-name=exact_markdown --crate-type=rlib \
      -Cmetadata="${side/ready/change}" markdown/src/lib.rs -o "$out/lib$side.rlib"
    cp layout/api/tests/support/allocations.rs "$out/"
    cp apps/notes/document/app.contract "$lab/app.json" "$out/$side/input/"
    cargo build --locked -p exact-cli --bin exact -p contract --bin contract
    cd "$out/$side/input"
    "$EXACT_ROOT/target/debug/exact" --static-web build . --out "$out/$side/notes" --json
    ;;
  tools)
    cp "$lab/bench.rs" "$lab/parity.rs" "$out/"
    cd "$out"
    flags=(--edition=2021 -O -Cpanic=abort --extern base=libbase.rlib --extern change=libready.rlib)
    rustc "${flags[@]}" bench.rs -o bench
    rustc "${flags[@]}" --cfg counts bench.rs -o counts
    rustc "${flags[@]}" parity.rs -o parity
    ;;
  compare)
    cd "$out"
    ./counts > allocations.csv
    for run in {1..6}; do
      uptime
      ./bench > "$run.csv"
    done
    ;;
  check)
    cd "$out"
    for seed in 73 91 1203 601 301 178512 1330 78345; do ./parity "$seed"; done
    ;;
  browser)
    cd "$out"
    node "$lab/notes.mjs" "$2" 4 marked:4096 tilde:4096 marked:1024 plain:4096 \
      unicode:1024 marked:8 italic:1024 > "$2.jsonl"
    ;;
  *) exit 2 ;;
esac
