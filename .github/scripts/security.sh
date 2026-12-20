#!/usr/bin/env bash
# Dynamic MASVS checks for Wicktime on an emulator. Output: sec/ (published to the 'security' branch).
set -u
PKG=net.fksec.wicktime
OUT=sec
mkdir -p $OUT
R() { echo "### $*" | tee -a $OUT/report.txt; }
log() { tee -a $OUT/report.txt; }

adb wait-for-device
R "install (genuine APK)"
adb install -r app.apk 2>&1 | log
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS 2>&1 | log
APPUID=$(adb shell pm list packages -U $PKG | sed 's/.*uid://' | tr -d '\r ')
echo "uid=$APPUID" | log

# ---------- MASVS-PLATFORM: exported surface as seen by another app (shell uid 2000, not root) ----------
R "PLATFORM-1: start non-exported AlarmActivity from another uid (expect: denied)"
adb shell am start -n $PKG/.bridge.AlarmActivity 2>&1 | log
R "PLATFORM-1: start non-exported AlarmService from another uid (expect: denied)"
adb shell am startservice -n $PKG/.bridge.AlarmService -a net.fksec.wicktime.RING 2>&1 | log
R "PLATFORM-1: explicit broadcast with a forged action to exported BootReceiver (expect: delivered)"
adb shell am broadcast -n $PKG/.bridge.BootReceiver -a com.attacker.ANY 2>&1 | log
R "PLATFORM-1: dumpsys exported components"
adb shell dumpsys package $PKG | grep -E "exported|Receiver|Service|Activity" | head -40 >> $OUT/report.txt

# ---------- MASVS-NETWORK / PRIVACY: traffic with calendar sync OFF (default) ----------
R "NETWORK: launch with default settings, observe 60 s (proxy log + per-uid netstats)"
adb logcat -c
: > $OUT/proxy.log.mark; date +%H:%M:%S > $OUT/proxy_start.txt
adb shell am start -W -n $PKG/.MainActivity 2>&1 | log
sleep 60
adb exec-out screencap -p > $OUT/01_launch.png
adb shell dumpsys netstats --poll >/dev/null 2>&1 || adb shell dumpsys netstats poll >/dev/null 2>&1 || true
adb shell dumpsys netstats detail > $OUT/netstats_full.txt 2>&1
grep -n "uid=$APPUID" -A4 $OUT/netstats_full.txt > $OUT/netstats_app.txt || echo "no netstats entries for uid=$APPUID" > $OUT/netstats_app.txt
cat $OUT/netstats_app.txt | head -20 | log

# ---------- root from here on (emulator google_apis image is userdebug) ----------
adb root >/dev/null 2>&1; sleep 4; adb wait-for-device

R "STORAGE: app private files"
adb shell ls -laR /data/data/$PKG 2>&1 | grep -vE "^\s*$" | head -80 >> $OUT/report.txt
adb shell "cat /data/data/$PKG/shared_prefs/seans_shared.xml" > $OUT/prefs_before.xml 2>&1
R "STORAGE: external storage footprint (expect none)"
adb shell ls -la /sdcard/Android/data/$PKG 2>&1 | log
R "STORAGE: keys in shared prefs (values truncated)"
grep -oE 'name="[^"]+"' $OUT/prefs_before.xml | sort -u | log

# ---------- MASVS-PLATFORM: deep link wicktime://mute-today from another app / browser ----------
R "PLATFORM-3: mutedUntil before deep link"
grep -o 'mutedUntil[^/]*' $OUT/prefs_before.xml | log; grep -o '&quot;mutedUntil&quot;:[0-9]*' $OUT/prefs_before.xml | log
R "PLATFORM-3: fire wicktime://mute-today as an external BROWSABLE VIEW intent"
adb shell am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d "wicktime://mute-today" 2>&1 | log
sleep 8
adb exec-out screencap -p > $OUT/02_after_deeplink.png
adb shell "cat /data/data/$PKG/shared_prefs/seans_shared.xml" > $OUT/prefs_after.xml 2>&1
R "PLATFORM-3: mutedUntil after deep link"
grep -o '&quot;mutedUntil&quot;:[0-9]*' $OUT/prefs_after.xml | log
R "PLATFORM-3: substring variant wicktime://x?y=mute-today"
adb shell am start -W -a android.intent.action.VIEW -d "wicktime://anything?x=mute-today" 2>&1 | log

# ---------- MASVS-RESILIENCE-2 / MASTG-TEST-0038: signing key ----------
R "RESILIENCE: update with an APK re-signed by the PUBLIC Expo template debug key (expect: INSTALL_FAILED_UPDATE_INCOMPATIBLE)"
adb install -r tampered.apk 2>&1 | log
adb shell dumpsys package $PKG | grep -E "versionName|lastUpdateTime|signatures" | head -5 | log
BASE=$(adb shell pm path $PKG | head -1 | sed 's/package://' | tr -d '\r')
adb pull "$BASE" installed.apk >/dev/null 2>&1 && (unzip -l installed.apk | grep TAMPERED || echo "marker not found") | log
adb shell "cat /data/data/$PKG/shared_prefs/seans_shared.xml" | grep -o '&quot;mutedUntil&quot;:[0-9]*' | sed 's/^/data kept after tampered update: /' | log
R "RESILIENCE: control — update with an APK signed by another random key (expect: INSTALL_FAILED_UPDATE_INCOMPATIBLE)"
adb install -r otherkey.apk 2>&1 | log

R "CODE: app logcat (ReactNativeJS / app tags)"
adb logcat -d | grep -E "ReactNativeJS|wicktime|AndroidRuntime|FATAL" | tail -60 > $OUT/logcat_app.txt
wc -l $OUT/logcat_app.txt | log
echo done
