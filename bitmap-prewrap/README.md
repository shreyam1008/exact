# Scrolling a soft-wrapped paragraph on the Linux bitmap host

The [sample](app.contract) starts in Edit. The [driver](reader.rs) enters a note, switches to Read and moves 37 px back and forth near the first, middle and last pages. It returns to Edit and checks the entire note. `flow` repeats a 32-byte phrase ending in a space. `lf` changes only that space to a line feed.

| 1 MiB, wheel through CPU frame, µs | Base | Patch |
| --- | ---: | ---: |
| Sample, first page | 477.855 | 72.355 |
| Sample, middle | 1,287.768 | 1,023.043 |
| Sample, last page | 2,082.404 | 1,970.968 |
| Sample, first page with line feeds | 52.252 | 52.714 |
| Note editor, first page | 465.052 | 75.988 |
| Note editor, middle | 1,309.502 | 1,052.229 |
| Note editor, last page | 2,092.609 | 1,982.044 |
| Note editor, first page with line feeds | 56.452 | 56.139 |

[All medians](medians.csv) · [Raw observations](samples.csv.gz) · [Scalar visits](visits.txt)

`survey` is the sample, shown above without `bitmap-wrap`. It also ran with the feature. `editor` is a separate application with two notes, Markdown, checkpoints and `overflow-wrap="break-word"`; it needs `bitmap-wrap`. Its plan is outside this reproduction. Both ran at 393 × 754. The feature enables emergency grapheme breaks. `word` is one uninterrupted word, so only the editor wraps it. `unicode` repeats a mixed-script line ending in CRLF.

Base `5095e622e0` and the `bitmap-prewrap` change. Ubuntu 26.04.1 x86-64, Intel Core Ultra 7 270K Plus, CPU 5, Rust 1.100.1, release SDK, `rustc -O -Clto=thin -Cpanic=abort` driver. One-minute system load 4.84 → 4.70 on 24 logical CPUs. Each figure is the median of six process medians. The two builds alternate order between pairs. Each process warms up with six turns at each position, then times 30. Frame hashes, scroll positions and extents agreed in all 8,640 paired observations. The timer excludes hashing and display. `open_ns` is the single Edit → Read turn per process, repeated in its rows, including layout. At 16 KiB, opening the editor preview took 614 → 623 µs. The first wheel turn is a different measurement. GTK uses a different presenter.

## Replay

From a clean SDK checkout with `contract` on `PATH`, set `probe` to the absolute path of this folder and `out` to an empty output directory. Use the same toolchain for Cargo and `rustc`. Build one revision at a time:

```sh
# At 5095e622e0
python3 "$probe/build.py" "$out/base"
# With the PR applied
python3 "$probe/build.py" "$out/patch"
taskset -c 5 python3 "$probe/compare.py" "$out/base" "$out/patch" "$out/results"
python3 "$probe/lines.py" "$out/lines" 5095e622e0
```

For a single run use `"$out/base/plain" "$out/base/survey.plan" flow 1048576`. For comparison on another plan with the same controls, pass it as a fourth argument to `compare.py`.

`lines.py` compiles both line breakers from the specified sources. The independent comparison checks exact text, width and early exit on 384,000 inputs per feature configuration. Separately, the counter mirrors the preserved-text split predicate and counts each scalar visited there and in the pen loop. For the first 20 rows at width 384, the base visits 1,049,858 scalars in a 1 MiB paragraph. The patch visits 1,282 at all three input sizes. The measured reader binaries contain no counters.
