# Architecture

Coiny is an offline-first personal finance app built with **Expo (SDK 58) + React Native +
TypeScript (strict)**. There is no backend; all data lives in a local SQLite database.

## Layers

```
src/app/            Routes (expo-router). Screens only compose features and UI.
src/features/       Feature folders: screen components and hooks per feature.
src/ui/             Design system: tokens, theme, Text, Card, AmountText, BottomNav, ...
src/repositories/   The only code that reads/writes SQLite (Drizzle). Writes run in transactions.
src/db/             Drizzle schema, generated migrations, seed (defaults + demo data).
src/domain/         Pure TypeScript business rules (money, calculator, balances, periods,
                    budgets, transfers). No React/Expo imports. 100% unit-tested.
src/i18n/           Romanian strings (`ro.ts`) and `t()`.
tests/              Jest unit, repository and component tests.
e2e/                Maestro flows.
tools/              Dev scripts (icon generator).
```

Rules:

- Screens never touch SQLite directly: route → feature hook → repository → Drizzle.
- Money is always an integer number of **bani**; formatting/parsing lives in `src/domain/money.ts`.
- All UI copy comes from `src/i18n/ro.ts` through `t()`.
- Colours, spacing, radii and type sizes come from `src/ui/tokens.ts` via `useTheme()`.

## Data

- `src/db/schema.ts` (Drizzle) → `npm run db:generate` writes SQL migrations to
  `src/db/migrations/`. They are bundled as strings (`babel-plugin-inline-import` + the `sql`
  Metro extension) and applied at start by `DatabaseProvider`.
- `DatabaseProvider` runs migrations, seeds defaults (or demo data with
  `EXPO_PUBLIC_SEED_DEMO=1`), and bumps a version on every write so `useDbQuery` re-runs.
- Tests run the same migrations on an in-memory sql.js database (`tests/helpers/db.ts`).

## Navigation

- Root `Stack` (`src/app/_layout.tsx`): loads Inter fonts, theme, gesture handler.
- `(tabs)` group with a custom bottom bar: Acasă, Tranzacții, raised `+`, Statistici, Conturi.
- `transaction/new` is a transparent modal presented as a bottom sheet over the tabs.

## Accounts and transfers

Each transfer is stored once (`account_id` = from, `to_account_id` = to). How it is shown
(sign, colour, whether it counts in a total) is computed relative to the **viewed account**,
which defaults to the primary account. This lets the planned account switcher show the same
transfer as `−` in one account and `+` in the other. See `docs/DECISIONS.md`.

## Commands

| Command                         | What it does                                                         |
| ------------------------------- | -------------------------------------------------------------------- |
| `npm run android`               | Build and install the development build on the emulator, start Metro |
| `npm start`                     | Start Metro for an already installed development build               |
| `npm run check`                 | Typecheck + lint + Jest (run before every commit)                    |
| `node tools/generate-icons.mjs` | Regenerate the pixel-coin icons                                      |
