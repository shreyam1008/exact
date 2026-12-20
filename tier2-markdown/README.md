# A wrapping rule on one label changes how the next two are drawn

The only wrapping rule in [app.contract](app.contract) is on **Observation**. **Water level** and **North bank** should read the same with or without it. At [1435f61e5f](https://github.com/expo/exact/commit/1435f61e5f4dda33ec0783716fcff6a9ab8d5381), Android paints the Markdown punctuation when the rule is present. UI Automator reports the two words of each label without punctuation in both cases.

![The two Android builds differ by the wrap rule on Observation. The build with the rule shows asterisks and a hash in the other labels.](trigger.png)

## Replay on Android

Copy `app.contract` and `app.json` into an empty directory. With Exact's Android build prerequisites installed, run from the SDK root. Use the `base` and `patch` revisions in [observations.json](observations.json) to compare the same input.

```sh
app=/absolute/path/to/the/sample
out=$(mktemp -d)
sh android/hybrid/build.sh "$app" --core --profile host-dev --out "$out/reader.apk"
adb install -r "$out/reader.apk"
adb shell am start -S -W -n dev.exact.reading/exact.android.ExactActivity
adb shell uiautomator dump /sdcard/reading.xml
adb exec-out screencap -p > "$out/screen.png"
adb pull /sdcard/reading.xml "$out/reading.xml"
```

Use an ARM64 target for this command. Wait for all three labels before capturing the screen. Remove ` overflow-wrap="anywhere"` from the first label, rebuild and repeat. The first build reports `Tier-2 inline text promoted by overflow_wrap on plan node 1`. The second uses the ordinary text path. Moving the rule to **Water level** or replacing it with `text-wrap="balance"` on **Observation** also triggers the problem.

<details>
<summary>How the x86_64 emulator APKs were built</summary>

At these revisions the final `verify-hybrid` step expects ARM64. For the emulator, use a temporary copy of the builder with the x86_64 Rust target and NDK tools. Run this in place of the ARM64 build command above, then use the same `adb` commands. The source checkout stays unchanged.

```sh
export EXACT_ROOT="$PWD"
sed -e 's@^root=.*@root="$EXACT_ROOT"@' \
    -e 's/aarch64/x86_64/g; s/AARCH64/X86_64/g; s/arm64-v8a/x86_64/g' \
    -e '/^echo "\[6\/6\] Verifying staged APK/,$d' \
    android/hybrid/build.sh > "$out/x86.sh"
cat >> "$out/x86.sh" <<'SH'
"$build_tools/zipalign" -c -P 16 4 "$stage/signed.apk"
"$build_tools/apksigner" verify --verbose "$stage/signed.apk"
mv "$stage/signed.apk" "$out_apk"
SH
sh "$out/x86.sh" "$app" --core --profile host-dev --out "$out/reader.apk"
contract build "$app/app.contract" --target android -o "$out/app.plan"
unzip -p "$out/reader.apk" assets/app.plan | cmp - "$out/app.plan"
```

</details>

## Same input before and after the change

![On Android, Water level loses its four asterisks and the heading loses its hash.](fix.png)

The [patch](https://github.com/shreyam1008/exact/commit/a819d6679dbb1fca336c3d7c0935c9ea5c413761) keeps the wrapping rule. The visible heading went from 43 to 67 pixels high, measured from the first through the last nonwhite row. The **Water level** line now matches the plain words pixel for pixel, including the weight of “level”. Bold emphasis is still missing on this emulator.

| Android input | Before | After |
| --- | --- | --- |
| `anywhere` on Observation, `anywhere` on Water level, or `balance` on Observation | All three match the plain control with literal markers. | All three match the corrected image above. |
| Remove the wrapping rule | Both labels show the words. | Same pixels. |
| Plain text with markers or plain text without markers | Each shows its source literally. | Same pixels for each. |
| Change the note twice | Raw link destination and a single line for the heading and body. | Link label, separate lines, original pixels on return. |

For the interactive case, replace `app.contract` with [change.contract](change.contract), rebuild and tap **Change** twice. The heading and body should change together and then return to their starting values. The plain label should keep its asterisks. The Markdown link should display its label. The last line should be uppercase.

![The original Android screen shows Markdown punctuation and a link destination. The next two panels show the corrected note before and after a tap.](change.png)

## Static web control

Build the original three labels with `exact --static-web build "$app" --out "$out/web"` and open the resulting `index.html`. The wrapping rule is present in all three captures. The browsers already show the words and emphasis.

![Chrome, Firefox and WebKit display the two Markdown labels without the punctuation.](web.png)

## Desktop controls

At [1df4615c07](https://github.com/expo/exact/commit/1df4615c07746ab2bfdbee7ed59280eb332a5fd4), the Android failure still reproduced. Linux GTK and both CPU renderers showed the clean words with `anywhere` present. Each matched its own output with the wrapping rule removed and with the words supplied as plain text. Removing only `markup` exposed the markers as expected. The desktop heading and emphasis looked like ordinary text.

![Top row: Linux GTK, Linux CPU and Windows CPU preview all show the words. Bottom row: all three show the literal markers when markup is removed.](desktop.png)

These are 393 × 754 frames on Ubuntu 26.04.1. The panel shows the first 175 rows of each. GTK 4.22.4 ran on a headless Wayland display. The Windows preview exercised Exact’s CPU renderer at 96 dpi on Linux. It does not establish native Windows behavior. [Hashes of full RGB frames](desktop.json) matched across two runs per input and renderer.

<details>
<summary>Replay the desktop controls</summary>

Use `exact build linux` in the sample directory, then launch the printed app path on a 393 × 754 Wayland display. To reproduce the two CPU frames, run from the SDK root with `app` set to the directory containing `app.contract` and [desktop.rs](desktop.rs):

```sh
sdk=$PWD
work=$(mktemp -d)
cp "$app/desktop.rs" "$work/main.rs"
cat > "$work/Cargo.toml" <<TOML
[workspace]
[package]
name = "preview"
version = "0.1.0"
edition = "2024"
[[bin]]
name = "preview"
path = "main.rs"
[dependencies]
exact-linux = { path = "$sdk/host/linux" }
exact-plan = { path = "$sdk/plan" }
exact-windows = { path = "$sdk/host/windows" }
TOML
contract build "$app/app.contract" --target linux -o "$work/linux.plan"
contract build "$app/app.contract" --target windows -o "$work/windows.plan"
(cd "$work" && cargo run)
```

The output files are `linux.ppm` and `windows.ppm` under `$work`. Repeat with the wrapping rule removed, with both `markup` properties removed, and with both the properties and the Markdown markers removed.

</details>

## Capture conditions

Android 15 (API 35, AE3A.240806.019), x86_64 emulator, 1080 × 2340 at 440 dpi, font scale 1.0. Rust 1.100.1, Android NDK 27.1.12297006. The emulator builds used the same `host-dev` flow retargeted locally to x86_64. Each signed APK passed alignment and signature verification and contained the same `assets/app.plan` as a standalone Android compilation of that input. The standard ARM64 sample was built and verified separately. No physical device run.

The Android panels use equal crops from `adb exec-out screencap -p`, resized together. The browser panels show the first 214 CSS pixels of each page at 393 × 754. Headers are outside the crops. [Measurements and text from UI Automator](observations.json) cover three cold starts per Android case and build. Each Android pixel comparison uses the full width of the app from y = 105 through 1499, before resizing.
