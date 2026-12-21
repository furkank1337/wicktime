# Changelog

## Unreleased

**English**
- Web app at wicktime.today, built from the same code: settings saved in the browser, alarms with sound, full-screen alarm and system notifications while the tab or installed app is open, offline start, installable from the browser. Deployed to GitHub Pages by `.github/workflows/web.yml`.
- Privacy policy pages in English and Turkish at wicktime.today/privacy and /tr/gizlilik, linked from Settings → About.
- Desktop layout: on wide windows the tabs sit in a top bar and the cards fill the screen in two or three columns; theme backgrounds have landscape versions so they no longer stop half-way across the window.
- Get the app: a download screen (Android button, QR code, install steps, signature check) and the short link wicktime.today/download, which goes to the latest release.
- Dialogs (calendar-update consent, test alarm, sound deletion) now also work in the browser.
- Fixed: About showed v1.4.0 in the v1.5.0 build; a test now keeps the version in step with app.json.

**Türkçe**
- wicktime.today web uygulaması, aynı koddan: ayarlar tarayıcıda saklanır; sekme ya da yüklü uygulama açıkken sesli, tam ekran alarm ve sistem bildirimi; çevrimdışı açılış; tarayıcıdan yüklenebilir. `.github/workflows/web.yml` ile GitHub Pages'e yayınlanır.
- İngilizce ve Türkçe gizlilik politikası sayfaları: wicktime.today/privacy ve /tr/gizlilik; Ayarlar → Hakkında'dan açılır.
- Masaüstü düzeni: geniş pencerede sekmeler üst çubukta, kartlar ekranı iki ya da üç sütunla dolduruyor; tema arka planlarının yatay sürümleri var, artık pencerenin yarısında kesilmiyor.
- Uygulamayı indir: indirme ekranı (Android düğmesi, QR kod, kurulum adımları, imza doğrulama) ve son sürüme giden kısa bağlantı wicktime.today/download.
- Onay pencereleri (takvim güncelleme izni, test alarmı, ses silme) artık tarayıcıda da çalışıyor.
- Düzeltildi: v1.5.0 derlemesinde Hakkında bölümü v1.4.0 gösteriyordu; artık bir test sürümü app.json ile eşit tutuyor.

## v1.5.0 — 2026-12-20

**English**
- Killzones now follow the *ICT Killzones & Pivots [TFO]* indicator (New York time): NY AM is 09:30–11:00 (was 07:00–10:00), new NY Lunch 12:00–13:00, London Close removed. Asia, London and NY PM are unchanged. Existing installs get NY Lunch switched on and drop London Close from their lists and alarms.
- Launch: the white placeholder image from the project template no longer flashes on start; the app opens on its own dark background straight into the intro.
- Fixed: after switching tabs the placeholder cards of the transition could stay on screen, half transparent, behind the content (most visible on Calendar).

**Türkçe**
- Killzone'lar artık *ICT Killzones & Pivots [TFO]* indikatörüne göre (New York saati): NY AM 09:30–11:00 (önceden 07:00–10:00), yeni NY Lunch 12:00–13:00, London Close kaldırıldı. Asia, London ve NY PM aynı. Mevcut kurulumlarda NY Lunch açılır, London Close listelerden ve alarmlardan çıkar.
- Açılış: proje şablonundan kalan beyaz görsel artık açılışta görünmüyor; uygulama kendi koyu zemininde doğrudan intro'ya açılıyor.
- Düzeltildi: sekme değiştirdikten sonra geçişteki yer tutucu kartlar yarı saydam olarak içeriğin arkasında kalabiliyordu (en çok Takvim'de görünüyordu).

## v1.4.0 — 2026-12-20

First public release of Wicktime by Trader Post.

**English**
- Forex sessions (Sydney, Tokyo, London, New York) on their own city clocks, DST-aware, with a 24-hour session bar, live countdowns and overlaps.
- ICT killzones (Asia, London Open, NY AM, London Close, NY PM) and the three Silver Bullet windows.
- Alarms before sessions, killzones and high-impact releases (60/30/15/5/1 min or at start), built-in or custom sounds, quiet hours, "mute today" (app, Quick Settings tile, iOS Control).
- Economic calendar embedded in the app (CPI, NFP, GDP, PCE, Trade Balance, jobless claims, FOMC, ECB, BoE, BoJ) through 22 Dec 2027; works fully offline. Optional online updates behind a consent dialog.
- Weekly-close warning, morning brief, conflict warnings, holidays and thin-liquidity days, DST notices, weekly summary.
- Home-screen widget and live countdown on Android; widgets, Live Activity and Control on iOS.
- English and Türkçe; five themes (Dark, ICT, Black, Red, White); animated transitions that respect "Reduce motion"; monochrome drawn icons.
- Security: release builds signed with the Trader Post upload key (CI rejects the public template key); no network traffic by default; unnecessary permissions removed; OWASP MASVS tested on an emulator.

**Türkçe**
- Kendi şehir saatlerine bağlı, DST'ye duyarlı forex seansları (Sydney, Tokyo, Londra, New York); 24 saatlik seans barı, canlı geri sayımlar ve çakışmalar.
- ICT killzone'ları (Asia, London Open, NY AM, London Close, NY PM) ve üç Silver Bullet penceresi.
- Seans, killzone ve yüksek etkili verilerden önce alarm (60/30/15/5/1 dk ya da başlangıçta), hazır ya da özel sesler, uyku saatleri, "bugünü sustur" (uygulama, Hızlı Ayarlar kutucuğu, iOS Kontrol).
- Uygulamaya gömülü ekonomik takvim (CPI, NFP, GSYH, PCE, Dış Ticaret, işsizlik başvuruları, FOMC, ECB, BoE, BoJ), 22 Aralık 2027'ye kadar; tamamen çevrimdışı. İzin penceresiyle isteğe bağlı internetten güncelleme.
- Haftalık kapanış uyarısı, sabah özeti, çakışma uyarıları, tatiller ve düşük likidite günleri, DST bildirimleri, haftalık özet.
- Android'de ana ekran widget'ı ve canlı geri sayım; iOS'ta widget'lar, Live Activity ve Kontrol.
- English ve Türkçe; beş tema (Dark, ICT, Siyah, Kırmızı, Beyaz); "Hareketi azalt"a uyan animasyonlar; tek renk çizilmiş ikonlar.
- Güvenlik: release derlemeleri Trader Post yükleme anahtarıyla imzalı (CI herkese açık şablon anahtarını reddeder); varsayılan ayarlarla ağ trafiği yok; gereksiz izinler kaldırıldı; emülatörde OWASP MASVS ile test edildi.
