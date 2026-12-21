<p align="center">
  <img src="docs/screenshots/icon.png" width="96" alt="Wicktime icon">
</p>

<h1 align="center">Wicktime</h1>

<p align="center">
  Forex market sessions, ICT killzones and economic-calendar alarms with home and lock screen widgets.<br>
  Offline-first Android &amp; iOS app and web app by <b>Trader Post</b>.
</p>

<p align="center">
  <a href="https://wicktime.today">wicktime.today</a> ·
  <a href="https://github.com/furkank1337/wicktime/releases/latest">Download</a> ·
  <a href="#english">English</a> ·
  <a href="#türkçe">Türkçe</a> ·
  <a href="LICENSE">MPL-2.0</a>
</p>

<p align="center"><img src="docs/screenshots/themes.jpg" alt="Wicktime in its five themes: Dark, ICT, Black, Red, White"></p>

---

## English

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Download and install](#download-and-install)
- [Privacy](#privacy)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Native layer](#native-layer)
- [Android permissions](#android-permissions)
- [Economic calendar pipeline](#economic-calendar-pipeline)
- [Build from source](#build-from-source)
- [Release signing and CI](#release-signing-and-ci)
- [Testing](#testing)
- [Security](#security)
- [Known limitations](#known-limitations)
- [License](#license)

### What it does

**Sessions and killzones**
- 24-hour session bar for **Sydney, Tokyo, London and New York**. Each session follows its own city's clock, so daylight-saving changes in the US, UK and Australia move it automatically.
- **ICT killzones** (New York time, same windows as the *ICT Killzones & Pivots [TFO]* TradingView indicator): Asia 20:00–00:00, London 02:00–05:00, NY AM 09:30–11:00, NY Lunch 12:00–13:00, NY PM 13:30–16:00, plus the London, AM and PM **Silver Bullet** windows.
- The active session and killzone are highlighted with a live "now" line, progress bars, countdowns and the current overlap (e.g. London + New York).
- The forex week is respected: closed from Friday 17:00 to Sunday 17:00 New York time, with a weekly-open countdown.
- Display times in device time, New York or UTC; 12 or 24-hour clock.

**Alarms**
- Alarms 60, 30, 15, 5 or 1 minute before, or at the start of, any session, killzone or economic release.
- Four built-in sounds (Chime, Pulse, Rise, Bell), the system alarm sound, or your own mp3/m4a/wav (up to 15 MB).
- Rings like an alarm clock: full-screen alarm on the lock screen on Android, AlarmKit on iOS 26 (rings in Silent mode and Focus).
- **Quiet hours** (default 00:30–07:00), **Mute today** from the app, the Android Quick Settings tile or the iOS Control Center / Action button.
- **Weekly-close warning** before Friday 17:00 New York (2 h / 1 h / 30 / 15 / 5 min).
- **Morning brief** on weekdays: today's releases, session opens and holidays in one notification.
- **Conflict warnings** when a high-impact release falls inside a killzone or within 15 minutes of a session open.
- **DST notices** when the US, UK or Australia changes clocks and the London–New York gap shifts.

**Economic calendar**
- Built into the app, so it works fully offline. The current build covers releases through **22 December 2027**.
- USD CPI, Non-Farm Payrolls, GDP (advance = high impact, revisions = medium), PCE / Personal Income, Trade Balance, weekly Initial Jobless Claims, and the FOMC, ECB, BoE and BoJ rate decisions (BoJ has no fixed time and is marked approximate).
- NYSE and UK holidays, early closes and Christmas–New Year thin liquidity are calculated by rule.
- Optional online updates (off by default, consent dialog first). See [Privacy](#privacy).

**Screens**
- **Today**: clock, session bar, what is open now, what is next, conflicts, holidays, DST notices.
- **Calendar**: filter by impact and currency, countdown to each release.
- **Week**: summary counters, day-by-day releases, holidays and conflicts.
- **Alarms** and **Settings**.

**Widgets and system integration**
- iOS: Home Screen widgets (small, medium) and Lock Screen widgets (inline, circular, rectangular), a Live Activity / Dynamic Island countdown before killzones and high-impact releases, and a "Mute today" control (iOS 18).
- Android: resizable home-screen widget with the session bar and a live countdown, a live countdown notification, and a "Mute today" Quick Settings tile.

**Personalisation**
- English and Türkçe (English by default). App, notifications, widgets and the tile all follow the chosen language.
- Five themes: **Dark, ICT, Black, Red, White**. Widgets and the Live Activity use the theme colours.
- Animated intro, screen transitions and count-up numbers; all motion is turned off when the system "Reduce motion" setting is on.
- Monochrome drawn icons, no emoji.

### Screenshots

| Today | Calendar | Week | Settings | Türkçe |
|---|---|---|---|---|
| <img src="docs/screenshots/today-dark.jpg" width="160"> | <img src="docs/screenshots/calendar.jpg" width="160"> | <img src="docs/screenshots/week.jpg" width="160"> | <img src="docs/screenshots/settings.jpg" width="160"> | <img src="docs/screenshots/today-tr.jpg" width="160"> |

### Download and install

**Android 7.0 or newer:** download the APK from [Releases](https://github.com/furkank1337/wicktime/releases/latest) and open it. Android will ask you to allow installs from your browser or file manager.

Before installing, you can check that the file is genuine:

```bash
sha256sum wicktime-*.apk          # must match SHA256SUMS in the release
apksigner verify --print-certs wicktime-*.apk
# signer certificate SHA-256 must be:
# aa4a2ff8257aa631d23b782a3929287f669db0f5c0f8d930bd9c7b1501c2005e   (CN=Trader Post)
```

Builds made before v1.4.0 (Seans / Sessora / early Wicktime test APKs) were signed with a different key. Uninstall them first; Android will not install v1.4.0 over them.

**iOS:** not published yet.

**Web:** open [wicktime.today](https://wicktime.today) in any browser. It is the same app built for the web, and it can be installed from the browser menu (Install app / Add to Home Screen). See [Web app](#web-app).

### Web app

`wicktime.today` runs the same code as the phone apps (react-native-web), so sessions, killzones, the calendar, the week view, alarms, themes and both languages behave the same.

- **Desktop layout:** on windows 960 px and wider the tabs move to a bar at the top and the cards fill the screen in two or three columns (`src/ui/layout.tsx`); narrower windows and phones keep the bottom tab bar. Theme backgrounds have landscape versions for wide windows.
- **Get the app** (top right) opens a download screen with the Android button, a QR code, install steps and how to check the APK signature. [wicktime.today/download](https://wicktime.today/download/) is a short link that goes straight to the latest GitHub release.
- Settings are saved in the browser (`localStorage`). No cookies, no analytics, nothing loaded from other sites; a Content-Security-Policy allows the site's own files plus the optional calendar download only.
- **Alarms ring while Wicktime is open in a tab or installed as an app:** full-screen alarm with sound, and a system notification if you allow notifications. A static site has no push server, so nothing can ring while the browser is fully closed; use the Android app for that.
- Built-in sounds only (custom sounds, widgets, Live Activities and the Mute today tile are native-only).
- Works offline after the first visit (service worker). The built-in calendar is refreshed on every deploy; the site is rebuilt daily after the calendar pipeline runs.
- Deployed by `.github/workflows/web.yml` to GitHub Pages (Settings → Pages → Source: **GitHub Actions**, custom domain `wicktime.today`). `.github/scripts/check_web.py` fails the build on broken links, external scripts or a missing CSP.
- Privacy policy: [wicktime.today/privacy](https://wicktime.today/privacy/) (also linked from Settings → About).

### Privacy

- No account, no analytics, no ads, no tracking SDKs. Settings, the calendar and custom sounds stay on the device.
- The app makes **no network requests** by default. This is checked in CI on an emulator with per-app traffic counters.
- **Auto-update calendar** is optional. When you turn it on, a dialog explains what happens: the app downloads `calendar.json` from GitHub Pages about every 6 hours (conditional request, so an unchanged file is not downloaded again). GitHub, whose servers may be outside your country, sees your IP address and basic device info (operating system, app version). Nothing you type, no location, no contacts.
- Contact: turkishtraders1337@gmail.com

### Architecture

```
                    ┌────────────────────────────── src/engine (pure TypeScript, unit-tested) ─────────────────────────────┐
 settings ─────────▶│ tz.ts        embedded DST rules for NY, London, Berlin, Sydney, Tokyo, Istanbul, UTC                 │
 calendar events ──▶│ timeline.ts  session / killzone instances, clipped to the forex week                                  │
                    │ holidays.ts  NYSE + UK holidays, early closes, thin liquidity      dst.ts  clock-change notices       │
                    │ insights.ts  conflicts, morning brief                              i18n.ts engine strings (EN/TR)     │
                    │ planner.ts   ──▶ PlanItem[]  (alarms, notifications, live countdowns; quiet hours, mute, caps)        │
                    │ snapshot.ts  ──▶ widget snapshot JSON (UTC seconds, theme colours, localized strings)                │
                    └───────────────────────────────┬───────────────────────────────────────────────┬─────────────────────┘
                                                    │                                               │
                                  src/state/orchestrator.ts  (on launch, foreground, settings change, ~6 h background task)
                                                    │                                               │
                                     Bridge.schedule(plan)                             Bridge.setWidgetSnapshot(json)
                                                    ▼                                               ▼
                         ┌──────────── modules/session-bridge (native) ────────────┐    App Group (iOS) / SharedPreferences (Android)
                         │ iOS:     AlarmKit (26+) or time-sensitive notifications │                     │
                         │ Android: AlarmManager.setAlarmClock → AlarmService      │                     ▼
                         │          (foreground service, alarm audio stream,       │      WidgetKit · Live Activity · Control (iOS)
                         │           full-screen AlarmActivity)                    │      AppWidget · QS tile · live notification (Android)
                         └─────────────────────────────────────────────────────────┘
```

- **One source of truth.** All time-zone, session, holiday and DST logic lives once, in the TypeScript engine. The native widgets never compute sessions; they compare pre-computed UTC ranges in the snapshot with "now" and draw. The same logic is not re-implemented in Swift and Kotlin.
- **Time zones without a library.** DST rules are embedded and checked hour by hour against the platform's ICU data for 2024–2032 in the test suite. The device zone comes from the system offset.
- **Planner.** `buildPlan()` turns settings, sessions, killzones and calendar events into a flat list of alarms and notifications. It applies quiet hours, "mute today", the iOS 64-pending-notification limit and merges alarms that fall in the same minute. When the plan runs out, a "please open the app" reminder is scheduled.
- **State.** A small store (`useSyncExternalStore`) persists settings and the calendar cache through the native bridge. The orchestrator re-plans on launch, on returning to the foreground, 0.7 s after any settings change and roughly every 6 hours in the background (`expo-background-task`).
- **UI.** Custom tab shell, theme system (`useTheme` / `useStyles`), a motion layer built only on React Native `Animated`, and icons drawn with Views. No UI or icon library.
- **Config plugins.** `withReleaseSigning` (release builds use the upload key only, fail-closed) and `withoutEmojiCompat` (removes androidx EmojiCompat so the app never pulls an emoji font at start-up).

### Project structure

```
src/
  engine/          pure TS engine (see above) + tests in test/
  state/           store, orchestrator, background task, opt-in calendar sync
  ui/              screens (Today, Calendar, Week, Alarms, Settings), theme, motion, intro, icons, session bar
  i18n/            English and Turkish UI strings
  data/            embedded calendar (calendar.seed.json, refreshed at build time)
modules/session-bridge/
  ios/             Swift: alarms (AlarmKit / UNNotification), sounds, shared store, Live Activity controller
  android/         Kotlin: AlarmManager scheduler, alarm service + activity, notifications, widget, QS tile, sounds
targets/widget/    iOS widget extension: widgets, Live Activity, "Mute today" control
plugins/           Expo config plugins (release signing, EmojiCompat removal)
pipeline/          calendar builder and its tests (the published calendar runs in furkank1337/seans-calendar)
scripts/           generators for icons, alarm sounds and theme backgrounds
assets/            icon, sounds, theme backgrounds
.github/           CI: tests, signed release, emulator smoke test, MASVS security test
```

### Native layer

| | iOS | Android |
|---|---|---|
| Alarm | AlarmKit on iOS 26+ (rings in Silent mode and Focus); time-sensitive notifications on older versions | `AlarmManager.setAlarmClock` → foreground `AlarmService` (type `systemExempted`) playing on the alarm stream, full-screen `AlarmActivity` on the lock screen, insistent-notification fallback |
| Custom sounds | converted to CAF, first 29 s (iOS notification sound limit) | copied into app storage, validated as audio, max 15 MB |
| Widgets | WidgetKit (Canvas session bar, `Text(.timer)` countdown) | `AppWidgetProvider`, bitmap session bar, `Chronometer` countdown |
| Live countdown | ActivityKit Live Activity / Dynamic Island | ongoing countdown notification (Live Update on Android 16) |
| Mute today | Control widget (iOS 18) + App Intent | Quick Settings tile |
| After reboot | system keeps scheduled notifications | `BootReceiver` restores the plan |

### Android permissions

| Permission | Why |
|---|---|
| `POST_NOTIFICATIONS` | alarms and notifications |
| `USE_EXACT_ALARM` (`SCHEDULE_EXACT_ALARM` on Android ≤ 12) | alarms must ring at the exact minute |
| `USE_FULL_SCREEN_INTENT` | full-screen alarm on the lock screen |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SYSTEM_EXEMPTED` | keep the alarm sound playing until it is stopped |
| `RECEIVE_BOOT_COMPLETED` | restore alarms after a reboot |
| `WAKE_LOCK`, `VIBRATE` | wake the device and vibrate when an alarm rings |
| `INTERNET`, `ACCESS_NETWORK_STATE` | only used if the user turns on calendar auto-update |
| `POST_PROMOTED_NOTIFICATIONS` | live countdown as a Live Update on Android 16 |

Storage and "draw over other apps" permissions that the Expo template adds by default are removed.

### Economic calendar pipeline

The calendar is built by a separate public repository, [`seans-calendar`](https://github.com/furkank1337/seans-calendar), with Python's standard library only:

1. Once a day (21:40 UTC) GitHub Actions downloads the official **BLS** and **BEA** iCal feeds with a contactable bot identity.
2. Central-bank decisions (FOMC, ECB, BoE, BoJ) come from a hand-maintained file copied from the banks' own schedules; weekly jobless claims are generated by rule (holiday-aware).
3. If a source fails or has no future dates yet, the previous publication or dates copied from the official pages are used; publishing is refused if fewer than 10 future high-impact events remain.
4. `calendar.json` is published to GitHub Pages **only when the events change**, so the ETag stays the same and phones that opted in download nothing new.
5. Every app build embeds the newest published calendar (`src/data/calendar.seed.json`).

### Build from source

Requirements: Node 22.13+ (24 recommended), JDK 17, Android SDK; Xcode 26 for iOS.

```bash
npm ci
npm test && npm run typecheck
npx expo prebuild --platform android --clean     # android/ and ios/ are generated, never committed
cd android && ./gradlew assembleDebug
```

The app needs a development build; it does not run in Expo Go (native module, widgets and alarms).

### Release signing and CI

`.github/workflows/android.yml`:

1. runs the TypeScript and pipeline tests on every push and pull request;
2. on `main`, builds the release **APK** (direct install) and **AAB** (Google Play) signed with the Trader Post upload key, taken from two repository secrets (`WICKTIME_UPLOAD_KEYSTORE_B64`, `WICKTIME_UPLOAD_KEYSTORE_PASSWORD`);
3. verifies the signature and fails if the signer is the public template debug key or if the APK and AAB signers differ;
4. publishes the latest build to the [`builds`](https://github.com/furkank1337/wicktime/tree/builds) branch with `SHA256SUMS`;
5. on a `v*` tag, or a manual run with **publish**, creates the GitHub Release `v<version>` with the APK and checksums.

A release build without the key stops with an error; it never falls back to the template's debug key.

### Testing

- **Unit tests** (`npm test`): 23 engine tests (time zones checked against ICU hour by hour for 2024–2032, 2027 US/UK holidays, asymmetric March DST window, weekend clipping, quiet hours, mute, iOS notification cap, alarm merging, English/Turkish strings, opt-in sync) and 10 calendar pipeline tests with fixtures in the real BLS/BEA feed formats.
- **Emulator smoke test**: installs the signed APK on Android 15, starts it, checks for crashes and takes screenshots.
- **Security test** (`.github/workflows/security.yml`): dynamic OWASP MASVS checks; see below.

### Security

The Android build was tested against **OWASP MASVS v2** with static analysis of the APK and dynamic tests on an emulator:
- non-exported components (alarm activity, service, receiver) cannot be started by other apps;
- an update signed with the public template key is rejected (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`);
- no network traffic with default settings (per-app counters);
- data stays in the app's private directory; nothing on external storage; no secrets in the APK or the git history;
- cleartext traffic disabled, user-added CAs not trusted, all `PendingIntent`s immutable and explicit, no WebView in use, OTA updates disabled.

Please report security issues privately to turkishtraders1337@gmail.com.

### Known limitations

- The iOS app has not been compiled or tested yet (no macOS build in CI). Expect small fixes on the first iOS build.
- iOS starts a Live Activity only while the app is in the foreground (starting it from the background needs push-to-start).
- Android phones have no lock-screen widgets; the live countdown notification is shown on the lock screen instead.
- Some iOS 26.x versions may play the default sound for custom AlarmKit sounds; built-in sounds are the safest choice.
- Holidays are rule-based; extraordinary closures are not included. BoJ times are approximate.
- Not investment advice.

### License

Copyright © 2026 Trader Post.

Wicktime is licensed under the **Mozilla Public License 2.0**, see [`LICENSE`](LICENSE). You may use, modify and redistribute the code, including in larger works under other licenses; files you modify must stay available under the MPL-2.0. The license does not grant rights to the Wicktime name or logo.

---

## Türkçe

- [Ne yapar](#ne-yapar)
- [Kurulum](#kurulum)
- [Gizlilik](#gizlilik)
- [Mimari](#mimari)
- [Proje yapısı](#proje-yapısı)
- [Native katman](#native-katman)
- [Android izinleri](#android-izinleri)
- [Ekonomik takvim hattı](#ekonomik-takvim-hattı)
- [Kaynaktan derleme](#kaynaktan-derleme)
- [Release imzası ve CI](#release-imzası-ve-ci)
- [Testler](#testler)
- [Güvenlik](#güvenlik)
- [Bilinen sınırlar](#bilinen-sınırlar)
- [Lisans](#lisans)

### Ne yapar

**Seanslar ve killzone'lar**
- **Sydney, Tokyo, Londra ve New York** için 24 saatlik seans barı. Her seans kendi şehrinin saatine bağlı; ABD, İngiltere ve Avustralya'daki yaz/kış saati geçişlerinde kendiliğinden kayar.
- **ICT killzone'ları** (New York saati, TradingView'deki *ICT Killzones & Pivots [TFO]* indikatörüyle aynı aralıklar): Asia 20:00–00:00, London 02:00–05:00, NY AM 09:30–11:00, NY Lunch 12:00–13:00, NY PM 13:30–16:00 ve London, AM, PM **Silver Bullet** pencereleri.
- Aktif seans ve killzone, canlı "şimdi" çizgisi, ilerleme çubukları, geri sayım ve o anki çakışmayla (ör. Londra + New York) gösterilir.
- Forex haftasına uyar: Cuma 17:00'dan Pazar 17:00'a (New York) kapalı, haftalık açılışa geri sayım.
- Saatler cihaz saatiyle, New York ya da UTC olarak gösterilebilir; 12 veya 24 saat.

**Alarmlar**
- Herhangi bir seans, killzone ya da ekonomik veriden 60, 30, 15, 5, 1 dakika önce veya başladığı anda alarm.
- Dört hazır ses (Chime, Pulse, Rise, Bell), sistem alarm sesi ya da kendi mp3/m4a/wav dosyan (en fazla 15 MB).
- Çalar saat gibi çalar: Android'de kilit ekranında tam ekran alarm, iOS 26'da AlarmKit (sessiz modda ve Odak'ta da çalar).
- **Uyku saatleri** (varsayılan 00:30–07:00), uygulamadan, Android Hızlı Ayarlar kutucuğundan ya da iOS Denetim Merkezi / Eylem düğmesinden **Bugünü sustur**.
- Cuma 17:00 New York kapanışından önce **haftalık kapanış uyarısı** (2 sa / 1 sa / 30 / 15 / 5 dk).
- Hafta içi **sabah özeti**: günün verileri, seans açılışları ve tatiller tek bildirimde.
- Yüksek etkili bir veri killzone içine ya da seans açılışına 15 dakikadan yakın düşerse **çakışma uyarısı**.
- ABD, İngiltere ya da Avustralya saat değiştirdiğinde ve Londra–New York farkı kaydığında **DST bildirimi**.

**Ekonomik takvim**
- Uygulamanın içine gömülü, tamamen çevrimdışı çalışır. Bu sürüm **22 Aralık 2027**'ye kadarki açıklamaları içeriyor.
- ABD CPI, Tarım Dışı İstihdam (NFP), GSYH (öncü = yüksek etki, revizyonlar = orta), PCE / Kişisel Gelir, Dış Ticaret Dengesi, haftalık İşsizlik Başvuruları ve FOMC, ECB, BoE, BoJ faiz kararları (BoJ sabit saat vermediği için yaklaşık işaretli).
- NYSE ve İngiltere tatilleri, erken kapanışlar ve Noel–Yılbaşı düşük likidite dönemi kurallarla hesaplanır.
- İsteğe bağlı internetten güncelleme (varsayılan kapalı, önce izin penceresi çıkar). Bkz. [Gizlilik](#gizlilik).

**Ekranlar**
- **Bugün**: saat, seans barı, şu an açık olanlar, sıradakiler, çakışmalar, tatiller, DST bildirimleri.
- **Takvim**: etki ve para birimine göre filtre, her veriye geri sayım.
- **Hafta**: özet sayaçlar, gün gün veriler, tatiller ve çakışmalar.
- **Alarmlar** ve **Ayarlar**.

**Widget'lar ve sistem entegrasyonu**
- iOS: ana ekran widget'ları (küçük, orta), kilit ekranı widget'ları (satır içi, dairesel, dikdörtgen), killzone ve yüksek etkili verilerden önce Live Activity / Dynamic Island geri sayımı, "Bugünü sustur" kontrolü (iOS 18).
- Android: seans barı ve canlı geri sayımlı, boyutlandırılabilir ana ekran widget'ı, canlı geri sayım bildirimi ve "Bugünü sustur" Hızlı Ayarlar kutucuğu.

**Kişiselleştirme**
- English ve Türkçe (varsayılan English). Uygulama, bildirimler, widget'lar ve kutucuk seçilen dili kullanır.
- Beş tema: **Dark, ICT, Siyah, Kırmızı, Beyaz**. Widget'lar ve Live Activity tema renklerini kullanır.
- Açılış animasyonu, ekran geçişleri ve sayan rakamlar; sistemde "Hareketi azalt" açıksa tüm animasyonlar kapanır.
- Tek renk, çizilmiş ikonlar; emoji yok.

### Kurulum

**Android 7.0 ve üstü:** APK'yı [Releases](https://github.com/furkank1337/wicktime/releases/latest) sayfasından indirip aç. Android, tarayıcıdan ya da dosya yöneticisinden kuruluma izin vermeni isteyecek.

Kurmadan önce dosyanın gerçek olduğunu kontrol edebilirsin:

```bash
sha256sum wicktime-*.apk          # sürümdeki SHA256SUMS ile aynı olmalı
apksigner verify --print-certs wicktime-*.apk
# imzalayan sertifikanın SHA-256 değeri:
# aa4a2ff8257aa631d23b782a3929287f669db0f5c0f8d930bd9c7b1501c2005e   (CN=Trader Post)
```

v1.4.0'dan önceki derlemeler (Seans / Sessora / ilk Wicktime test APK'ları) farklı bir anahtarla imzalıydı. Önce onları kaldır; Android v1.4.0'ı üstlerine kurmaz.

**iOS:** henüz yayınlanmadı.

**Web:** [wicktime.today](https://wicktime.today) adresini herhangi bir tarayıcıda aç. Aynı uygulamanın web için derlenmiş hali; tarayıcı menüsünden uygulama olarak yüklenebilir (Uygulamayı yükle / Ana ekrana ekle). Ayrıntılar: [Web uygulaması](#web-uygulaması).

### Web uygulaması

`wicktime.today` telefon uygulamalarıyla aynı kodu çalıştırır (react-native-web); seanslar, killzone'lar, takvim, hafta görünümü, alarmlar, temalar ve iki dil aynı şekilde çalışır.

- **Masaüstü düzeni:** 960 px ve daha geniş pencerelerde sekmeler üstte bir çubuğa taşınır, kartlar ekranı iki ya da üç sütunla doldurur (`src/ui/layout.tsx`); dar pencere ve telefonda alttaki sekme çubuğu kalır. Tema arka planlarının geniş ekran için yatay sürümleri var.
- Sağ üstteki **Uygulamayı indir** indirme ekranını açar: Android düğmesi, QR kod, kurulum adımları ve APK imzasının nasıl doğrulanacağı. [wicktime.today/download](https://wicktime.today/download/) doğrudan son GitHub sürümüne giden kısa bağlantıdır.
- Ayarlar tarayıcıda saklanır (`localStorage`). Çerez yok, analiz yok, başka sitelerden bir şey yüklenmez; Content-Security-Policy yalnızca sitenin kendi dosyalarına ve isteğe bağlı takvim indirmesine izin verir.
- **Alarmlar, Wicktime bir sekmede açıkken ya da uygulama olarak yüklüyken çalar:** sesli tam ekran alarm ve izin verirsen sistem bildirimi. Statik bir sitede bildirim gönderen sunucu olmadığı için tarayıcı tamamen kapalıyken alarm çalamaz; bunun için Android uygulamasını kullan.
- Yalnızca hazır sesler var (özel ses, widget, Live Activity ve "Bugünü sustur" kutucuğu sadece telefon uygulamalarında).
- İlk ziyaretten sonra çevrimdışı da açılır (service worker). Gömülü takvim her yayında yenilenir; site, takvim hattı çalıştıktan sonra her gün yeniden derlenir.
- `.github/workflows/web.yml` ile GitHub Pages'e yayınlanır (Settings → Pages → Source: **GitHub Actions**, özel alan adı `wicktime.today`). `.github/scripts/check_web.py` kırık bağlantı, dış script ya da eksik CSP olursa derlemeyi durdurur.
- Gizlilik politikası: [wicktime.today/tr/gizlilik](https://wicktime.today/tr/gizlilik/) (Ayarlar → Hakkında'dan da açılır).

### Gizlilik

- Hesap, analitik, reklam ya da takip SDK'sı yok. Ayarlar, takvim ve özel sesler cihazda kalır.
- Uygulama varsayılan ayarlarla **hiçbir ağ isteği yapmaz**. Bu, CI'da emülatörde uygulama bazlı trafik sayaçlarıyla kontrol ediliyor.
- **Takvimi otomatik güncelle** isteğe bağlıdır. Açtığında bir pencere ne olacağını anlatır: uygulama `calendar.json` dosyasını yaklaşık 6 saatte bir GitHub Pages'ten indirir (koşullu istek; dosya değişmediyse yeniden indirilmez). Sunucuları Türkiye dışında olabilen GitHub, IP adresini ve temel cihaz bilgisini (işletim sistemi, uygulama sürümü) görür. Yazdığın hiçbir şey, konum ya da rehber gönderilmez.
- İletişim: turkishtraders1337@gmail.com

### Mimari

Yukarıdaki [Architecture](#architecture) şeması geçerli. Özetle:

- **Tek doğruluk kaynağı.** Saat dilimi, seans, tatil ve DST mantığı yalnızca bir kez, TypeScript motorunda (`src/engine`) yazılı. Native widget'lar seans hesaplamaz; snapshot'taki önceden hesaplanmış UTC aralıklarını "şimdi" ile karşılaştırıp çizer. Aynı mantık Swift ve Kotlin'de tekrar yazılmadı.
- **Kütüphanesiz saat dilimleri.** DST kuralları gömülü; testlerde 2024–2032 arası her saat için platformun ICU verisiyle karşılaştırılıyor.
- **Planlayıcı.** `buildPlan()` ayarları, seansları, killzone'ları ve takvimi alarm/bildirim listesine çevirir; uyku saatlerini, "bugünü sustur"u, iOS'un 64 bekleyen bildirim sınırını uygular ve aynı dakikaya düşen alarmları birleştirir. Plan biterken "uygulamayı aç" hatırlatıcısı kurar.
- **Durum.** Küçük bir store (`useSyncExternalStore`) ayarları ve takvim önbelleğini native köprü üzerinden saklar. Orkestratör açılışta, ön plana dönüşte, ayar değişikliğinden 0,7 sn sonra ve arka planda yaklaşık 6 saatte bir yeniden plan yapar (`expo-background-task`).
- **Arayüz.** Kendi sekme yapısı, tema sistemi (`useTheme` / `useStyles`), yalnızca React Native `Animated` ile yazılmış hareket katmanı ve View'larla çizilmiş ikonlar. UI ya da ikon kütüphanesi yok.
- **Config plugin'leri.** `withReleaseSigning` (release derlemeleri yalnızca yükleme anahtarıyla, anahtar yoksa derleme durur) ve `withoutEmojiCompat` (androidx EmojiCompat'i kaldırır; uygulama açılışta emoji fontu indirmez).

### Proje yapısı

```
src/engine/        saf TS motoru + test/ altındaki testler
src/state/         store, orkestratör, arka plan görevi, isteğe bağlı takvim senkronu
src/ui/            ekranlar (Bugün, Takvim, Hafta, Alarmlar, Ayarlar), tema, animasyon, açılış, ikonlar, seans barı
src/i18n/          İngilizce ve Türkçe metinler
src/data/          gömülü takvim (derleme sırasında tazelenir)
modules/session-bridge/ios       Swift: alarmlar (AlarmKit / UNNotification), sesler, ortak depolama, Live Activity
modules/session-bridge/android   Kotlin: AlarmManager, alarm servisi ve ekranı, bildirimler, widget, Hızlı Ayarlar kutucuğu, sesler
targets/widget/    iOS widget uzantısı: widget'lar, Live Activity, "Bugünü sustur" kontrolü
plugins/           Expo config plugin'leri (release imzası, EmojiCompat kaldırma)
pipeline/          takvim üretici ve testleri (yayındaki takvim furkank1337/seans-calendar'da çalışır)
scripts/           ikon, alarm sesi ve tema arka planı üreticileri
.github/           CI: testler, imzalı release, emülatör testi, MASVS güvenlik testi
```

### Native katman

| | iOS | Android |
|---|---|---|
| Alarm | iOS 26+'da AlarmKit (sessiz modda ve Odak'ta çalar); eski sürümlerde zamana duyarlı bildirim | `AlarmManager.setAlarmClock` → alarm ses kanalında çalan ön plan servisi `AlarmService` (`systemExempted`), kilit ekranında tam ekran `AlarmActivity`, yedek olarak ısrarlı bildirim |
| Özel sesler | CAF'a çevrilir, ilk 29 sn (iOS bildirim sesi sınırı) | uygulama deposuna kopyalanır, ses dosyası olduğu doğrulanır, en fazla 15 MB |
| Widget'lar | WidgetKit (Canvas seans barı, `Text(.timer)` geri sayım) | `AppWidgetProvider`, bitmap seans barı, `Chronometer` geri sayım |
| Canlı geri sayım | ActivityKit Live Activity / Dynamic Island | süren geri sayım bildirimi (Android 16'da Live Update) |
| Bugünü sustur | Kontrol widget'ı (iOS 18) + App Intent | Hızlı Ayarlar kutucuğu |
| Yeniden başlatma | sistem planlanmış bildirimleri korur | `BootReceiver` planı geri yükler |

### Android izinleri

| İzin | Neden |
|---|---|
| `POST_NOTIFICATIONS` | alarmlar ve bildirimler |
| `USE_EXACT_ALARM` (Android ≤ 12'de `SCHEDULE_EXACT_ALARM`) | alarmlar tam dakikasında çalmalı |
| `USE_FULL_SCREEN_INTENT` | kilit ekranında tam ekran alarm |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_SYSTEM_EXEMPTED` | alarm sesi durdurulana kadar çalsın |
| `RECEIVE_BOOT_COMPLETED` | yeniden başlatmadan sonra alarmları geri kurmak |
| `WAKE_LOCK`, `VIBRATE` | alarm çalınca cihazı uyandırmak ve titretmek |
| `INTERNET`, `ACCESS_NETWORK_STATE` | yalnızca takvim otomatik güncellemesi açılırsa kullanılır |
| `POST_PROMOTED_NOTIFICATIONS` | Android 16'da canlı geri sayımı Live Update olarak göstermek |

Expo şablonunun varsayılan olarak eklediği depolama ve "diğer uygulamaların üstünde gösterme" izinleri kaldırıldı.

### Ekonomik takvim hattı

Takvimi ayrı ve herkese açık bir repo üretir: [`seans-calendar`](https://github.com/furkank1337/seans-calendar). Yalnızca Python standart kütüphanesi kullanılır.

1. GitHub Actions her gün 21:40 UTC'de resmi **BLS** ve **BEA** iCal takvimlerini, iletişim bilgisi içeren bir bot kimliğiyle indirir.
2. Merkez bankası kararları (FOMC, ECB, BoE, BoJ) bankaların kendi takvimlerinden kopyalanan bir dosyadan gelir; haftalık işsizlik başvuruları tatillere göre kaydırılarak kuralla üretilir.
3. Bir kaynak hata verirse ya da henüz ileri tarih içermiyorsa önceki yayın ya da resmi sayfalardan kopyalanan tarihler kullanılır; gelecekteki yüksek etkili olay sayısı 10'un altına düşerse yayın yapılmaz.
4. `calendar.json` GitHub Pages'e **yalnızca olaylar değiştiğinde** yayınlanır; ETag aynı kalır ve izin vermiş telefonlar yeni bir şey indirmez.
5. Her uygulama derlemesi en güncel yayınlanmış takvimi içine gömer (`src/data/calendar.seed.json`).

### Kaynaktan derleme

Gerekenler: Node 22.13+ (24 önerilir), JDK 17, Android SDK; iOS için Xcode 26.

```bash
npm ci
npm test && npm run typecheck
npx expo prebuild --platform android --clean     # android/ ve ios/ üretilir, repoya konmaz
cd android && ./gradlew assembleDebug
```

Uygulama development build gerektirir; Expo Go'da çalışmaz (native modül, widget'lar ve alarmlar).

### Release imzası ve CI

`.github/workflows/android.yml`:

1. her push ve pull request'te TypeScript ve takvim testlerini çalıştırır;
2. `main` dalında doğrudan kurulum için **APK** ve Google Play için **AAB** derler; ikisi de iki repo secret'ından (`WICKTIME_UPLOAD_KEYSTORE_B64`, `WICKTIME_UPLOAD_KEYSTORE_PASSWORD`) alınan Trader Post yükleme anahtarıyla imzalanır;
3. imzayı doğrular; imzalayan herkese açık şablon anahtarıysa ya da APK ve AAB farklı anahtarla imzalanmışsa başarısız olur;
4. son derlemeyi `SHA256SUMS` ile [`builds`](https://github.com/furkank1337/wicktime/tree/builds) dalına koyar;
5. `v*` etiketinde ya da **publish** seçilerek elle başlatılan çalıştırmada APK ve özetlerle `v<sürüm>` GitHub Release'ini oluşturur.

Anahtar olmadan release derlemesi hata verip durur; şablonun test anahtarına asla geri dönmez.

### Testler

- **Birim testleri** (`npm test`): 23 motor testi (2024–2032 arası saat dilimleri ICU ile saat saat, 2027 ABD/İngiltere tatilleri, Mart'taki asimetrik DST penceresi, hafta sonu kırpma, uyku saatleri, susturma, iOS bildirim sınırı, alarm birleştirme, İngilizce/Türkçe metinler, isteğe bağlı senkron) ve gerçek BLS/BEA formatındaki örneklerle 10 takvim hattı testi.
- **Emülatör testi**: imzalı APK'yı Android 15'e kurar, açar, çökme olup olmadığını kontrol eder ve ekran görüntüsü alır.
- **Güvenlik testi** (`.github/workflows/security.yml`): dinamik OWASP MASVS kontrolleri, aşağıda.

### Güvenlik

Android derlemesi **OWASP MASVS v2**'ye göre APK'nın statik analizi ve emülatörde dinamik testlerle sınandı:
- dışa kapalı bileşenler (alarm ekranı, servisi, alıcısı) başka uygulamalardan başlatılamıyor;
- herkese açık şablon anahtarıyla imzalanmış bir güncelleme reddediliyor (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`);
- varsayılan ayarlarla ağ trafiği yok (uygulama bazlı sayaçlar);
- veriler uygulamanın özel klasöründe; harici depolamada hiçbir şey yok; APK'da ve git geçmişinde gizli bilgi yok;
- şifresiz HTTP kapalı, kullanıcının eklediği sertifikalara güvenilmiyor, tüm `PendingIntent`'ler değiştirilemez ve doğrudan hedefli, WebView kullanılmıyor, uzaktan kod güncellemesi (OTA) kapalı.

Güvenlik açıklarını lütfen gizli olarak turkishtraders1337@gmail.com adresine bildir.

### Bilinen sınırlar

- iOS uygulaması henüz derlenmedi ve test edilmedi (CI'da macOS derlemesi yok). İlk iOS derlemesinde küçük düzeltmeler gerekebilir.
- iOS, Live Activity'yi yalnızca uygulama ön plandayken başlatabiliyor (arka planda başlatmak push-to-start gerektiriyor).
- Android telefonlarda kilit ekranı widget'ı yok; onun yerine kilit ekranında canlı geri sayım bildirimi görünür.
- Bazı iOS 26.x sürümleri AlarmKit'teki özel sesler yerine varsayılan sesi çalabilir; en güvenlisi hazır sesler.
- Tatiller kurallarla hesaplanır; olağanüstü kapanışlar dahil değil. BoJ saatleri yaklaşıktır.
- Yatırım tavsiyesi değildir.

### Lisans

Telif hakkı © 2026 Trader Post.

Wicktime **Mozilla Public License 2.0** ile lisanslanmıştır, bkz. [`LICENSE`](LICENSE). Kodu kullanabilir, değiştirebilir ve başka lisanslı daha büyük projelerin içinde de dağıtabilirsin; değiştirdiğin dosyalar MPL-2.0 altında açık kalmak zorundadır. Lisans, Wicktime adı ve logosu üzerinde hak vermez.
