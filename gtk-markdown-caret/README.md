# Moving a caret in a Linux Markdown editor

Each test mounts a focused GTK text view in a 720 × 540 window. It uses the SDK's `Editor`, `replace_text` and Markdown parser. The caret moves back and forth by one character in the middle of the source. `select` alternates a one-character selection and a caret. `cross` moves to the same position in the next paragraph and back. `type` inserts `x` and undoes it outside the timed interval.

| Source | Repeats | Base ms | Patch ms | `apply-tag` calls per move |
| --- | ---: | ---: | ---: | ---: |
| `**gate**` and a space | 128 | 8.185 | 2.288 | 384 → 0 |
| Same | 256 | 30.019 | 6.198 | 768 → 0 |
| Same | 512 | 117.516 | 22.214 | 1,536 → 0 |
| Same (9 KiB) | 1,024 | 528.893 | 70.127 | 3,072 → 0 |
| Same, select | 512 | 122.496 | 22.621 | 1,536 → 0 |
| `**🌿café**` and a space | 512 | 128.176 | 30.213 | 1,536 → 0 |
| `**gate**` and LF | 1,024 | 10.890 | 0.081 | 3,072 → 0 |
| `**gate**` and two LFs | 1,024 | 12.360 | 0.076 | 3,072 → 0 |
| `the gate` and a space | 1,024 | 3.243 | 3.125 | 0 → 0 |
| Two LFs, cross | 512 | 6.150 | 5.923 | 1,536 → 1,536 |
| One long line, type | 128 | 9.175 | 10.026 | 384 → 384 |

Ubuntu 26.04.1, Intel Core Ultra 7 270K Plus, CPU 6, GTK 4.22.4, Cairo on Xvfb, Rust 1.100.1. One-minute load averages at launch ranged from 2.8 to 5.0 on 24 CPUs. The driver and Markdown crate use `rustc -O` with the SDK's debug-profile gtk4 bindings. Time runs from the buffer operation through the queued idle callback, including any intervening main-loop work. There is no explicit wait for a painted frame. A very long line is still expensive even when the editor leaves all tags alone.

[Raw times and tag signals](caret.csv): four pairs of fresh processes, reversing order each pair, two warmups then nine samples per case. The table gives the median of the four process medians on each side. The 9 KiB case ranged from 528 to 530 ms on the base and 69 to 71 ms on the patch.

Typing was slower in this run. In [12 more pairs](controls.csv) with the controls alone, typing at 64, 128 and 256 repeats took 3.192 → 3.246, 8.162 → 8.316 and 38.861 → 38.648 ms. Crossing a paragraph took 6.545 → 6.081 ms and the unformatted line took 3.192 → 3.282 ms. The optimization targets selection changes within one paragraph.

## Replay

Use a clean SDK at [the base](https://github.com/expo/exact/commit/5b62360129bd6af1aa5ca46c3ea5bec0901a1649), with Linux GTK development packages, Rust, Python 3, Xvfb and `taskset`. Fetch [the patch](https://github.com/shreyam1008/exact/commit/1378840f980cb8794f44d1eae0261a3da04c18ed) into that repository. Set `probe` to the directory containing these files, `out` to a fresh build directory and `core` to an available CPU number. Run from the SDK root:

```sh
python3 "$probe/build.py" "$out" before 5b62360129bd6af1aa5ca46c3ea5bec0901a1649
python3 "$probe/build.py" "$out" after 1378840f980cb8794f44d1eae0261a3da04c18ed
export GDK_BACKEND=x11 GSK_RENDERER=cairo GTK_A11Y=test
xvfb-run -a "$out/before/bench" parity
xvfb-run -a "$out/after/bench" parity
python3 "$probe/run.py" "$out" "$core" > "$out/caret.csv"
python3 "$probe/run.py" "$out" "$core" controls > "$out/controls.csv"
```

Both builds checked 15,664 selections at GTK cursor positions against a fresh `style` call. The probe checks the source and the hidden, marker, bold and italic tags at every character, then exercises focus, text replacement, undo, plain text and read-only preview. The eight fixtures include CRLF, emoji, a combining mark, code, tasks, a table and footnotes.
