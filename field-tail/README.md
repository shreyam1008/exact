# A long title on the Linux CPU display

Copy this folder to the Exact root. The build uses Bash and jq. Run with `side=base` on the base revision, then `side=change` on the patch.

```sh
side=base
out=field-tail/$side
mkdir -p "$out"
cargo run --locked -p contract --bin contract -- build host/linux/tests/desktop/editor.contract --target linux -o "$out/editor.plan"
cargo build --locked --release -p panel-monitor --lib --message-format=json > "$out/build.jsonl"
rlib() {
    jq -r --arg lib "$1" 'select(.target.name == $lib) | .filenames[] | select(endswith(".rlib"))' "$out/build.jsonl" | tail -n 1
}
mapfile -t deps < <(jq -r '
    .filenames[]? | select(endswith(".rlib") or endswith(".so"))
    | "-Ldependency=" + (split("/")[:-1] | join("/"))
' "$out/build.jsonl" | sort -u)
rustc --edition 2021 -O -Cpanic=abort "${deps[@]}" \
    --extern "exact_linux=$(rlib exact_linux)" --extern "exact_plan=$(rlib exact_plan)" \
    "field-tail/field.rs" -o "$out/field"
```

Choose an available CPU and alternate versions for six pairs.

```sh
cd field-tail
for pair in {1..3}; do
    for dir in base change change base; do
        echo "$dir"
        taskset -c 4 "$dir/field" "$dir/editor.plan"
    done
done
```

Each row prints initial bytes, median key-to-frame ns, p95 ns, median stage ns and the frame hash. The editor starts at 960 × 660 with the title focused. The driver verifies all 66 keys and hashes all frames outside the timer. Discard six warmup keys and take the lower middle sample of the remaining 60. Compare the medians of six runs. No display server or native text widget is involved.
