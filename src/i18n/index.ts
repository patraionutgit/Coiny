import { getCurrency } from '@/domain/currencies';

import { en } from './en';
import { ro, type StringKey } from './ro';

export type { StringKey };

/** UI languages. Romanian when the phone is in Romanian, English otherwise (or as chosen). */
export type Language = 'ro' | 'en';
/** The Settings choice: follow the phone, or a fixed language. */
export type LanguageChoice = 'system' | Language;

const dictionaries: Record<Language, Record<StringKey, string>> = { ro, en };
let current: Language = 'ro';

export function getLanguage(): Language {
  return current;
}

/** Switches the language used by `t` (the root layout re-renders the app afterwards). */
export function setLanguage(language: Language): void {
  current = language;
}

/** Romanian for a phone set to Romanian, English for any other language. */
export function languageFromLocale(languageCode: string | null | undefined): Language {
  return languageCode?.toLowerCase().startsWith('ro') ? 'ro' : 'en';
}

export function resolveLanguage(
  choice: LanguageChoice,
  phoneLanguageCode: string | null | undefined,
): Language {
  return choice === 'system' ? languageFromLocale(phoneLanguageCode) : choice;
}

/** Looks up a UI string and fills `{placeholders}` from `params`. */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  const template: string = dictionaries[current][key];
  if (!template.includes('{')) return template;
  // `{currency}` is always the main currency's symbol ("lei", "€"…).
  const values: Record<string, string | number> = { currency: getCurrency().symbol, ...params };
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in values ? String(values[name]) : match,
  );
}

/** A comma-separated list string as an array (month and weekday names). */
export function tList(key: StringKey): string[] {
  return t(key).split(',');
}
