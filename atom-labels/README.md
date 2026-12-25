# Typing after Markdown citations

[Exact at 247ab56dc8](https://github.com/expo/exact/commit/247ab56dc89f879458acdd57eccba0cfb57f1c85) and [the change at c86d3d5579](https://github.com/shreyam1008/exact/commit/c86d3d55799ff4f92ba1503416c8a42daee52bec) use the same [Contract field](app.contract). It displays `[**1**](cite:a)` as a pill labeled `1`. No face overrides the label. Type one character after the last pill and undo it.

The old code looked through every hidden marker in a block to find the ones inside each link. With formatting it also collected and sorted those markers for each label. The change sorts the block's existing markers once when atoms are enabled. Each label finds its start by binary search and stops at its own end.

## Browser replay

Median of six page means in milliseconds. Each page gets two warmups and six measured **x** keys with an undo after every key. In each pair the pages run back to back; the first revision alternates. The field contains a sequence of links and spaces followed by `End`, with the caret at the end. The 4,096 formatted links occupy 65,536 bytes before `End`.

| Input, synchronous `beforeinput` | Chrome 159 | Firefox 159 | WebKit 27.2 |
| --- | ---: | ---: | ---: |
| 4,096 formatted citations | 87.58 → 36.91 | 75.25 → 25.75 | 198.92 → 154.17 |
| 1,024 formatted citations | 17.48 → 14.04 | 13.75 → 10.75 | 22.75 → 20.17 |
| 4,096 plain citations | 43.38 → 34.06 | 36.17 → 24.33 | 164.33 → 154.83 |
| 8 formatted citations | 0.93 → 0.95 | 0.92 → 0.83 | 1.00 → 1.17 |
| 1,024 links of a different scheme | 2.61 → 2.78 | 1.83 → 1.83 | 1.83 → 2.00 |
| 1,024 plain citations in separate paragraphs | 12.97 → 13.01 | 10.58 → 10.75 | 20.08 → 20.00 |

The driver times from the capture listener on `window` to its bubble listener. It wraps the Wasm `tokens` export to time just that call within the same event. Neither interval includes waiting for a painted frame. The 4,096-pill case still takes considerable time outside Wasm, especially in WebKit. For the small controls, differences were fractions of a millisecond and individual samples sometimes fell below timer resolution.

| 4,096 formatted citations | Wasm `tokens`, ms | Range of page means for `beforeinput`, ms |
| --- | ---: | ---: |
| [Chrome 159.0.8154.112](chromium.jsonl) | 55.88 → 3.55 | 86.58–92.55 → 33.40–38.10 |
| [Firefox 159.0](firefox.jsonl) | 55.25 → 3.42 | 74.17–75.83 → 23.33–29.00 |
| [WebKit 27.2](webkit.jsonl) | 48.25 → 3.50 | 197.83–205.50 → 153.50–156.50 |

[play.mjs](play.mjs) verifies the source, selection, focus, pill count, labels and noneditable spans after typing and after undo. Each trusted insertion must produce one input event and one `tokens` call. The files contain 216 page records and 1,296 measured insertions. Each reading is `[beforeinput_ms, tokens_ms]`. The shared records omit machine uptime and load.

## Native code

Optimized `exact-markdown`, wall time in milliseconds per call. Six processes, four warmups per side, twelve timed samples per side in each process. The order alternates every iteration. The figures are medians of the six process medians. The 26-byte case uses 200 calls per sample. [bench.rs](bench.rs) checks output equality outside the timed region and drops results inside it.

| `style_with` unless specified | Before | After | Speedup |
| --- | ---: | ---: | ---: |
| 1,024 formatted links | 1.678 | 0.398 | 4.22× |
| 2,048 formatted links | 6.695 | 0.830 | 8.07× |
| 4,096 formatted links | 27.014 | 1.781 | 15.17× |
| 8,192 formatted links | 105.482 | 3.835 | 27.51× |
| 4,096 plain links | 10.010 | 0.867 | 11.55× |
| 4,096 relative file links in a table | 27.711 | 2.228 | 12.44× |
| `pieces_with`, 4,096 formatted links | 34.045 | 8.731 | 3.90× |
| 4,096 formatted links in separate paragraphs | 1.673 | 1.646 | 1.02× |
| 4,096 links of another scheme | 0.836 | 0.834 | 1.00× |
| 4,096 prefix tokens | 0.211 | 0.210 | 1.01× |
| 2,048 mentions interleaved with 2,048 formatted links | 10.888 | 5.003 | 2.18× |

For 4,096 formatted links the six process medians ranged from 26.940–27.085 ms before and 1.760–1.800 ms after. Allocation calls fell from 32,860 to 28,764 and requested bytes from 11,712,680 to 11,581,608. Plain links kept 20,566 allocations. Mentions still check for overlaps separately.

`1.csv` through `6.csv` hold the method, case, input bytes and two medians in microseconds. [allocations.csv](allocations.csv) comes from a separate build with the SDK's allocation counter. The last four columns are allocation counts before and after, then requested bytes before and after. [parity.rs](parity.rs) compared 128,000 generated inputs over eight seeds: 768,000 matching results for styles with and without a selection, pieces, plain copy, selection copy and selection facts. Inputs include images inside links, escaped markers, incomplete markup, Unicode, line breaks and face overrides.

## Publication size

Raw bytes for the published `index.html` and its Brotli-compressed length. [bytes.csv](bytes.csv) also gives the size of the decoded Wasm module. Compression used Node's `brotliCompressSync` with the defaults. The HTML includes the encoded module. Each comparison holds app source constant.

| Page | HTML | Brotli |
| --- | ---: | ---: |
| This citation field | 427,685 → 420,357 | 129,001 → 127,743 |
| Notes document | 394,128 → 386,648 | 119,025 → 117,936 |
| Quillpane reader | 268,932 → 261,992 | 84,172 → 82,431 |
| Plain textarea | 11,116 → 11,116 | 3,748 → 3,748 |
| Hello | 286 → 286 | 118 → 118 |

The reference field uses the same Markdown module as other pages. The size comparison includes pages without citations; the typing times apply only to the reference field. `mini` is the [selection example](../markdown-scope/app.contract), `plain` removes its Markdown and selection attributes, and `mentions` uses a plain prefix field. The plain textarea and Hello were byte-identical.

## Run it

To summarize the saved measurements, run `python3 report.py` in this directory (Python 3.10+). To rebuild, use a clean Exact checkout with its development dependencies, `wasm32-unknown-unknown`, Node, `playwright-core` and matching browsers installed. Set `CHROME` for a system Chrome binary. Set `PLAYWRIGHT_BROWSERS_PATH` if using a separate browser cache. Run these commands from the SDK root with `proof` set to this directory outside the checkout.

```bash
export OUT=$(mktemp -d)
export PATH="$PWD/target/debug:$PATH"
git switch --detach 247ab56dc89f879458acdd57eccba0cfb57f1c85
bash "$proof/replay.sh" base
git fetch https://github.com/shreyam1008/exact.git c86d3d55799ff4f92ba1503416c8a42daee52bec
git switch --detach c86d3d55799ff4f92ba1503416c8a42daee52bec
bash "$proof/replay.sh" ready
bash "$proof/replay.sh" compare
for engine in chromium firefox webkit; do
  bash "$proof/replay.sh" browser "$engine"
done
(cd "$OUT" && python3 "$proof/report.py")
```

Ubuntu 26.04.1 x86_64, Intel Core Ultra 7 270K Plus, Rust 1.100.1 (`-O -Cpanic=abort`), Node 26.15.0. The recorded Rust run used `taskset -c 4` on `compare`. The headless browsers ran concurrently at 960 × 640, pinned to `0,1,8-12`, `2,3,13-17` and `5-7,18-23` respectively. One-minute system load was 6.71–11.80 across 24 cores. Both revisions ran in the same browser process per engine. The commands above run engines sequentially for portability.
