/**
 * Extra R8 keep rules for release builds.
 *
 * The ads SDK brings in WorkManager, whose Room database is created by reflection. The keep rule
 * shipped with that Room version keeps the class but not its constructor, so R8 removes it and
 * the app crashes on start.
 */
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const RULES = `
# Coiny: Room databases are created by reflection (see plugins/withKeepRules.js)
-keep class * extends androidx.room.RoomDatabase { <init>(); }
`;

module.exports = function withKeepRules(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
      const current = fs.readFileSync(file, 'utf8');
      if (!current.includes(RULES.trim())) fs.writeFileSync(file, current + RULES);
      return cfg;
    },
  ]);
};
