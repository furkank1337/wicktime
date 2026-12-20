#!/usr/bin/env bash
# Which component pulls data on launch? Full logcat around first launch + netstats tag breakdown.
set -u
PKG=net.fksec.wicktime
OUT=sec; mkdir -p $OUT
R() { echo "### $*" | tee -a $OUT/report.txt; }
log() { tee -a $OUT/report.txt; }
adb wait-for-device
adb install -r app.apk 2>&1 | log
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS
U=$(adb shell pm list packages -U $PKG | sed 's/.*uid://' | tr -d '\r ')
echo "uid=$U" | log
sleep 20
adb logcat -c
R "launch"
adb shell am start -W -n $PKG/.MainActivity 2>&1 | grep -E "Status|LaunchState" | log
sleep 45
adb logcat -d > $OUT/logcat_full.txt
R "font / emoji / download lines"
grep -iE "font|emoji|FontsProvider|DownloadManager|gstatic|fonts\.google" $OUT/logcat_full.txt | grep -v "Typeface" | head -60 | cut -c1-220 | log
R "netstats tags for uid"
adb shell dumpsys netstats --poll >/dev/null 2>&1
adb shell dumpsys netstats detail | grep -B1 -A2 "uid=$U " | grep -E "tag=|rb=" | head -20 | log
R "second launch after force-stop (cached?)"
adb shell am force-stop $PKG; sleep 2
B=$(adb shell dumpsys netstats detail | grep -A2 "uid=$U " | grep -oE "rb=[0-9]+" | head -1)
adb shell am start -W -n $PKG/.MainActivity >/dev/null 2>&1; sleep 30
adb shell dumpsys netstats --poll >/dev/null 2>&1
A=$(adb shell dumpsys netstats detail | grep -A2 "uid=$U " | grep -oE "rb=[0-9]+" | head -1)
echo "before=$B after=$A" | log
echo done
