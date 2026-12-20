#!/usr/bin/env bash
# Emülatörde: APK'yı kur → aç → 30 sn bekle → ekran görüntüsü + logcat + süreç durumu topla.
set -x
mkdir -p smoke
APK=$(ls wicktime-*.apk | head -1)
adb wait-for-device
adb install -r "$APK" 2>&1 | tee smoke/install.txt
adb logcat -c
adb shell am start -W -n net.fksec.wicktime/.MainActivity 2>&1 | tee smoke/start.txt
for t in 5 15 30; do
  sleep $(( t == 5 ? 5 : 10 ))
  [ $t -eq 15 ] && sleep 5
  adb exec-out screencap -p > "smoke/shot_${t}s.png" || true
  { echo "t=${t}s pid=$(adb shell pidof net.fksec.wicktime || echo NONE)"; } >> smoke/status.txt
done
adb shell dumpsys activity activities | grep -E "ResumedActivity" >> smoke/status.txt || true
# 2. aşama: izin verilmiş halde yeniden aç → ana ekran
adb shell pm grant net.fksec.wicktime android.permission.POST_NOTIFICATIONS || true
adb shell am force-stop net.fksec.wicktime
adb shell am start -W -n net.fksec.wicktime/.MainActivity >> smoke/start.txt 2>&1
sleep 12
adb exec-out screencap -p > smoke/shot_main.png || true
echo "after-grant pid=$(adb shell pidof net.fksec.wicktime || echo NONE)" >> smoke/status.txt
adb logcat -d -v threadtime > smoke/logcat.txt
grep -E "FATAL EXCEPTION|AndroidRuntime|ReactNativeJS|ReactNative|SoLoader|Expo|SessionBridge|seans|Error|Exception" smoke/logcat.txt | grep -v "^--------- beginning" | head -400 > smoke/errors.txt || true
cat smoke/status.txt
exit 0
