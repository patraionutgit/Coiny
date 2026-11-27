# Coiny: Budget Tracker

Offline-first personal finance app for Android (Expo + React Native + TypeScript).
UI in Romanian, currency RON.

- Spec and mock-ups: the parent folder (`../PROMPT_construire_aplicatie.md`, `../Mock-up/`,
  `../analiza/`)
- Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Decisions: [docs/DECISIONS.md](docs/DECISIONS.md)

## Run on the Android emulator

Needs Android Studio (SDK + an emulator running) and Windows long paths enabled
(`LongPathsEnabled=1`). The build uses Android Studio's JDK:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
npm install
npm run android
```

The SDK's default CMake 3.22.1 ships ninja 1.10, which cannot handle the long codegen paths.
Install CMake 4.1.2 from Android Studio's SDK Manager and add this line to the (untracked)
`android/local.properties` after the first `npm run android` generates the folder:

```
cmake.dir=C:/Users/Ionut/AppData/Local/Android/Sdk/cmake/4.1.2
```

`npm run check` runs typecheck, lint and tests.

On Android 17 the debug build reaches Metro at `10.0.2.2:8081`, which needs the local network
permission. Grant it once per install (debug builds only; release builds do not use Metro):

```powershell
adb shell pm grant com.coiny.budgettracker android.permission.ACCESS_LOCAL_NETWORK
```

### Demo data

Start Metro with `EXPO_PUBLIC_SEED_DEMO=1` on an empty install to load the data shown in the
mock-ups (November 2026, ING as the primary account):

```powershell
$env:EXPO_PUBLIC_SEED_DEMO = '1'; npx expo start
```

Without it, a fresh install starts with the onboarding.

## Status

MVP milestones 0–5 are done: add/edit/transfer with calculator keypad, transactions list with
copy/delete, Acasă, Statistici, category detail, accounts with net worth and account detail,
settings, categories, backup/restore, CSV export, onboarding. Since then: no receipt photos
(notes only), vendor suggestions follow the chosen category, account switcher on Acasă. Phase 2 (dark mode, recurring
transactions, PIN, reminders, search/filters, calendar view, widgets) is not started.
See `docs/DECISIONS.md` for deviations from the mock-ups.
