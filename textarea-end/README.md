# Resizing a web textarea at the end of a note

On `bcd53b8ac2`, the final line was visible in a 480-entry journal. Narrowing the window left the reader at entry 242. The selection stayed on the final reading, so typing replaced text that was offscreen.

The field can have a fractional width. `clientWidth` is an integer. If rounding costs even one letter, each row that just fit can wrap again. The hidden copy puts the caret below the old viewport, so the resize leaves the scroll position alone.

The pictures show a forward selection of the final line so its position stays visible between blinks. A collapsed caret at the same offset also failed. Both builds produced the same wide screenshot.

| Before narrowing | Stock, narrowed | Patched, narrowed |
| --- | --- | --- |
| ![Last line selected before the resize](wide.png) | ![Only visits 233 through 242 are on screen](base.png) | ![The final reading is still selected on screen](fix.png) |

## Results

| Resize callback, median ms | Chrome | Firefox | WebKit |
| --- | ---: | ---: | ---: |
| Notes, 256 KiB, end | 23.70 → 0.45 | 20 → 0.50 | 26 → 1 |
| Journal with `1.55em` spacing, 256 KiB, end | 23.98 → 0.40 | 20.50 → 0.50 | 26 → 1 |
| Journal, 48 KiB, end of one paragraph | 6.18 → 0.30 | 4 → <1 | 5 → 0.25 |
| Notes, 256 KiB, first line | 0.35 → 0.40 | 0.25 → 0.75 | 0.25 → 0.25 |
| Notes, 256 KiB, middle | 12.45 → 12.48 | 11.75 → 11.75 | 13 → 13 |

In Notes the two copies each went from 262,146 UTF-16 units to one at the end. They stayed at 68 on the first line and 131,120 in the middle. All 432 paired Notes offsets matched. The largest offset difference was 6 px in the WebKit single paragraph, within the bottom padding and leading. All 180 pages accepted the next key.

