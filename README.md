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
