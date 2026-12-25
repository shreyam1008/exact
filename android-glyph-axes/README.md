# Where Android loses the bold and italic faces

On Android 15, adding `overflow-wrap="anywhere"` to **River survey** makes the plain labels below it lose their weight and slant. The rule selects Tier 2 for the screen. Both columns here use [the same SDK revision](https://github.com/expo/exact/commit/56cabca9ec4e402f1086fb2df426f9f36cb8e4df). Only the wrapping rule differs.

![Android 15: regular, weight 700 and italic. The ordinary path draws three faces. Tier 2 draws all three upright at regular weight.](trigger.png)

## Same input on both revisions

[Before](https://github.com/expo/exact/commit/56cabca9ec4e402f1086fb2df426f9f36cb8e4df) and [after](https://github.com/shreyam1008/exact/commit/416727fc4be3ffb2641186aca1ab8ce5cc6a3a22), with the wrapping rule in [static.contract](static.contract). These are unscaled label crops from the [before](before.png) and [after](after.png) captures.

![Regular stays the same. The next three rows recover bold, italic and bold italic. Markdown changes just North or bank.](styles.png)

| “North bank”, 77 px | Before | After | Android `drawText` | Pixels changed between screenshots |
| --- | ---: | ---: | ---: | ---: |
| Regular | 7,481 | 7,481 | 7,481 | 0 |
| Weight 700 | 7,481 | 10,409 | 10,409 | 5,056 |
| Italic | 7,481 | 7,332 | 7,332 | 5,127 |
| Both | 7,481 | 10,104 | 10,104 | 6,023 |

**Check the table without an emulator:** run `python3 check.py` here with Pillow. It checks both RGB image digests and prints the label, bounds, two ink counts and number of pixels that changed. An ink pixel differs in any RGB channel from the label's top-left background. Equal counts can hide different spacing. A separate Android test compares bitmaps pixel by pixel.

## What the shaper returns

On this image, all four styles use `/system/fonts/Roboto-Regular.ttf#0` with base axis `'wdth' 100.0`. Android supplies the weight and slant separately through [PositionedGlyphs](https://developer.android.com/reference/android/graphics/text/PositionedGlyphs). For bold italic they are `700.0` and `1.0`. The old face key kept only the width. The new key also records `'wght' 700.0,'ital' 1.0`.

[AxisReference.java](AxisReference.java) shapes the text once per style. It draws the same IDs at the same positions twice: first reopening each font with its base axes, then with the glyph overrides. It compares both results to `Canvas.drawText` on a software bitmap. All 12 Latin samples matched `drawText` pixel for pixel with the overrides, up from three. See `baseDiff` and `axisDiff` in [the results](reference.txt). This is independent of Exact.

For the probe, select a disposable API 35+ emulator with `ANDROID_SERIAL`. Set `ANDROID_HOME` and put the JDK on `PATH`. Run `sh reference.sh` with Build Tools 37.0.0, `zip` and `openssl`. Set `ANDROID_JAR` if the SDK platform differs from `android-37.2`. The script builds a temporary test APK, runs it and uninstalls it.

## Moving emphasis

Tap **Move emphasis** in [app.contract](app.contract) without changing the words. The bold span moves from **North** to **bank** and from **Café** to **au lait**. A second tap restores the initial pixels. Whole-label Markdown bold and italic match the corresponding explicit styles pixel for pixel on the patch.

![The words stay the same across a tap. The patch moves emphasis between words, including the accented é.](move.png)

The [three labels from #7316](../tier2-markdown/app.contract) already show the right words on both builds. The patch makes **level** and the heading visibly bold.

![Water level now has a visibly heavier second word. The heading North bank is bold.](original.png)

## Other examples and limits

[shop.contract](shop.contract) extracts [two Shop headings](https://github.com/expo/exact/blob/56cabca9ec4e402f1086fb2df426f9f36cb8e4df/apps/shop/app.contract#L432-L449) and [the balanced empty-cart label](https://github.com/expo/exact/blob/56cabca9ec4e402f1086fb2df426f9f36cb8e4df/apps/shop/app.contract#L816). Each regular control underneath kept its pixels.

![Shop label samples: three 700-weight rows regain emphasis and three regular controls remain unchanged.](shop.png)

In a preloaded Quillpane reader with `anywhere` enabled, the headings, tabs and **Station B** regain their weight. Some body lines wrap differently. Both versions reached “End of field notes.” A further swipe kept the final screen in place. The reader is a supplementary app check; the examples above stand alone.

![Quillpane with the same survey: bold heading, buttons and Station B after the change.](reader.png)

The italic mixed-script samples in the framework probe still differ from `drawText` where Android reports synthetic slant. In the static Exact sample, the first sprout in `Café 🌱 **Café** 🌱` is missing on both builds. Only the second **Café** changes pixels in that row. The patch covers the two variable-font overrides. Synthetic styling and missing fallback glyphs remain separate.

## Replay the app

Use the Android prerequisites for the SDK revisions above. Copy `app.json` and one Contract file into an empty folder as `app.json` and `app.contract`. From the SDK root on each revision, set `proof` to this directory and `app` to that folder, both absolute paths. For ARM64:

```sh
out=$(mktemp -d)
sh android/hybrid/build.sh "$app" --core --profile host-dev --out "$out/reader.apk"
```

For the x86_64 emulator use the [temporary x86_64 build commands](../tier2-markdown/README.md#replay-on-android) in place of the ARM64 build. They target the emulator ABI and check alignment, signature and the independently compiled plan. The stock `verify-hybrid` check targets ARM64. On the matching device:

```sh
adb install -r "$out/reader.apk"
adb shell am start -S -W -n dev.exact.reading/exact.android.ExactActivity
# Once the labels appear:
adb shell uiautomator dump /sdcard/reading.xml
adb exec-out screencap -p > "$out/screen.png"
adb pull /sdcard/reading.xml "$out/screen.xml"
python3 "$proof/ink.py" "$out/screen.png" "$out/screen.xml"
```

For the ordinary control remove only ` overflow-wrap="anywhere"` from **River survey** in `app.contract` and rebuild. Compare the explicit regular, weight and slant rows. The ordinary build omits `Tier2Shaper`; its Markdown rows also lack emphasis on this emulator.

## Capture conditions and cost

Android 15 x86_64 emulator, API 35, `AE3A.240806.019`, en-US, 1080 × 2340, 440 dpi, font scale 1.0. Linux x86_64, JDK 21, Rust 1.100.1, NDK 27.1.12297006. Seven sample pairs, three cold starts per APK. All 45 paired states had matching accessibility labels and bounds. Within each build, the RGB crop `[0,132,1080,2182)` repeated on every launch. The two app panels with the gray frame are scaled for display.

[Observations](observations.json) list the before/after counts, the first 12 hex digits of each RGB SHA-256 and the uncompressed DEX and signed APK lengths. `weights` is the interactive example; `ordinary` drops the wrapping rule; `original` and `change` are the [earlier examples](../tier2-markdown/). For every pair the native library and the plan matched byte for byte. Only `classes.dex` changed for Tier 2 (+344 bytes in the interactive build, +348 in the Shop sample). The ordinary build kept all ZIP entries identical. Signed APK sizes stayed the same in this sample. Both ARM64 packages passed `verify-hybrid`; only x86_64 ran on Android.