The resize event to second animation frame interval in Notes at the end fell from 28.95 to 16.60 ms in Chrome, 26 to 12.25 ms in Firefox and 33.5 to 9.5 ms in WebKit. The shorter paragraph had mixed results: Chrome 16.65 → 16.78, Firefox 11 → 16 and WebKit 14 → 13 ms. See [ranges and copy lengths](summary.jsonl), [raw resize samples](bench.jsonl) and the [method](#timing).

[Synthetic scroll dispatch](scroll.jsonl) took 7.5 → 12.5 µs in Chrome, 22.5 → 22.5 µs in Firefox and 10 → 10 µs in WebKit. While focused, the field retains the last measured value until another snapshot or blur. A changed draft may therefore keep the preceding string alive.

| [Publication](sizes.jsonl) | HTML bytes | HTML Brotli | Inline JS bytes | Inline JS Brotli |
| --- | ---: | ---: | ---: | ---: |
| Notes | 339,167 → 339,423 | 115,414 → 115,472 | 337,367 → 337,623 | 114,955 → 114,921 |
| Journal | 12,145 → 12,401 | 4,004 → 4,071 | 11,150 → 11,406 | 3,680 → 3,756 |

Hello, a single-line input and a read-only textarea each matched byte for byte.

## Reproduce

Use the SDK's locked Cargo and Bun dependencies, Node and the browsers for `playwright-core`. Keep this directory outside the checkout. From the SDK root, set `proof` to this directory's absolute path. `CHROME` can name a local Chrome binary. Keep the same absolute `out` on both revisions.

```sh
export EXACT_ROOT="$PWD"
out=$(mktemp -d)
# At bcd53b8ac28a4dd88f6bcc15c7bb0ae0068a63f8:
sh "$proof/publish.sh" "$out" base
# At ed7f49b6b66b99e23537479baf02be9e2a409588:
sh "$proof/publish.sh" "$out" fix
EXACT_FOCUS_BIN="$PWD/target/debug/exact" bun test web/tests/focus-controls-browser.test.mjs -t 'through the active line|end offscreen'
cd "$out"
node "$proof/sizes.mjs" hello input locked field plain notes > sizes.jsonl
node "$proof/ime.mjs" chromium field > ime.jsonl
for engine in chromium firefox webkit; do
  node "$proof/show.mjs" "$engine" field plain > "show-$engine.jsonl"
  node "$proof/check.mjs" "$engine" base fix > "check-$engine.jsonl"
  node "$proof/type.mjs" "$engine" field > "type-$engine.jsonl"
  node "$proof/boxes.mjs" "$engine" > "boxes-$engine.jsonl"
  node "$proof/bench.mjs" "$engine" 6 notes:256:end plain:256:end \
    field:48:end:single notes:256:first notes:256:middle > "bench-$engine.jsonl"
  node "$proof/scroll.mjs" "$engine" 6 > "scroll-$engine.jsonl"
done
python3 "$proof/summary.py" bench-*.jsonl scroll-*.jsonl
```

`field` is the [journal](app.contract), `plain` changes its line height from `1.55` to `1.55em`, and `notes` uses `apps/notes/document/app.contract` with live Markdown enabled. The separate input, read-only textarea and Hello builds check the cost on pages without the watcher. `sizes.mjs` compares all files and reports `[raw, Brotli]` bytes for the HTML and its inline scripts, using Node's Brotli defaults.

## What to look for

`show.mjs` runs each resize once after Ctrl+End and once with the final line selected. It waits for the selection scroll before resizing, then checks focus, text, both offsets and the effect of typing `q`. `gap` is `scrollHeight - clientHeight - scrollTop` in CSS pixels. The journal has 20 px of bottom padding. The line need not touch the bottom of the field. Exact distances and the widths at which wrapping changes depend on fonts and browser builds.

- **zoom**: 480 numbered readings, 125% CSS zoom on the body, viewport 524 → 400 px. The old field is 419.2 CSS px wide but `clientWidth` gives 419. The screenshots are from headless WebKit. Windowed WebKitGTK kept the line here on both builds.
- **rows**: 400 rows of 24 `x` characters, then the final reading. A 100 px high field with no padding, `16px/20px monospace` and no scrollbar gutter goes from 24ch to 16ch. All three headless engines and windowed WebKitGTK left 8,020 px below the viewport on stock and at most 1 px on the patch.
- **height**: 256 KiB, 720 → 400 px, no zoom. Even when the width is integral, rounding a computed line height can accumulate over thousands of rows. In headless WebKit, `field` left 103,079 → 22 px; `plain` was within one line on both builds.

## After an edit

The saved height belongs to one value. Appending a letter without scrolling can leave the caret visible, while replacing characters with line breaks can move it out of view even at the same length. The patch measures the changed text at the old width. If the border and scrollbar take no space, the copy can use the field's computed width and box sizing. When the value still matches and the active end is at the end of overflowing text, only a marker is needed.

- [Typing](type.jsonl): repeat the zoom case after appending a letter or moving one character left. Both cases lost the line on stock in all three engines. The patch kept the line and the next letter landed at the expected offset.
- [Composition](ime.jsonl): Chrome's `Input.imeSetComposition` marks `かん` at the end. Narrow from 24ch to 16ch, commit `漢`, type `q` and undo it. With and without scrolling after the edit, the gap went from 8,000 to 1 px. Starting at 32ch worked on both. A version with the marker alone still lost the line without an intervening scroll.
- [One character back](boxes.jsonl): both box models, with and without padding, borders and a scrollbar request at 100% and 125%. Stock lost the line in 8/16 Chrome cases, 12/16 Firefox and 12/16 WebKit. All 48 passed on the patch. `inset` records the actual difference between `offsetWidth` and `clientWidth`. For a nonzero inset this check leaves a letter of slack. The copy still uses the integer client width there.
- [Controls](check.jsonl): eight text shapes at four combinations of zoom, padding, selection and line height cover narrowing, widening and scrolling away. Seven more cases cover a backward selection, a sliver of the last line, read-only, a replacement of the same length with more line breaks, a shorter viewport, first overflow and a padding change. All passed on both builds. See also [windowed WebKitGTK](gtk-webkit.jsonl), its [box cases](boxes-gtk.jsonl) and [resize results](show-gtk.jsonl) under Xvfb.

The tests let scrolling settle before resizing. A scroll and a resize in the same frame can still be confused with the browser scrolling as it wraps the text. The change keeps the existing scroll rule. Fractional line-height differences can still accumulate in the paragraph copy.

## Timing

The measured runs used Ubuntu 26.04.1 x86-64, Core Ultra 7 270K Plus, Node 26.15, Bun 1.4.5, Playwright Core 1.65.2, Chrome 159.0.8154.112, Firefox 159 and WebKit 27.2. One headless engine at a time, one-minute load 2.81–5.83. Six pairs of fresh pages per case, alternating which build went first. The local run also interleaved a separate note editor using the same generated draft. The files here cover the reproducible fixtures above.

Each page alternates 720 and 400 px widths at 720 px high. Discard two warmups and measure eight resizes. `ms` times the textarea's ResizeObserver callback. `frame` runs from the window resize event through two nested animation frame callbacks, including browser work and waiting for a frame. It does not measure display presentation. The script reads copy lengths after the timing window. It checks the unchanged draft, focus and selection at each step and types a character at the end of every trial. `summary.py` reports the median of the six page medians, their range, load averages, observed copy lengths and the largest difference in paired scroll offsets. Coarse timers can round sub-millisecond work to zero.

`scroll.mjs` measures the other cost separately: the focused snapshot also reads the field value and scroll height on a same-size scroll. It times eight batches of 200 synthetic scroll events on a settled 256 KiB journal after two warmup batches. These numbers include dispatch and exclude scrolling or painting the page. The `us` column gives microseconds per dispatch. The samples include machine uptime and one-, five- and fifteen-minute load averages.
