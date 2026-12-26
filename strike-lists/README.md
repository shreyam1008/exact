# Strikethrough in Notes

Select all the rows in [Notes](https://github.com/expo/exact/blob/aa72d9ef2b70033eb731e084eb42773207910f9d/apps/notes/document/app.contract), press **Ctrl+Shift+X**, then undo once. The large example has 4,096 copies of ``- [x] **Gate** `52` cm`` joined by newlines. That's 94,207 bytes before the edit, 110,591 after. The checkboxes stay outside the strike. Adding a literal `~` before each **Gate** also exercises escaping: without a backslash the new delimiter would run into that tilde.

Both builds use the same Contract source and [manifest](app.json). [Base](https://github.com/expo/exact/commit/aa72d9ef2b70033eb731e084eb42773207910f9d) · [Change](https://github.com/shreyam1008/exact/commit/67d833719122979c6ea75fba50babc021456ef83)

## Browser results

Milliseconds from capture to bubble on `window` for the shortcut's `keydown`. This includes the synchronous editor work and excludes painting. Each cell is the median of four fresh page medians for each revision. Three warmups, nine timed edits per page, paired in alternating order.

| Selection | Chrome 159 | Firefox 159 | WebKit 27.2 |
| --- | ---: | ---: | ---: |
| 4,096 formatted tasks | 184.75 → 27.30 | 163 → 7 | 170.5 → 24.5 |
| Same, leading literal tilde | 224.70 → 29.70 | 199.5 → 8 | 200.5 → 24.5 |
| 1,024 formatted tasks | 17.80 → 9.35 | 13 → 2.5 | 17 → 7.5 |
| 4,096 tasks without inline formatting | 48.90 → 25.00 | 30 → 5 | 46.5 → 23 |
| 1,024 tasks with emoji, code, accented text and a final tilde | 18.60 → 11.30 | 10 → 2 | 16 → 9 |
| 8 formatted tasks | 2.00 → 2.05 | 1 → 0.5 | 2 → 2 |
| Italic on 1,024 formatted tasks | 8.30 → 9.10 | 2.5 → 2 | 7 → 7.5 |

[notes.mjs](notes.mjs) times the `edit` export within the event. A separate run leaves WebAssembly untouched: three pairs of fresh pages, two warmups and six measurements each. Values near 0 or 1 ms are limited by timer resolution.

| 4,096 formatted tasks | Wasm `edit` only, ms | Range of page medians for `keydown`, ms | `keydown` with the original exports, ms |
| --- | ---: | ---: | ---: |
| [Chrome 159.0.8154.112](chromium.jsonl) | 159.70 → 3.40 | 184.40–193.60 → 26.90–27.50 | [184.75 → 27.65](direct-chromium.jsonl) |
| [Firefox 159.0](firefox.jsonl) | 159.5 → 3 | 162–164 → 6–7 | [162.5 → 7](direct-firefox.jsonl) |
| [WebKit 27.2](webkit.jsonl) | 150 → 3 | 167–171 → 23–25 | [168 → 24](direct-webkit.jsonl) |

The 1,728 measured edits all produced a trusted, handled key, one input event, the expected complete text and UTF-16 selection, and retained focus. One undo restored the input each time. The records omit system uptime and load. Each line is one page; `key` is the whole interval and `wasm` holds the call within it. The direct runs leave that array empty.

## Optimized Rust

`exact_markdown::edit` prepares the edit; `apply` runs separately to check the result. [bench.rs](bench.rs) links both libraries in one process, alternates which goes first each iteration and includes dropping the result. Four warmups, eleven measurements per side in each of six processes. Medians of process medians in milliseconds.

| Selection | Before | After | Speedup |
| --- | ---: | ---: | ---: |
| 256 formatted tasks | 0.235 | 0.071 | 3.30× |
| 1,024 | 4.422 | 0.452 | 9.79× |
| 2,048 | 17.766 | 0.916 | 19.39× |
| 4,096 | 72.175 | 2.000 | 36.10× |
| 8,192 (Rust only) | 288.952 | 4.131 | 69.94× |
| 4,096 with the leading tilde | 106.070 | 2.308 | 45.96× |
| 4,096 through `wire::edit` | 72.311 | 2.091 | 34.59× |
| 4,096 plain tasks | 6.740 | 0.526 | 12.82× |
| 4,096 lines of plain prose | 0.328 | 0.332 | 0.99× |
| Italic on 4,096 formatted tasks | 1.945 | 1.948 | 1.00× |

For 4,096 formatted tasks the six medians ranged from 71.856–72.454 to 1.962–2.033 ms. Files `1.csv` through `6.csv` give operation, case, rows, input bytes, then before and after in **nanoseconds**. `tiny` batches 256 calls. [allocations.csv](allocations.csv) has the same first four fields followed by allocation counts for the two builds, then cumulative bytes requested including buffer growth. The allocation counter runs separately from the timer.

| Rows | Allocation calls | Cumulative bytes requested |
| ---: | ---: | ---: |
| 1,024 | 6,216 → 4,168 | 127,454,160 → 1,600,464 |
| 4,096 | 24,662 → 16,470 | 2,019,867,600 → 6,503,376 |
| 8,192 | 49,245 → 32,861 | 8,066,300,880 → 13,040,592 |

These totals include space freed between lines. They do not measure peak memory. Italic, plain prose and removing an existing strike kept the same allocation counts and bytes. [parity.rs](parity.rs) compared `edit`, `edit_ranges` and their wire replies for 160,000 generated documents, two sets of selection endpoints each. All 1,280,000 comparisons matched. The inputs include escapes, backticks, nested emphasis, links, fences, mixed line endings, combining marks, RTL text and emoji.

## Published bytes

| Site | HTML | Brotli |
| --- | ---: | ---: |
| Notes | 330,600 → 329,896 | 112,102 → 111,892 |
| [Small editor](../markdown-scope/app.contract) | 334,817 → 334,113 | 113,249 → 113,108 |
| Markdown reader | 237,723 → 237,723 | 81,249 → 81,249 |
| Plain textarea | 11,141 → 11,141 | 3,765 → 3,765 |
| Hello | 286 → 286 | 118 → 118 |

The last three pages were byte-identical. [bytes.csv](bytes.csv) also measures the inline scripts and decoded Wasm separately. The module in both editors went from 229,358 to 228,831 bytes. HTML includes its encoded copy. Compression uses Node's default Brotli settings.

## Replay

Ubuntu 26.04.1 x86-64, Intel Core Ultra 7 270K Plus, Rust 1.100.1, Node 26.15.0. Rust ran on CPU 4 and browsers on CPUs 0–7, headless. Concurrent Android builds were assigned CPUs 10–19. One-minute system load averaged 6.4–7.2 at the Rust launches and ranged from 6.8 to 20.8 over the browser runs on this 24-core machine.

Use a clean Exact checkout with the SDK build dependencies, Cargo dependencies, web tools and Playwright browsers installed. Put this folder outside the checkout and run from the SDK root. `OUT` must be an empty directory shared between the two builds. Set `CHROME` for system Chrome, or omit it to use Playwright Chromium. The input to the web build is the repository's Notes document with live Markdown enabled.

```sh
export LAB=/absolute/path/to/strike-lists
export OUT=$(mktemp -d)
export PATH="$PWD/target/debug:$PATH"
git fetch https://github.com/shreyam1008/exact.git strike-lists
git switch --detach aa72d9ef2b70033eb731e084eb42773207910f9d
bash "$LAB/replay.sh" base
git switch --detach 67d833719122979c6ea75fba50babc021456ef83
bash "$LAB/replay.sh" ready
bash "$LAB/replay.sh" tools
bash "$LAB/replay.sh" check
taskset -c 4 bash "$LAB/replay.sh" compare
export EXACT_ROOT="$PWD"
for engine in chromium firefox webkit; do
  taskset -c 0-7 bash "$LAB/replay.sh" browser "$engine"
  (cd "$OUT" && UNWRAPPED=1 WARM=2 COUNT=6 taskset -c 0-7 node "$LAB/notes.mjs" "$engine" 3 marked:4096 plain:4096 > "direct-$engine.jsonl")
done
(cd "$OUT" && python3 "$LAB/report.py" *.jsonl && node "$LAB/size.mjs")
```

Adjust the CPU numbers to the machine. To summarize the included data alone, run `python3 report.py *.jsonl` in this folder. The SDK regression is `cargo test --locked -p exact-markdown --test hot_path_parity striking_a_list_allocates_in_proportion_to_its_length`.
