# Changelog

Versioning: a bigger feature raises the middle number (1.**x**.0), a small change or fix the last
one (1.x.**y**).

## 1.18.1 (2026-12-29)
- Closed testing: release builds show only Google's test ads (`REAL_ADS = false` in
  `src/features/ads/config.ts`). Real ads return at the public launch.

## 1.18.0 (2026-12-27)
- Android home screen widget (1x1): one tap opens a new expense, also when the app is closed.

## 1.17.0 (2026-12-23)
- Ads: one banner under the bottom bar (Google AdMob), after Google's consent form where the law
  requires it, and a full-screen ad at most once a day: from the second transaction added that
  day, never for a user's first 20. The promo code removes both. Settings →
  Ad privacy choices changes the consent.
- Settings: Done in the name and promo code sheets works on the first tap with the keyboard open.

## 1.16.1 (2026-12-23)
- Stats: a category opened from the week, year or custom range view shows that same period
  (it always showed the month before).
- Transactions: tapping Income or Expenses filters the list by it; tapping it again clears it.

## 1.16.0 (2026-11-30)
- Main currency: about 40 currencies (lei, euro, dollar, pound…), chosen in Settings; new users
  get the phone's currency. Amounts follow the language's separators (1.234,56 / 1,234.56).
- Settings → Promo code: a valid code unlocks the ad-free version (for when ads are added).
- Texts no longer promise "no ads".

## 1.15.0
- Romanian and English, following the phone's language, with a choice in Settings.
- Release preparation for Google Play (signing, permissions, privacy policy).

## 1.14.0
- Months can start on payday, even when payday moves.

## 1.13.0 – 1.13.2
- Upcoming: future transactions listed apart until their day; day headers show income and
  expenses separately.
- Small: cursor jumps to Vendor after choosing a category; account month picker shows each
  month's result.

## 1.12.0
- Home forecast for future months.

## 1.11.0 – 1.11.4
- Installments written ahead and numbered "(1/3)".
- Small: delete one installment or the following ones, swipe between months, tabs return to
  the current month, page-turn animation.

## 1.10.0 – 1.10.4
- Home spending card with a coloured bar inside the hero, categories as share of income,
  insights carousel.
- Small: labelled donut, distinct category colours, month picker, emoji-only chart labels.

## 1.9.0 – 1.9.2
- CSV import (Coiny's own export).
- Small: long-press menu, no row swipe, settings icon, "See all" opens the list.

## 1.8.0 – 1.8.1
- Import from the Money Manager app (.xlsx).
- Small: feedback round from the phone (keyboard, reorder categories, repeat OK…).

## 1.7.0
- App lock (fingerprint / PIN) and daily reminder.

## 1.6.0
- Favourites.

## 1.5.0
- Calendar and monthly views.

## 1.4.0
- Search and filters.

## 1.3.0
- Budgets with rollover.

## 1.2.0
- Recurring transactions.

## 1.1.0
- Dark mode.

## 1.0.0 (2026-11-26)
- First complete version: add transactions and transfers, transactions list, Home, Stats,
  accounts, settings, backup, onboarding.
