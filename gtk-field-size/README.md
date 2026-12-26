# Text size in a GTK field

The label, input, textarea and empty textarea request the same size. The last field uses the theme. Press **Use 32 px**, press **Use 18 px**, then append `!` to the body. The first three rows share one value.

| Ink width in logical pixels | Base, 18 → 32 → 18 | Patch, 18 → 32 → 18 |
| --- | ---: | ---: |
| Label | 87 → 152 → 87 | 87 → 152 → 87 |
| Input | 64 → 64 → 64 | 87 → 152 → 87 |
| Textarea | 64 → 64 → 64 | 87 → 152 → 87 |
| Placeholder | 64 → 64 → 64 | 85 → 152 → 85 |
| Theme | 64 → 64 → 64 | 64 → 64 → 64 |

[Before](before.png) · [After](after.png) · [Dark before](before-dark.png) · [Dark after](after-dark.png) · [Selection after zoom](selection.png) · [After returning to 18 and typing](edit.png)

Ubuntu 26.04.1 x86-64, GTK 4.22.4, Adwaita, Wayland, Cairo, scale 1. [Base](https://github.com/expo/exact/commit/7b821fc2b42d8cdab3bd655a1c3e67348561707c) and [patch](https://github.com/shreyam1008/exact/commit/99a264c5922ff7a3ff3401e0976acd9305847e48). Three fresh processes per theme per build, with a 393 × 550 surface. The [measurements](sizes.csv) use the bounding box of pixels differing from each row's background by at least 45 on a 0–255 luminance scale. The placeholder is translucent. The fourth screenshot in each run includes the edit. The selection capture used a separate 520 × 620 window.

## Replay

Copy `app.contract` and `app.json` into an empty folder. With the matching Exact SDK on `PATH`, run `exact check linux --strict`, then `exact build linux` and launch the printed executable. Build the GTK presenter in the SDK with:

```sh
cargo build --locked -p exact-linux --features desktop --bin exact-linux-desktop
xvfb-run -a cargo test -p exact-linux --features desktop --lib seeded_field_font_size -- --ignored
```

In another text editor using the same host, **Aa** changes the size from 17 to 24. The width of “Test entry” in the editor went from 62 to 111 px at 24. The reader stayed at 111 px. [Before](editor-before.png) · [After](editor-after.png) · [Reader](reader.png)

The unmodified [Notes document](https://github.com/expo/exact/blob/7b821fc2b42d8cdab3bd655a1c3e67348561707c/apps/notes/document/app.contract) leaves its editor size unspecified. The typed screen matched pixel for pixel across builds in both themes.

## Other hosts on the base revision

- [Android 15, API 35](android.png): the native x86-64 emulator followed both presses in three cold runs at 440 dpi, font scale 1. The arm64 APK was built only.
- [Web sizes](web.jsonl): the first four rows follow both presses in Chrome 159, Firefox 159 and WebKit 27.2. The last field keeps its initial computed size. Build the sample with `exact --static-web build . --out "$site"` and run `node web.mjs "$site" "$shots"` with `EXACT_ROOT` pointing at the SDK, Playwright browsers installed and `CHROME` set for system Chrome.
