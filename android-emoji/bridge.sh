#!/bin/bash
# Run the Tier2Shaper from a locally built sample on an otherwise unused emulator.
set -eu
apk=$(realpath "$1")
cd "$(dirname "$0")"
tools="$ANDROID_HOME/build-tools/${BUILD_TOOLS:-37.0.0}"
jar="${ANDROID_JAR:-$ANDROID_HOME/platforms/android-37.2/android.jar}"
adb="$ANDROID_HOME/platform-tools/adb"
pkg=dev.exact.clusterprobe
case "${ANDROID_SERIAL:?Select a disposable emulator}" in
    emulator-*) ;;
    *) exit 2 ;;
esac
if "$adb" shell pm path "$pkg" | grep -q '^package:'; then
    echo "Use an emulator without $pkg installed." >&2
    exit 1
fi
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
javac --release 17 -cp "$jar" -d "$out" ClusterProbe.java
"$tools/d8" --min-api 31 --lib "$jar" --output "$out" "$out/dev/exact/clusterprobe/ClusterProbe.class"
"$tools/aapt2" link --manifest AndroidManifest.xml -I "$jar" -o "$out/app.apk"
unzip -p "$apk" classes.dex > "$out/classes2.dex"
zip -jq "$out/app.apk" "$out/classes.dex" "$out/classes2.dex"
export PASS="$(openssl rand -hex 16)"
keytool -genkeypair -keystore "$out/probe.p12" -storepass:env PASS -alias probe \
    -keyalg RSA -validity 1 -dname "CN=Local Android test" >&2
"$tools/apksigner" sign --ks "$out/probe.p12" --ks-pass env:PASS "$out/app.apk"
"$adb" install "$out/app.apk" >&2
trap '"$adb" uninstall "$pkg" >&2; rm -rf "$out"' EXIT
"$adb" shell am instrument -w "$pkg/.ClusterProbe" > "$out/results"
cat "$out/results"
grep -q '^complete' "$out/results"
