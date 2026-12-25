# Emoji between words in Android labels

Compare [Exact at 247ab56dc8](https://github.com/expo/exact/commit/247ab56dc89f879458acdd57eccba0cfb57f1c85) with [d822116597](https://github.com/shreyam1008/exact/commit/d82211659702ba615849a3c87995c7de342dfc80). Only **River survey** asks to wrap anywhere. That selects the Tier 2 renderer for the other labels, including **Route 📍 east**. The ordinary build drops this one attribute. [App source](app.contract) · [Manifest](app.json)

![Android emulator, same labels before, after and with ordinary rendering. The pin, sprout, wave and camera return, as do emoji next to each other.](labels.png)

The accessibility text already contained the pin. Press **Switch bank** to move west; press it again to return east.

![After switching banks, the first line reads Route, a pin and west.](switch.png)

## Two independent checks

1. **Visible pixels.** Run `python3 check.py` with Python 3.10+ and Pillow in this directory. It reads the unscaled [before](before.png), [after](after.png) and [ordinary](ordinary.png) crops. For each of the 14 locations it compares the RGB values and relative coordinates of all pixels whose largest and smallest channels differ by more than 55. This excludes the background and letter strokes. It allows translation because the two renderers place text a few pixels apart. It counts 4/14 matches before, 14/14 after. This compares the colored parts of the glyphs. Line spacing, weight and the rest of the bitmap are outside this score.
2. **Font boundaries.** [ClusterProbe.java](ClusterProbe.java) calls the actual `Tier2Shaper` in the sample APK. It checks the glyph IDs, font files, glyph count and total width against Android's `TextRunShaper`. Brackets in each input mark the expected UTF-16 range of the emoji. The probe compares both its offset and the following glyph's offset (or the run end) with those boundaries. It also checks that offsets stay in bounds and in order. The [individual ranges](offsets.csv) show the 71.5 px, whole-string cases. A correct raw range and a visible emoji are different tests: some imprecise ranges still snap to the right grapheme.

| Test on Android 15 | Before | After |
| --- | ---: | ---: |
| Colored glyphs matching ordinary Android | 4/14 | 14/14 |
| Exact source ranges across 30 strings × 4 sizes × 2 contexts | 8/240 | 240/240 |
| Signed ARM64 APK, bytes | 10,113,492 | 10,113,492 |
| Uncompressed `classes.dex`, bytes | 2,990,600 | 2,991,148 |

The probe uses 16, 35.5, 66 and 71.5 px, first with the whole string and then with a nonzero start and extra text on both sides. It hashes 46 packed control runs including right-to-left shaping and single-font ligatures. Both builds returned `mvcxVb9GfEVZ0kS4JotPzjHDY7MF+sLjWOAO6h/mlBo=`. The runs used the emulator's default fonts. Examples include Thai, a zero-width space after a sprout, a word joiner and a left-to-right mark.

## More screens

[Mixed scripts](mixed.contract) include a joined scientist, a skin tone, a flag, decomposed accents and a ligature in “office”. Compare the letters **after** the emoji as well as the emoji themselves.

![Android mixed-script labels before, after and with ordinary rendering. The words following Café and office become readable.](scripts.png)

A preloaded Quillpane survey used the same wrapping rule in a disposable build. The text after “Seeds” is legible again. Both builds reached “End of field notes.” Another swipe left the last screen unchanged. The same survey without the added sentence kept its pixels. The small Contract examples above run independently of this reader.

![Quillpane survey before and after. The sentence following the sprout becomes readable.](survey.png)

Chrome 159, Firefox 159 and WebKit 27.2 on Linux rendered all 14 emoji with the same app source. Each browser switched east → west → east. The web comparison checks content and interaction; platforms use different fonts.

![The sample in Chrome, Firefox and WebKit with 14 emoji in each.](web.png)

## Reproduce

Use the SDK's Android prerequisites. Set `proof` to this directory outside the SDK. With `contract` and `exact` on `PATH`, run from the SDK root at each revision:

```sh
out=$(mktemp -d)
app="$out/survey"
mkdir "$app"
cp "$proof/app.json" "$app/"
cp "$proof/app.contract" "$app/app.contract"
sh android/hybrid/build.sh "$app" --core --profile host-dev --out "$out/reader.apk"
```

The command builds for ARM64. For an x86_64 emulator use the [temporary builder commands](../tier2-markdown/README.md#replay-on-android) in place of the last line. They select the emulator ABI and check alignment, signing and the independently compiled plan. The stock `verify-hybrid` step targets ARM64. Set `ANDROID_SERIAL` to a matching test device.

```sh
adb install -r "$out/reader.apk"
adb shell am start -S -W -n dev.exact.reading/exact.android.ExactActivity
# Once the labels appear:
adb shell uiautomator dump /sdcard/reading.xml
adb exec-out screencap -p > "$out/screen.png"
adb pull /sdcard/reading.xml "$out/reading.xml"
```

For the ordinary build remove ` overflow-wrap="anywhere"` on the first label. For the second screen copy `mixed.contract` as `app.contract`. To compare on the web, run `exact --static-web build . --out "$out/web"` in the sample app directory and serve the result over HTTP.

For the font probe, use the Tier 2 APK built locally above. Set `ANDROID_HOME`, put a JDK, `zip`, `unzip` and `openssl` on `PATH` and select a disposable API 35 emulator with `ANDROID_SERIAL`. Run `bash "$proof/bridge.sh" "$out/reader.apk"`. Set `BUILD_TOOLS` or `ANDROID_JAR` if they differ from Build Tools 37.0.0 and `platforms/android-37.2/android.jar`. The helper copies `classes.dex` into a temporary instrumentation APK, installs it, runs the probe and uninstalls it. It loads no native library. Both ABIs produced the same DEX for the interactive sample.

## Conditions

Linux x86_64, Rust 1.100.1, JDK 21, NDK 27.1.12297006. Android 15 x86_64 emulator, API 35, `AE3A.240806.019`, en-US, 1080 × 2340, 440 dpi, font scale 1.0. Six pairs of apps × three cold starts per build × three captures per start. The [observations](observations.json) list uncompressed DEX and signed APK sizes, changed ZIP entries, and the first 12 hex digits of each RGB SHA-256 for `[0,132,1080,2182)`. Changed bounds are relative to that crop. Labels and bounds agreed in all 54 pairs. The body repeated on each launch. The panels with a dark header are scaled for display. Only the emulator ran the apps. The ARM64 builds passed `verify-hybrid`.
