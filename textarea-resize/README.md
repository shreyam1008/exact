# Resizing a focused web textarea

The first line of a 256 KiB note contains the caret. The old and new hidden copies each have 262,145 UTF-16 code units, including the zero-width marker. On the patch, each has 26. A caret halfway down still needs the prefix. The last paragraph and a draft without hard breaks still need the whole value.

## Replay

Use a Linux machine with the SDK's build prerequisites, Node, Bun, Chrome and the Firefox and WebKit builds for the SDK's `playwright-core`. Keep this directory outside the SDK. In a clean SDK checkout, install its locked Bun dependencies. Set `proof` to this directory and use the **same** absolute `out` directory on both revisions.

```sh
export EXACT_ROOT="$PWD" CHROME=/usr/bin/google-chrome
out=$(mktemp -d)
# At 56cabca9ec4e402f1086fb2df426f9f36cb8e4df:
sh "$proof/publish.sh" "$out" base
# At fd7b81ea2c74a5f5ebee367016db7ccb61df3ec1:
sh "$proof/publish.sh" "$out" fix
cd "$out"
for engine in chromium firefox webkit; do
  node "$proof/bench.mjs" "$engine" 6 notes:256:start field:256:start \
    notes:256:middle notes:256:end field:48:start:single field:4:start \
    notes:1024:start field:48:start > "$engine.jsonl"
  node "$proof/geometry.mjs" "$engine"
done
node "$proof/summary.mjs" chromium.jsonl firefox.jsonl webkit.jsonl
```

`notes` uses the unchanged `apps/notes/document/app.contract` with the field-log manifest in [publish.sh](publish.sh). `field` is a minimal editable textarea. [bench.mjs](bench.mjs) uses the SDK's static server on loopback. It times the synchronous `ResizeObserver` callback in the published page. The observer wrapper reads the copy lengths **after** stopping the timer. The separate `twoFramesMs` interval runs from the window resize event to the second animation-frame callback. It includes other browser work and scheduling. It does not measure the pixels reaching a display.

Each of six pairs alternates which build goes first. Each page gets a fresh browser context, the same generated ASCII note and two warmup resizes. Eight measured resizes alternate between 720 and 400 CSS px wide at a height of 720. Take the median per page, then the median of those six medians. The active offset is 9, half the length or the end. Every resize checks focus, value, selection and amount measured. Each page finishes by typing `q` and checking the full result. [summary.mjs](summary.mjs) also compares field widths and `scrollTop` within each pair.

## Results

Linux x86_64, Core Ultra 7 270K Plus, Node 26.15.0, headless Chrome 159.0.8154.112, Firefox 159.0 and WebKit 27.2. Browser jobs ran concurrently on separate groups of six logical CPUs on a shared host. One-minute load ranged from 5.74 to 14.39. Timer resolution limits sub-millisecond comparisons. [Six page medians per build and frame intervals](measurements.json). The `reader` rows are a supplementary application check with a separate generated field survey. The replay above uses the two self-contained examples.

| Median callback, ms | Chrome | Firefox | WebKit |
| --- | ---: | ---: | ---: |
| Notes, 256 KiB, first line | 21.15 → 0.40 | 36 → 1 | 42.5 → 1 |
| Notes, 256 KiB, middle | 18.95 → 9.25 | 30.5 → 12.25 | 38.25 → 17.5 |
| Notes, 256 KiB, end | 17.60 → 17.73 | 20.5 → 20.25 | 34.75 → 34 |
| Notes, 1 MiB, first line | 92.8 → 0.4 | 139 → 0.75 | 168.5 → 1 |
| Plain field, 256 KiB, first line | 21.05 → 0.33 | 33 → 1 | 42 → 1 |
| Plain field, 48 KiB, first line | 4.28 → 0.38 | 10 → 1 | 8 → 1 |
| Plain field, 48 KiB, no line breaks | 4.23 → 4.35 | 6 → 6 | 7.25 → 7.25 |

For the first Notes row, the resize-to-second-frame interval went from 29.3 to 16.2 ms in Chrome, 50 to 9.75 ms in Firefox and 48.75 to 6 ms in WebKit. All paired scroll offsets matched. A second check, [geometry.mjs](geometry.mjs), compares the patch with the same fractional scale calculation and a full copy. It tries every offset in mixed-direction text in a shadow root, both selection directions, collapsed and preserved whitespace, fractional padding, transforms and zoom. All 4,176 cases per engine agreed within 0.05 CSS px. This checks the effect of truncation separately from the scale change.

| Publication | HTML bytes | HTML Brotli | Inline JS bytes | Inline JS Brotli |
| --- | ---: | ---: | ---: | ---: |
| Notes | 375,612 → 375,836 | 114,659 → 114,711 | 373,845 → 374,069 | 114,134 → 114,242 |
| Plain field | 11,006 → 11,230 | 3,647 → 3,751 | 10,417 → 10,641 | 3,432 → 3,536 |

Node `brotliCompressSync` with defaults, whole HTML or concatenated inline script bodies. The Hello page, a single-line input and a read-only textarea were byte-identical across builds.
