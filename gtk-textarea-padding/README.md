# Padding in a GTK textarea

Build `app.contract` and `app.json` with `exact check linux --strict` and `exact build linux`. Launch the printed executable. Press **Wide**, press **Narrow**, then append `!` to the first field. Its value also appears above the field. The two fields with padding should move their text 36 px right and 16 px down, then back. The last field has no padding declaration.

| Left edge of “North pier”, logical px | Base, initial → Wide → Narrow | Patch, initial → Wide → Narrow |
| --- | --- | --- |
| Label | 26 → 62 → 26 | 26 → 62 → 26 |
| Textarea | 23 → 23 → 23 | 27 → 63 → 27 |
| Placeholder | 23 → 23 → 23 | 27 → 63 → 27 |
| Default textarea | 23 → 23 → 23 | 23 → 23 → 23 |

[Light](padding.png) · [Dark](dark.png) · [Next edit](edited.png) · [Positions](positions.csv)

[Base](https://github.com/expo/exact/commit/ba5bd518775407568c78ddeb28192647e8d2fca7) on the left, `gtk-textarea-padding` on the right. Ubuntu 26.04.1 x86-64, GTK 4.22.4, Adwaita, Wayland, Cairo, scale 1. Three fresh launches per theme per build, 393 × 490. Positions are the bounds of ink differing from the background by over 35 on a 0–255 luminance scale. The scrolled window adds a one-pixel frame inside the field. In the [note editor](editor.png) with 20 px padding the first ink moved from x=9 to x=21. The [reader](reader.png) stayed at x=20.

From the SDK root, rebuild the presenter and run the mounted field check with:

```sh
cargo build --locked -p exact-linux --features desktop --bin exact-linux-desktop
xvfb-run -a cargo test --locked -p exact-linux --features commands --lib seeded_textarea_padding -- --ignored
```

The [Android 15 emulator](android.png) used x86-64, 440 dpi and font scale 1. The textarea and placeholder moved 99 × 44 physical pixels on all three launches. For the [web control](browser.png), run `exact --static-web build . --out "$out/site"` in the sample folder, then `EXACT_ROOT=/path/to/exact node web.mjs "$out/site" "$out"` with the SDK's Playwright browsers installed. [Computed padding](web.jsonl) is in top, right, bottom, left order.
