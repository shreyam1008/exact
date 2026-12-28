# A section title above a live text field

[The Deck example in expo/exact#11906](https://github.com/expo/exact/issues/11906) needs one editor. Type `ab` in the [two-section workaround](duplicate.contract) and the first key replaces that editor. In the [reported form](app.contract) the header alone appears. The field moves down, keeps its selection and takes the second key.

| Two sections, `ab` | One section, `ab` |
| --- | --- |
| ![Only a remains; the field lost focus](stock-duplicate-typed.png) | ![The focused editor contains ab](patch-optional-typed.png) |

| While composing | Confirm | Clear | Undo |
| --- | --- | --- | --- |
| ![Marked selection within にほん](patch-optional-marked3.png) | ![日本](patch-optional-committed.png) | ![The heading and its gap disappear](patch-optional-emptyAgain.png) | ![日本 selected in the same editor](patch-optional-restored.png) |

## What ran

- At `7ea4d05af0`, `exact check <target> --strict` rejected the reported form at `app.contract:6:9` on iOS, macOS, Android, Linux, Windows and web. The three control forms passed. [The patch](https://github.com/shreyam1008/exact/commit/eb71f0edef7bac84437de3447b5fae61ce940936) admits all four. The engine tests compare positions, heights and scroll extents using the iOS, Mac and web metrics. No native Apple or Windows window was opened.
- [36 browser runs](check.jsonl): four forms at 393, 900 and 320 CSS px, in headless Chrome 159.0.8154.112, Firefox 159 and WebKit 27.2 on Linux. The optional form matched the no-header field position when empty and the fixed-header position after typing in all nine comparisons: 32.5 → 58.5 px, 32 → 59 px and 32 → 58 px respectively. Clearing and undo restored those positions. Chrome's input protocol supplied the marked text and conversion above. No Japanese keyboard was involved.
- Linux GTK on headless Wayland, 393 px wide: [light](gtk-light.png) and [dark](gtk-dark.png). Read each pair of rows left to right: empty, `a`, `b`, select all and delete, undo, `c`. Top pair: the duplicated field selects `a` and `b` replaces it. Bottom pair: the single field reads `ab` and undo restores `ab`. Images are crops of the app window.
- Android x86-64 release builds: [API 29](api-29.txt), [API 35](api-35.txt). The emulator build used the hybrid build steps with the architecture changed to x86-64; APK signatures, alignment and the embedded plan were checked. In each log, the columns show form, step, text, focus, field bounds in pixels and header presence. `first` and `second` are separate input commands. With duplicated sections the keyboard closed after `a` on both images. With one section, both also passed three rounds of tapping A, B, backspace, backspace on the on-screen keyboard. On Android 15, selecting and deleting `new` then pressing Ctrl+Z restored it. No physical phone run.
- [Windows field model](windows.rs) on Linux, with the patch applied to `dd85c26a94` to exercise the newer composition events. The [field stayed active](windows.txt) as its top moved from 34 to 56 px during marked input and back to 34 after clearing. The two-section control replaced it on the first edit. This exercises the host's message handling without a Windows input method.

| Android 15, duplicated | Android 15, optional | Android 10, Gboard | Android 10, cleared |
| --- | --- | --- | --- |
| ![Only a remains](android-duplicate.png) | ![ab with keyboard open](android-typed.png) | ![Ab under Deck details](android-gboard.png) | ![Empty focused field without the heading](android-cleared.png) |

## Work per edit

Median of ten measured batches of 120 edits in Chrome, with two warmups and reversed form order on alternate rounds. Select the field contents, insert or delete with `execCommand`, then read the field's top to force layout. The first workload alternates `a` and empty. The second alternates `a` and `b` with a nonempty starting value. The driver refocuses a replaced control before the next edit, so every form receives the whole workload. The figures include that cost. They measure synchronous editing and layout, excluding presentation and keyboard latency.

| Form | Empty ↔ `a`, µs | Layout µs within that workload | `a` ↔ `b`, µs | Lost focus on transitions | Android plan B | HTML B / Brotli B |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| No header | 64.6 | 16.6 | 62.5 | 0 | 2,231 | 6,947 / 2,152 |
| Fixed | 64.2 | 16.8 | 64.2 | 0 | 2,698 | 7,183 / 2,200 |
| Two sections | 225.0 | 35.2 | 79.2 | 1,200 | 3,538 | 13,809 / 3,557 |
| Optional | 106.3 | 25.8 | 79.6 | 0 | 2,839 | 11,625 / 3,339 |

[Raw samples](profile.jsonl) include Chrome's `LayoutDuration` delta per edit and `LayoutCount` per batch. The optional form ran **more** layouts on transitions (300 per batch against 240 for two sections), with less total layout time. The static controls are cheaper if the title never changes. Core Ultra 7 270K Plus, Linux 7.0.0-56, one-minute load 4.23. [Publication sizes](sizes.jsonl) include inline script sizes. All three control plans and HTML files matched byte for byte across the two builds.

## Replay

Start in a clean SDK checkout with its locked Cargo and Bun dependencies. Keep this evidence directory outside the checkout; set `proof` to its absolute path. Install the browsers for the SDK's `playwright-core` (`bunx playwright@1.65.2 install chromium firefox webkit`). Set `CHROME` to use a specific Chrome binary. These runs used Node 26.15, Bun 1.4.5 and Rust 1.100.1 on Linux.

```sh
export EXACT_ROOT="$PWD"
out=$(mktemp -d)
git fetch https://github.com/shreyam1008/exact.git section-header
patch=eb71f0edef7bac84437de3447b5fae61ce940936
git switch --detach "$patch^"
sh "$proof/publish.sh" "$out" stock
git switch --detach "$patch"
sh "$proof/publish.sh" "$out" patch
cargo test -p contract --test it -- three_forms:: diagnostic_edits::
cargo test -p exact-core-engine --test all -- grouped::footers:: grouped::headers::
cargo test -p exact-core-products --test selection products_space_a_windowed_section
bun test web/tests/grouped-list-browser.test.mjs -t 'each header|changing a header|section list names'
cd "$out"
node "$proof/replay.mjs" check > check.jsonl
node "$proof/replay.mjs" sizes > sizes.jsonl
node "$proof/replay.mjs" profile > profile.jsonl
```

On a device, open `patch-optional` and enter a deck name without tapping the field again. Confirm the conversion, clear, undo and type again. Compare the empty field with `stock-bare`, and the filled one with `stock-fixed`. Repeat with `stock-duplicate` to see the replacement.

For the Windows model check, use the SDK at `dd85c26a942d763a1de9a75fb74b2ab133df0d54` with the diff from `"$patch^"` to `"$patch"` applied. Set `DECK_PROOF` to the absolute path of this directory. Append [the two tests](windows.rs) to a temporary copy of `host/windows/app/tests/fields.rs` in that same tests directory, named `deck.rs`. Run `cargo test --locked -p exact-windows-app --features standard --test deck -- deck_ --nocapture`. The newer host added `composition_start` after the base revision of this patch.
