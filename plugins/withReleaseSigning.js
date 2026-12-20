/**
 * Release builds are signed with the project's own upload key, never with the template's public
 * debug key (android/app/debug.keystore ships in every Expo/React Native template, password "android").
 *
 * The key is read from environment variables at build time (CI decodes it from repository secrets):
 *   WICKTIME_UPLOAD_KEYSTORE           absolute path to the PKCS12 keystore
 *   WICKTIME_UPLOAD_KEYSTORE_PASSWORD  keystore + key password (PKCS12 uses one password)
 *   WICKTIME_UPLOAD_KEY_ALIAS          optional, defaults to "upload"
 * Fail-closed: a release task without these variables stops with an error instead of
 * silently falling back to the debug key.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// wicktime-release-signing';

const SIGNING = `
        release { ${MARK}
            def ks = System.getenv('WICKTIME_UPLOAD_KEYSTORE')
            if (ks) {
                storeFile file(ks)
                storeType 'pkcs12'
                storePassword System.getenv('WICKTIME_UPLOAD_KEYSTORE_PASSWORD')
                keyAlias(System.getenv('WICKTIME_UPLOAD_KEY_ALIAS') ?: 'upload')
                keyPassword System.getenv('WICKTIME_UPLOAD_KEYSTORE_PASSWORD')
            }
        }`;

const GUARD = `
${MARK}: refuse to produce a release artifact signed with anything but the upload key.
gradle.taskGraph.whenReady { graph ->
    def wantsRelease = graph.allTasks.any { it.project == project && it.name ==~ /(assemble|bundle|package)Release/ }
    if (wantsRelease && !System.getenv('WICKTIME_UPLOAD_KEYSTORE')) {
        throw new GradleException('Release signing key missing: set WICKTIME_UPLOAD_KEYSTORE and WICKTIME_UPLOAD_KEYSTORE_PASSWORD.')
    }
}
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    if (g.includes(MARK)) return cfg;
    // 1) add a release signing config next to the template's debug one
    g = g.replace(/(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/, `$1${SIGNING}`);
    // 2) point the release build type at it (template uses signingConfigs.debug there)
    g = g.replace(/(release\s*\{[^{}]*?)signingConfig\s+signingConfigs\.debug/, '$1signingConfig signingConfigs.release');
    if (!g.includes('signingConfig signingConfigs.release') || !g.includes(MARK)) {
      throw new Error('withReleaseSigning: android/app/build.gradle template changed, signing config not applied');
    }
    cfg.modResults.contents = g + GUARD;
    return cfg;
  });
};
