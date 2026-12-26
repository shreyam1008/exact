#!/bin/sh
# Select a disposable emulator with ANDROID_SERIAL.
set -eu
cd "$(dirname "$0")"
tools="$ANDROID_HOME/build-tools/37.0.0"
jar="${ANDROID_JAR:-$ANDROID_HOME/platforms/android-37.2/android.jar}"
adb="$ANDROID_HOME/platform-tools/adb"
pkg=dev.exact.weightprobe
if "$adb" shell pm path "$pkg" | grep -q '^package:'; then
    echo "Choose an emulator without $pkg installed." >&2
    exit 1
fi
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
javac --release 17 -cp "$jar" -d "$out" Weights.java
"$tools/d8" --min-api 28 --lib "$jar" --output "$out" "$out/dev/exact/weightprobe/Weights.class"
"$tools/aapt2" link --manifest AndroidManifest.xml -I "$jar" -o "$out/app.apk"
zip -jq "$out/app.apk" "$out/classes.dex"
export PASS="$(openssl rand -hex 16)"
keytool -genkeypair -keystore "$out/probe.p12" -storepass:env PASS -alias probe \
    -keyalg RSA -validity 1 -dname "CN=Local Android test" >&2
"$tools/apksigner" sign --ks "$out/probe.p12" --ks-pass env:PASS "$out/app.apk"
"$adb" install "$out/app.apk" >&2
trap '"$adb" uninstall "$pkg" >&2; rm -rf "$out"' EXIT
"$adb" shell am instrument -w "$pkg/.Weights" > "$out/result"
grep -E '^(style|upright|italic),' "$out/result"
grep -q '^italic,900,' "$out/result"
