# Coiny on Google Play

Everything needed for the first release (free, no ads yet) and the plan for adding an ad later.
The listing and the app never promise "no ads", since ads will come.
The store listing texts below are in Romanian because that is the listing language.

## 1. App identity (cannot change after the first upload)

| | |
|---|---|
| Package (application id) | `com.coiny.budgettracker` |
| Play name | **Coiny: Budget Tracker** (21/30 characters) |
| Launcher name | Coiny |
| Version | `version` in `app.json` (see `docs/CHANGELOG.md`), `android.versionCode` 1 (raise it for every upload) |
| Category | Finance |
| Price | Free (a free app can never become paid) |

## 2. Signing key (upload key)

Play signs the final app with its own key (Play App Signing). We sign uploads with an
**upload key** that stays on the computer, **outside the project**:

- `~/.coiny/coiny-upload.jks`: the key;
- `~/.coiny/upload-keystore.properties`: its path and passwords (format in
  `plugins/withReleaseSigning.js`; another location can be given with
  `COINY_SIGNING_PROPERTIES`).

Keep a copy of both files somewhere safe (e.g. a password manager). A lost upload key can be
reset from Play Console, but that takes a few days.

Without the properties file, release builds are signed with the debug key: fine for testing,
rejected by Play.

## 3. Building for Play (AAB)

```
cd app
npx expo prebuild -p android --no-install   # only after changes to app.json / config plugins
cd android
./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`.
Check the signature with `keytool -printcert -jarfile app-release.aab` (it must show the upload
key's name, not "Android Debug").

`prebuild` can rewrite `android/local.properties`; if the build says "SDK location not found",
recreate it (see README).

## 4. Play Console steps

1. **Create app**: name "Coiny: Budget Tracker", default language Romanian, App, Free.
2. **Closed testing** (required for new personal developer accounts): upload the AAB to a
   closed testing track, add **at least 12 testers** who opt in from the link, and keep the test
   running for **14 days**. Then "Apply for production".
3. Fill in **App content** (answers below), **Store listing** (texts and images below) and
   **Countries** (Romania; others can be added).

## 5. App content answers

- **Privacy policy**: https://patraionutgit.github.io/coiny-privacy/ (GitHub Pages of the public
  `patraionutgit/coiny-privacy` repository, which holds only this page). Keep it in sync with
  `docs/privacy-policy.html`: copy the file there as `index.html` and push.
- **Contact email** (store listing and policy): patraionut16@gmail.com.
- **Ads**: *No, my app does not contain ads* (changes when the ad is added, see §8).
- **App access**: *All functionality is available without special access* (no login).
- **Content rating** (IARC): category *Utility / Productivity / Other*; "No" to violence,
  sexuality, language, drugs, gambling, user interaction, location sharing and digital
  purchases. Expected result: PEGI 3 / Everyone.
- **Target audience**: **18+** (a money app; this keeps it outside the Families policy, which
  would restrict ads later).
- **Data safety**:
  - *Does your app collect or share any of the required user data types?* → **No**. Data stays
    on the phone; the app sends nothing over the internet.
  - Backup / CSV export only goes where the user chooses in the share menu, so it is not
    "collection".
- **Financial features**: the app only tracks expenses the user enters by hand (no loans,
  payments, banking, investing or crypto). Pick the budgeting / personal finance option if it is
  listed, otherwise "My app doesn't provide any financial features".
- **Government app / News / Health**: No.

## 6. Store listing (Romanian)

**Short description** (max 80):

> Bugetul tău, simplu: cheltuieli, venituri, conturi și statistici, în orice monedă.

**Full description:**

> Coiny te ajută să vezi clar unde se duc banii, fără conturi și fără să-ți
> trimită datele nicăieri: totul rămâne pe telefonul tău.
>
> ✏️ Adaugi o cheltuială în câteva secunde: sumă, categorie, vânzător, gata. Favoritele și
> copierea unei tranzacții fac lucrurile repetitive și mai rapide.
>
> 🏠 Acasă vezi soldul lunii, cât ai cheltuit din venituri și ce mai urmează până la final de
> lună (facturi, rate, abonamente).
>
> 📅 Tranzacțiile sunt grupate pe zile, cu încasările în verde și cheltuielile în roșu. Le poți
> vedea ca listă, calendar sau pe luni, cu căutare și filtre.
>
> 📊 Statistici pe categorii, cu grafic și evoluția pe ultimele luni.
>
> 💳 Mai multe conturi (card, numerar, bonuri, economii) cu transferuri între ele și
> patrimoniul total.
>
> 🔁 Plăți recurente și rate: se adaugă singure, iar ratele se văd dinainte pe lunile
> următoare.
>
> 🎯 Bugete pe lună și pe categorii, cu reportarea restului.
>
> 💼 Luna poate începe la salariu, chiar dacă ziua salariului se schimbă.
>
> 💱 Alegi moneda: lei, euro, dolari, lire și încă peste 30 de monede.
>
> 🌍 În română sau engleză, după limba telefonului.
>
> 🔒 Blocare cu amprentă sau PIN, mod întunecat, memento zilnic.
>
> 💾 Backup și restaurare, export și import CSV, import din Money Manager (.xlsx).

**Images:**

- Icon 512 × 512 PNG: `assets/images/icon.png` resized (`tools/generate-icons.mjs`).
- Feature graphic 1024 × 500.
- 2–8 phone screenshots (portrait, 1080 × 2400 works): Acasă, Tranzacții, add sheet,
  Statistici, Conturi, Urmează, light and dark. Take them on the emulator with demo data
  (`EXPO_PUBLIC_SEED_DEMO=1`), **never** with real data.

## 6b. Store listing (English, add as a translation)

**Short description:** Your budget, simple: expenses, income, accounts and stats, in any currency.

**Full description:** translate the Romanian text above line by line (the app is fully
available in English when the phone is not in Romanian).

## 7. The owner's phone after release

The Play version is signed with a different key than the APK installed now, so Android cannot
install it over it. Before: **Setări → Backup** in the old app, uninstall, install from Play,
then **Setări → Restaurează** (or start from scratch).

## 8. Plan for the ad (later)

In this order:

1. **AdMob account** linked to the Play Console account; an AdMob app for
   `com.coiny.budgettracker` and a single ad unit (adaptive banner).
2. **Library** `react-native-google-mobile-ads` (install with `npx expo install`, add its config
   plugin with the AdMob App ID to `app.json`). Needs a new build, not just an update.
3. **GDPR consent** (required in the EU): Google's UMP consent form on first launch, through the
   same library; ads load only after an answer (declined = non-personalised ads).
4. **Placement**: one discreet banner at the bottom of **Statistici** and **Conturi**. Never on
   the add sheet, on Acasă or over data; no full-screen ads.
5. **app-ads.txt**: the file AdMob provides, at the root of the website set as "Website" in the
   Play listing (can be the same site as the privacy policy).
6. **Play Console**: *Ads → Yes*; update **Data safety** (device or other IDs and diagnostics,
   collected and shared with Google for advertising, encrypted in transit, with consent); update
   the privacy policy (its "Modificări / changes" section already announces this).
7. Ad-free version: Settings → Promo code already unlocks it (`adFree` setting, code checked
   by hash in `src/domain/promo.ts`); show ads only when `adFree` is false. Optional later: a
   "No ads" in-app purchase through Google Play Billing that sets the same flag.

Until then the app contains no ads or analytics SDK, so the Data safety answer "No" stays true.
