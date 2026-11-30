/**
 * @jest-environment node
 */
import { seedDefaults } from '@/db/seed';
import { formatDayHeader, formatMonthTitle, formatRelative } from '@/domain/dates';
import { spokenMoney } from '@/domain/money';
import { languageFromLocale, resolveLanguage, setLanguage, t } from '@/i18n';
import { listCategoryTree } from '@/repositories/categories';

import { createTestDb } from '../helpers/db';

afterEach(() => setLanguage('ro'));

describe('language', () => {
  it('Romanian phones get Romanian, every other language English', () => {
    expect(languageFromLocale('ro')).toBe('ro');
    expect(languageFromLocale('RO')).toBe('ro');
    expect(languageFromLocale('en')).toBe('en');
    expect(languageFromLocale('de')).toBe('en');
    expect(languageFromLocale(null)).toBe('en');
  });

  it('a language chosen in Settings wins over the phone', () => {
    expect(resolveLanguage('system', 'ro')).toBe('ro');
    expect(resolveLanguage('en', 'ro')).toBe('en');
    expect(resolveLanguage('ro', 'fr')).toBe('ro');
  });

  it('strings, dates and spoken amounts follow the language', () => {
    setLanguage('en');
    expect(t('tabs.home')).toBe('Home');
    expect(formatMonthTitle(2026, 11)).toBe('November 2026');
    expect(formatDayHeader('2026-11-26')).toBe('Thursday, 26 Nov');
    expect(formatRelative('2026-11-27T10:00', '2026-11-26')).toBe('Tomorrow');
    expect(spokenMoney(-4550)).toBe('minus 45 lei and 50 bani');
    setLanguage('ro');
    expect(t('tabs.home')).toBe('Acasă');
    expect(formatMonthTitle(2026, 11)).toBe('Noiembrie 2026');
    expect(spokenMoney(-4550)).toBe('minus 45 de lei și 50 de bani');
  });

  it('default categories are created in the language of the phone', async () => {
    setLanguage('en');
    const db = await createTestDb();
    seedDefaults(db);
    const names = listCategoryTree(db, 'expense').map((c) => c.name);
    expect(names).toContain('Food');
    expect(names).not.toContain('Mâncare');
    expect(listCategoryTree(db, 'income').map((c) => c.name)).toContain('Salary');
  });
});
