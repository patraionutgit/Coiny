/**
 * Signs release builds (APK / AAB for Google Play) with the upload key.
 *
 * The key and its passwords never live in the repository. They are read at build time from a
 * properties file, by default `~/.coiny/upload-keystore.properties` (or the path in the
 * COINY_SIGNING_PROPERTIES environment variable):
 *
 *   storeFile=C:/Users/<you>/.coiny/coiny-upload.jks
 *   storePassword=...
 *   keyAlias=coiny-upload
 *   keyPassword=...
 *
 * Without that file, release builds keep the debug key (fine for local testing, refused by Play).
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING_BLOCK = `
        release {
            def coinyProps = new Properties()
            def coinyPropsFile = file(System.getenv('COINY_SIGNING_PROPERTIES') ?: "\${System.getProperty('user.home')}/.coiny/upload-keystore.properties")
            if (coinyPropsFile.exists()) {
                coinyPropsFile.withInputStream { coinyProps.load(it) }
                storeFile file(coinyProps['storeFile'])
                storePassword coinyProps['storePassword']
                keyAlias coinyProps['keyAlias']
                keyPassword coinyProps['keyPassword']
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes('coinyPropsFile')) return cfg;
    gradle = gradle.replace(/signingConfigs\s*\{/, (m) => `${m}${SIGNING_BLOCK}`);
    gradle = gradle.replace(
      /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/,
      '$1signingConfig signingConfigs.release.storeFile ? signingConfigs.release : signingConfigs.debug',
    );
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
