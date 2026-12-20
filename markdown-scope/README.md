# Moving the caret in an Exact Markdown field

The field in [app.contract](app.contract) shows the current format and the number of edits. Move right and left across the second `*` in `Meter: **clear** today.` The format should alternate between `bold` and empty without an edit. The test surrounds that paragraph with 2,048 copies of `- [ ] Check **water** level.` on each side, with an empty line after every item. The resulting file is 122,905 bytes.

## Rust

Save this directory outside the Exact checkout. From the Exact root, set `lab` to its absolute path. Use the same empty output directory for both builds. Run `base` on `02478525ade75b7cff18e68e4606218fb2a66493` and `change` on `21fcd621129edea41b27b583a96d082c0643d2b7` or another revision under test. Add `web` after `base` and `change` to build the optional browser examples too.

```sh
export OUT="$lab/out"
bash "$lab/replay.sh" base
# Switch the Exact checkout to the proposed change.
bash "$lab/replay.sh" change
taskset -c 4 bash "$lab/replay.sh" compare
bash "$lab/replay.sh" parity
```

Choose an available core or omit `taskset`. Bash, Rust and Python 3 suffice for this part. The release driver checks the selection and edits, then measures the public calls including offset conversion and dropping the result. `list2048` means 2,048 items **per side**. `enter` calls `Command::Newline`; `wire` serializes the bold edit. `paper` and `rules` use LLP 1190 and `rules/DEFERRED.md` from the checkout. Pass extra UTF-8 files to `compare` by absolute path.

Each timing file has `case,source_bytes,median_ns,p95_ns` for 60 calls after six warmups. The report shows the median of six run medians per side, reversing the order each pair. Allocation counts and requested bytes, including reallocations, come from a separate executable using Exact's thread-local counter. The byte column sums every request, including the full new size on growth.

`parity` links the two versions together and checks the complete JSON reply for selection, newline, paragraph, bold, italic, code, strike and link. Each of eight seeds covers 12,000 generated documents plus the same fixed boundary cases. It checks reversed and oversized ranges, Unicode, CRLF, list continuations, fences, tables, links and multiline emphasis.

## Browsers

With the Exact web prerequisites installed (`bun install --frozen-lockfile`, the Rust `wasm32-unknown-unknown` target, Node and a Playwright browser), build both sides as above using `base web` and `change web`. Then run:

```sh
export CHROME=/usr/bin/google-chrome
bash "$lab/replay.sh" browser chromium
```

Omit `CHROME` for Playwright Chromium. `firefox` and `webkit` select the corresponding Playwright installations. Every run uses a fresh context. Six alternating pairs, six warmups and 20 measured keys per run. The report takes the median of run means in milliseconds to accommodate coarse browser clocks.

For arrows the timer starts on capture of `selectionchange` and ends at the field listener registered after Exact. Each key must generate one trusted selection event, move the caret and leave the input count unchanged. `no-select` removes the callback and `plain` also removes Markdown. The Notes cases compile `apps/notes/document/app.contract` with the example manifest. They time `keydown` through bubbling, verify every Enter at the end and Ctrl+B in the middle, and undo each edit. These event timings exclude presentation.

For a separate count of calls into the editor's WebAssembly export, run `PROBE=1 bash "$lab/replay.sh" browser chromium`. The driver expects one call per selection or edit and zero per arrow in the two controls. The raw observations are in `$OUT/chromium.jsonl` and `$OUT/chromium-probe.jsonl`.

For a browser without Playwright, run `node "$lab/device.mjs" 127.0.0.1 18417 results.json` from `$OUT` and open `http://127.0.0.1:18417/` there. The one-shot page measures 40 scripted `selectionchange` dispatches after six warmups in four alternating pairs. It also replaces bold with strike without changing the source length and verifies the next selection.

## Recorded runs

Ubuntu 26.04.1 x86-64, Core Ultra 7 270K Plus, Rust 1.100.1. [Rust measurements](rust.csv) use CPU 4, one-minute load 6.45–6.97. [Browser measurements](browsers.csv) use headless Chrome 159, Firefox 159 and WebKit 27.2 running concurrently on separate CPU sets, load 4.66–9.70. Each numbered column represents one run per side. The browser table includes the controls; values close to zero have limited precision.

| Workload | Base | Change |
| --- | ---: | ---: |
| Selection, 4,096 separated items | 596.15 µs | 19.40 µs |
| Selection, middle of LLP 1190 | 321.82 µs | 258.59 µs |
| Selection, list without empty lines | 395.43 µs | 403.05 µs |
| Selection, repeated fences | 260.39 µs | 258.54 µs |
| Chrome, 4,096 separated items, arrow | 1.110 ms | 0.473 ms |
| Chrome, Notes, same text, Ctrl+B | 7.37 ms | 6.36 ms |

The list without empty lines still needs the full group. The first possible fence also disables further trimming. Both controls made the same number of allocation calls on both versions.
