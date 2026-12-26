# A wrapping rule changes the weight of other Android labels

Only the heading in [Departures](app.contract) asks for `overflow-wrap="anywhere"`. This selects Tier 2 for the app. On [the base revision](https://github.com/expo/exact/commit/aa72d9ef2b70033eb731e084eb42773207910f9d), “North pier” looks the same at 100, 200, 300 and 400. Semibold also looks bold. With [the change](https://github.com/shreyam1008/exact/commit/baa7b1cb762779143f7b74303d0105aff45d8816), the nine weights are distinct. The [ordinary control](normal.contract) removes the heading's wrapping rule on the base revision.

![Three Android screen crops: five distinct weights before, nine after and nine in the ordinary control. At 200, “riverside” fits on the first line after the fix.](weights.png)

The upright 200 label has 660 pixels available. Its first line of ink grows from 401 to 646 pixels as “riverside” moves up. The ordinary label measures 645. **Switch time** exchanges only the weights of the two market labels and changes the heading. Tap it again to restore the first screen.

![The word break follows weight 200 to the second label and back to the first.](switch.png)

## Check the captures without an emulator

Download this directory and run `python3 check.py` in it with Pillow. It reads the upright and italic captures, remeasures 66 labels, checks the [recorded values](labels.csv) and compares the crops for weights that should stay unchanged.

| Measured on Android 15 | Before | After | Ordinary |
| --- | ---: | ---: | ---: |
| Distinct “North pier” crops, upright | 5 | 9 | 9 |
| Distinct “North pier” crops, italic | 5 | 9 | 9 |
| Single-line ink totals matching ordinary | 10/18 | 18/18 | 18/18 |
| Wrapped ink totals matching ordinary | 0/4 | 4/4 | 4/4 |
| Upright ink at 200 | 1,733,505 | 792,050 | 792,050 |
| Upright ink at 600 | 2,538,289 | 2,362,806 | 2,362,806 |

[Before](before.png) · [After](after.png) · [Ordinary](ordinary.png) · [Italic comparison](italic.png) · [Measurement code](ink.py)

The captures retain the original pixels through the button. Each JSON file contains UI Automator text and bounds for both slants of that build. Ink is the sum of `255 − red` within each label on white. Width, height and CRC32 of the red channel exclude white margins. Equal ink can coexist with small differences in glyph placement. For weights 400, 500, 700, 800 and 900 the trimmed RGB crops match **between the two Tier 2 builds** in both slants.

An independent [Android probe](Weights.java) uses `Typeface.create` and `Canvas.drawText` on a software bitmap at 88 px (32 × 2.75). Its [18 measurements](framework.csv) distinguish all nine weights in each slant. After the change, the largest absolute relative difference in ink between a single-line capture and the probe is 0.229%. The software bitmap and the screen differ slightly in antialiasing.

## Replay on Android

The screen captures used an Android 15 x86_64 emulator, API 35, `AE3A.240806.019`, 1080 × 2340, 440 dpi, font scale 1.0, light mode. Run from the Exact root on each revision with its Android build prerequisites, `contract` and `adb` on `PATH`. Select a disposable target with `ANDROID_SERIAL`.

```sh
sample=/absolute/path/to/android-weights
out=$(mktemp -d)
app="$out/app"
mkdir "$app"
cp "$sample/app.contract" "$sample/app.json" "$app/"
sh android/hybrid/build.sh "$app" --core --profile host-dev --out "$out/reader.apk"
```

That last command builds for ARM64. For x86_64 replace it with the [emulator commands](../tier2-markdown/README.md#replay-on-android). They use a temporary builder, select the emulator ABI, check alignment and signature, and compare the embedded plan with an independent compile. The stock `verify-hybrid` expects ARM64.

```sh
adb install -r "$out/reader.apk"
adb shell am start -S -W -n dev.exact.departures/exact.android.ExactActivity
# Once “Morning departures” is visible:
adb shell uiautomator dump /sdcard/departures.xml
adb pull /sdcard/departures.xml "$out/start.xml"
adb exec-out screencap -p > "$out/start.png"
```

Tap **Switch time** and capture **Evening departures**, then tap again. Repeat with [italic.contract](italic.contract) or [normal.contract](normal.contract) copied to `$app/app.contract`. For the ordinary italic control, remove ` overflow-wrap="anywhere"` from the italic heading. Each build ran from a stopped app three times. The labels and bounds repeated, as did the pixels in the app rectangle `(0,132)–(1080,2182)`. All nine pier labels stayed unchanged across taps. The two market crops exchanged places exactly.

For the independent probe, run `sh "$sample/reference.sh"` with `ANDROID_HOME`, JDK 17 or newer, Android build tools 37.0.0, `zip` and `openssl`. Set `ANDROID_JAR` if the platform jar is outside `platforms/android-37.2`. The script installs and removes a separate instrumentation APK.

## Other screens

- [Shop labels](store.contract) use the sizes and weights of [the sample app](https://github.com/expo/exact/blob/aa72d9ef2b70033eb731e084eb42773207910f9d/apps/shop/app.contract) on white. Remove all three ` text-wrap="balance"` attributes for the ordinary control. All six 600 labels get lighter. Five match ordinary ink exactly; “Retry” measures 272,615 against 272,643. Both 700 headings keep their original pixels.
- [Mixed text](mixed.contract) changes only the last row, which combines 200, 600, 400 and italic 300. The first eleven crops retain their pixels, including both sprouts, the pin, the multilingual row, italic serif and monospace.
- In [the SDK's Tier 2 sample](https://github.com/expo/exact/blob/aa72d9ef2b70033eb731e084eb42773207910f9d/apps/tier2-text/app.contract), change width 280 → 190 → 330 → 270 → 190. Only the three width labels changed among visible text views at each step. The text crops repeated on return to 190. One or two pixels at a rounded button edge sometimes varied outside the labels.
- In a [preloaded Quillpane survey](reader.png) with `anywhere` on the reader, six semibold controls changed. Some controls moved a few pixels. The reading area `(0,434)–(1080,2063)` stayed pixel-identical at the top and at “End of field notes.” A further swipe at the bottom left the screen unchanged.

![Shop label extract on Android. The two bold headings stay unchanged.](store.png)

![Mixed scripts, fonts and emoji remain visible. The last line recovers light text around the route number.](mixed.png)

[Package measurements](sizes.json) list native library sizes before and after. All eight pairs had identical plans and DEX. The ordinary x86_64 sample also had identical native code and screen pixels. The unmodified ARM64 builder verified both interactive packages: native library 6,536,112 → 6,537,344 bytes, signed APK 9,556,436 → 9,560,532 bytes including alignment. The emulator and ARM64 builds used identical plans and DEX. No physical phone or Apple runtime was used.

## SDK and browser checks

From the SDK root, with `sample` set as above:

```sh
cargo test --locked -p exact-text-android
cargo test --locked -p exact-text-android --release
python3 "$sample/catalog.py"
RUSTFLAGS='--cfg exact_native --cfg exact_android_canvas --cfg exact_tier2_text --cfg exact_typography' \
  cargo test --locked -p exact-android --features tier2-text,press,inline-text \
  --test custom_fonts --test text_selection --test text_fit --test tier2_text
```

The two extended tests fail on the base implementation: a 200 run resolves to 400, and the bridge receives 400 for italic serif 300. The independent [bridge test](catalog.rs) first fails at 600 → 700 on the base. It checks 2,916 combinations of request order, weight, size, font and host response, including a shared file, echoed names, empty keys and empty runs. It checks the metrics for the resolved run, cache reuse and face count across resets. The engine also measures a separate default strut. All six shaper tests and all 13 hybrid tests above pass on the change. Omitting native configuration breaks the press test on both revisions; omitting `inline-text` with native configuration breaks the last-run measurement test on both.

For the web control, build the four variants as `weights`, `normal`, `italic` and `normal-italic` under a common output directory. This needs Exact's web prerequisites, Node and Playwright browsers. Set `CHROME` to use an installed Chrome.

```sh
export EXACT_ROOT="$PWD"
sites=$(mktemp -d)
mkdir "$sites/app"
cp "$sample/app.json" "$sites/app/"
for name in weights normal italic normal-italic; do
  case "$name" in
    weights) cp "$sample/app.contract" "$sites/app/app.contract" ;;
    normal-italic) sed 's/ overflow-wrap="anywhere"//' "$sample/italic.contract" > "$sites/app/app.contract" ;;
    *) cp "$sample/$name.contract" "$sites/app/app.contract" ;;
  esac
  (cd "$sites/app" && "$EXACT_ROOT/target/debug/exact" --static-web build . --out "$sites/$name" --json)
done
(cd "$sites" && node "$sample/web.mjs")
```

[Chrome 159, Firefox 159 and WebKit 27.2](web-weights.jsonl) returned all requested weights and slants in 36 states, including both taps. These are computed styles. The screen measurements above come from Android.
