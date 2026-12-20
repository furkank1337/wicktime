/**
 * Removes androidx.emoji2's automatic EmojiCompat initialisation.
 *
 * EmojiCompatInitializer runs at app start (androidx.startup) and asks the Google Play services font
 * provider for the "Noto Color Emoji Compat" font, which is downloaded on first use and charged to this
 * app's network usage. The app draws its own icons and shows no emoji, so the font is not needed and
 * the app stays fully offline.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const PROVIDER = 'androidx.startup.InitializationProvider';
const EMOJI = 'androidx.emoji2.text.EmojiCompatInitializer';

module.exports = function withoutEmojiCompat(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = manifest.$ || {};
    manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';
    const app = manifest.application[0];
    app.provider = app.provider || [];
    let provider = app.provider.find((p) => p.$ && p.$['android:name'] === PROVIDER);
    if (!provider) {
      provider = {
        $: {
          'android:name': PROVIDER,
          'android:authorities': '${applicationId}.androidx-startup',
          'android:exported': 'false',
          'tools:node': 'merge',
        },
      };
      app.provider.push(provider);
    }
    provider['meta-data'] = (provider['meta-data'] || []).filter((m) => m.$['android:name'] !== EMOJI);
    provider['meta-data'].push({ $: { 'android:name': EMOJI, 'tools:node': 'remove' } });
    return cfg;
  });
};
