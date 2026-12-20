# Wicktime

Forex market sessions, ICT killzones and economic-calendar alarms with home- and lock-screen widgets.
Published by **Trader Post** · contact: turkishtraders1337@gmail.com

*Türkçe özet aşağıda.*

- Session bar for Sydney, Tokyo, London, New York (each on its own city clock, DST included) and ICT killzones
- Alarms 60/30/15/5/1 min before a session, killzone or high-impact release; built-in or custom sounds; quiet hours; "mute today"
- Economic calendar (BLS, BEA, FOMC, ECB, BoE, BoJ, weekly jobless claims) **embedded in the app**
- Weekly-close warning, holiday / thin-liquidity days, DST notices, conflict warnings, morning brief, weekly summary
- Widgets (iOS WidgetKit + Live Activity, Android AppWidget + live countdown), Control Center / Quick Settings "mute today"
- English / Türkçe, 5 themes (ICT, Black, Dark, Red, White)

## Privacy

The app works fully offline. It has no account, analytics, ads or tracking SDKs, and stores everything on the device.
Calendar updates over the internet are **off by default**; when the user turns them on (after a consent dialog), the app
downloads `calendar.json` from GitHub Pages (`furkank1337/seans-calendar`) about every 6 hours. That request exposes the
device's IP address and basic device info to GitHub, nothing else.

## Build

```bash
npm ci
npm test && npm run typecheck
npx expo prebuild --platform android --clean   # native projects are generated, never committed
```

Release builds are signed only with the project's upload key (see `plugins/withReleaseSigning.js`); a release build
without the key fails instead of falling back to the template's public debug key. CI (`.github/workflows/android.yml`)
builds the signed APK and the Play AAB from two repository secrets:

| Secret | Value |
|---|---|
| `WICKTIME_UPLOAD_KEYSTORE_B64` | base64 of the PKCS12 upload keystore (alias `upload`) |
| `WICKTIME_UPLOAD_KEYSTORE_PASSWORD` | its password |

The latest signed build is on the [`builds`](../../tree/builds) branch together with `SHA256SUMS` and the signer certificate digest.

## Security testing

`.github/workflows/security.yml` runs dynamic OWASP MASVS checks on an Android emulator: exported components, deep links,
per-app network traffic, on-device storage and an update signed with the public template key (must be rejected).

## Layout

```
src/engine   pure TypeScript: time zones, sessions, killzones, holidays, DST, alarm plan, widget snapshot (tested)
src/ui       screens, theme, motion, drawn icons
modules/session-bridge   native module: Swift (AlarmKit, WidgetKit, ActivityKit) + Kotlin (AlarmManager, AppWidget, QS tile)
targets/widget           iOS widget / Live Activity / Control extension
plugins/                 config plugins (release signing, no EmojiCompat)
pipeline/                calendar builder (the published one runs in furkank1337/seans-calendar)
```

## License

No license has been chosen yet: all rights reserved until a `LICENSE` file is added.

---

## Türkçe

Forex seansları, ICT killzone'ları ve ekonomik takvim alarmları; ana ekran ve kilit ekranı widget'ları. Yayıncı: **Trader Post**.

- Uygulama tamamen çevrimdışı çalışır; hesap, analitik, reklam ya da takip yoktur. Takvim uygulamanın içine gömülüdür.
- İnternetten takvim güncellemesi varsayılan olarak kapalıdır; kullanıcı izin verirse yaklaşık 6 saatte bir GitHub Pages'ten indirilir (IP adresi ve temel cihaz bilgisi GitHub'a gider).
- Release derlemeleri yalnızca projenin yükleme anahtarıyla imzalanır; anahtar repoda değil, GitHub secret'larında durur.
- Son imzalı APK ve Play için AAB `builds` dalındadır.
