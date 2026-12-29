# Coiny on Google Play

Everything needed to release on Google Play, and the steps for the ads (§8).
The listing and the app never promise "no ads".
The store listing texts below are in Romanian because that is the listing language.

## 1. App identity (cannot change after the first upload)

| | |
|---|---|
| Package (application id) | `com.coiny.budgettracker` |
| Play name | **Coiny: Budget Tracker** (21/30 characters) |
| Launcher name | Coiny |
| Version | `version` in `app.json` (see `docs/CHANGELOG.md`), `android.versionCode` (raise it for every upload) |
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
- **Ads**: *No* up to 1.16.x; *Yes* from 1.17.0 (see §8, also for Data safety).
- **App access**: *All functionality is available without special access* (no login).
- **Content rating** (IARC): category *Utility / Productivity / Other*; "No" to violence,
  sexuality, language, drugs, gambling, user interaction, location sharing and digital
  purchases. Expected result: PEGI 3 / Everyone.
- **Target audience**: **18+** (a money app; this keeps it outside the Families policy, which
  would restrict ads later).
- **Data safety** (up to 1.16.x; for ads see §8):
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

> Coiny te ajută să vezi clar unde se duc banii, fără să-ți faci cont:
> tranzacțiile și soldurile tale rămân pe telefonul tău.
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

## 8. Ads (from 1.17.0)

- **Banner** (320 × 50) under the bottom bar, on the four main tabs (`src/features/ads`), for everyone
  without the promo code. Its room is given back when there is no ad.
- **Full-screen** (interstitial) after saving a transaction and closing the add sheet: at most one
  a day, from the second transaction added that day, never for the first 20 transactions a user
  adds by hand (`src/domain/adPacing.ts`). If it is not loaded in time, it is skipped.

Ads load only after the consent step, and never in the ad-free version or while the app is locked.

Real or test ads: one switch, `REAL_ADS` in `src/features/ads/config.ts`. Since 1.18.1 it is `false`
(closed testing): Play builds show only Google's test ads. 1.17.0 and 1.18.0 use the real units.
Development builds always use the test units. The AdMob app id stays the real one, because the
consent form depends on it.

**Before the public launch:**

1. Set `REAL_ADS = true`.
2. Raise `version` and `android.versionCode` in `app.json` (and `version` in `package.json` and
   `package-lock.json`), and add the changelog entry.
3. Run prebuild and build a new AAB (§3). Never promote a closed testing build made with
   `REAL_ADS = false` to production: it would earn nothing.

**Do not upload a build until these steps are done:**

1. ~~AdMob account, app and the two ad units~~ (done). The app id is `androidAppId` in `app.json`
   (run prebuild after changing it, §3), the unit ids are in `src/features/ads/config.ts`.
2. **AdMob → Privacy & messaging**: publish a *European regulations* message for the app. Without
   it no ad is shown in the EU.
3. **AdMob → Blocking controls**: block gambling, loans and get-rich-quick categories (they fit
   badly next to someone's budget).
4. **Privacy policy**: publish `docs/privacy-policy.html` (already describes the ads) as
   `index.html` in `coiny-privacy`, together with the release.
5. **Play Console → App content**: *Ads → Yes*; *Advertising ID → Yes, Advertising*; **Data safety**
   as Google documents for the Mobile Ads SDK (approximate location from the IP address, app
   interactions, diagnostics, device or other ids: collected and shared, for advertising and
   analytics, encrypted in transit).
6. **app-ads.txt**: the line AdMob gives, at the root of the domain set as "Website" in the Play
   listing. GitHub Pages project sites have a path (`/coiny-privacy/`), so it needs a root site
   (e.g. a `patraionutgit.github.io` repository).

Never tap the real ads on your own phone: AdMob can close the account for it. Add the phone as a test
device in AdMob first.

Placement risk: AdMob warns against ads right next to buttons (accidental taps). The banner has its
own strip under the bar; if AdMob reports invalid clicks, increase the gap or move it.
