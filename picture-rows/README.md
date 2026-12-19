# Picture rows on the Linux CPU display

Copy this folder to the Exact root, outside any localized app. The build uses Bash and jq. Run the build block with `side=base` on the base revision and repeat with `side=change` on the patched revision.

```sh
side=base
out=picture-rows/$side
mkdir -p "$out"
cargo run --locked -p contract --bin contract -- build picture-rows/picture.contract --target linux -o "$out/picture.plan"
cargo build --locked --release -p panel-monitor --lib --message-format=json > "$out/build.jsonl"
rlib() {
    jq -r --arg lib "$1" 'select(.target.name == $lib) | .filenames[] | select(endswith(".rlib"))' "$out/build.jsonl" | tail -n 1
}
mapfile -t deps < <(jq -r '
    .filenames[]? | select(endswith(".rlib") or endswith(".so"))
    | "-Ldependency=" + (split("/")[:-1] | join("/"))
' "$out/build.jsonl" | sort -u)
for name in picture draw pixels; do
    rustc --edition 2021 -O -Cpanic=abort "${deps[@]}" \
        --extern "exact_linux=$(rlib exact_linux)" --extern "exact_plan=$(rlib exact_plan)" \
        "picture-rows/$name.rs" -o "$out/$name"
done
"$out/pixels" > "$out/pixels.bin"
```

Choose an available CPU and alternate the two versions for six pairs. Compare the medians of the six process medians. Each process reports the lower middle sample.

```sh
cd picture-rows
cmp base/pixels.bin change/pixels.bin
for pair in {1..3}; do
    for dir in base change change base; do
        echo "$dir"
        taskset -c 4 "$dir/picture" "$dir/picture.plan"
        taskset -c 4 "$dir/draw" 128x72 640x360 1920x1080
    done
done
```

- `picture` times one key through the CPU frame in a 960 × 660 window. A 768 × 384 map is clipped at radius 72. A second 384 × 192 image changes on every key. The run checks all 66 edits and hashes the frames. The first six edits warm the app. Image generation, hashing and checks are outside the timer. There is no display server or image decoder.
- `draw` prints dimensions, case, median ns, p95 ns and the last frame hash. The first five draws warm each case. `round` uses a radius of one fifth the smaller dimension. `scale` draws a smaller image at alpha 127 under the same rounded clip. `fill` and `border` are translucent controls.
- `pixels` emits 8,192 complete frames with varying source dimensions, offsets, clip shapes, opacity and scaling. Each pixel is the little-endian frame word. No timing is taken.
