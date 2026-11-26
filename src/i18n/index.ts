import { ro, type StringKey } from './ro';

export type { StringKey };

/** Looks up a UI string and fills `{placeholders}` from `params`. */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  const template: string = ro[key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
