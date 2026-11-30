import { router } from 'expo-router';
import { ArrowLeft, FileSpreadsheet } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { datePart, monthShort, nowLocal, parseLocalDate, type LocalDate } from '@/domain/dates';
import type { ParsedImport } from '@/domain/moneyManagerImport';
import { t } from '@/i18n';
import {
  importTargetAccounts,
  planImport,
  runImport,
  type AccountMapping,
  type ImportResult,
} from '@/repositories/importData';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { SwitchRow } from '@/ui/FormField';
import { IconButton } from '@/ui/IconButton';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { NotMoneyManagerFile, pickImportFile, type ImportSource } from './importMoneyManager';

/** Date in Romanian, e.g. "29 mai 2026". */
const longDate = (date: LocalDate) => {
  const { day, month, year } = parseLocalDate(date);
  return `${day} ${monthShort(month)} ${year}`;
};

function Button({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: 52,
        borderRadius: radius.md,
        backgroundColor: colors.accent,
        opacity: disabled ? 0.5 : 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.lg,
      }}>
      <Text variant="bodyStrong" color="onAccent">
        {label}
      </Text>
    </Pressable>
  );
}

/** Import from the old app's Excel export: pick the file, check the preview, map accounts, import. */
export function ImportScreen() {
  const { colors } = useTheme();
  const toast = useToast();
  const today = datePart(nowLocal());
  const [file, setFile] = useState<{ name: string; source: ImportSource; parsed: ParsedImport } | null>(null);
  const [mapping, setMapping] = useState<AccountMapping>({});
  const [replaceCategories, setReplaceCategories] = useState(true);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const accounts = useDbQuery((d) => importTargetAccounts(d));
  const plan = useDbQuery((d) => (file ? planImport(d, file.parsed.transactions, today) : null));

  const pick = async () => {
    try {
      const picked = await pickImportFile();
      if (!picked) return;
      const suggested = planImport(db, picked.parsed.transactions, today);
      setMapping(Object.fromEntries(suggested.accounts.map((a) => [a.name, a.suggested])));
      setFile(picked);
      // Money Manager brings its own category list; a Coiny CSV keeps the current one.
      setReplaceCategories(picked.source === 'moneyManager');
      setResult(null);
    } catch (e) {
      toast({
        message: e instanceof NotMoneyManagerFile ? t('import.notSupported') : t('settings.actionFailed'),
      });
    }
  };

  const doImport = () => {
    if (!file) return;
    setBusy(true);
    try {
      setResult(runImport(db, file.parsed.transactions, { accountMapping: mapping, replaceCategories }));
      setFile(null);
    } catch (e) {
      console.error('Import failed', e);
      toast({ message: t('settings.actionFailed') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header={
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg }}>
          <IconButton
            icon={ArrowLeft}
            variant="plain"
            label={t('category.back')}
            onPress={() => router.back()}
          />
          <Text variant="screenTitle" accessibilityRole="header">
            {t('import.title')}
          </Text>
        </View>
      }>
      <View style={{ gap: spacing.lg }}>
        {result ? (
          <Card style={{ gap: spacing.sm }}>
            <Text variant="sectionTitle">{t('import.done')}</Text>
            <Text color="textBody">{t('import.doneImported', { count: result.imported })}</Text>
            {result.duplicates ? (
              <Text color="textMuted">{t('import.doneDuplicates', { count: result.duplicates })}</Text>
            ) : null}
            {result.accountsCreated ? (
              <Text color="textMuted">{t('import.doneAccounts', { count: result.accountsCreated })}</Text>
            ) : null}
            {result.categoriesCreated || result.categoriesArchived ? (
              <Text color="textMuted">
                {t('import.doneCategories', {
                  created: result.categoriesCreated,
                  archived: result.categoriesArchived,
                })}
              </Text>
            ) : null}
            <Text variant="caption" color="textMuted">
              {t('import.doneHint')}
            </Text>
          </Card>
        ) : null}

        {!file ? (
          <Card style={{ gap: spacing.md, alignItems: 'flex-start' }}>
            <FileSpreadsheet size={28} color={colors.accentStrong} strokeWidth={2} />
            <Text variant="sectionTitle">{t('import.howTitle')}</Text>
            <Text color="textBody">{t('import.how')}</Text>
            <View style={{ alignSelf: 'stretch' }}>
              <Button label={t('import.pick')} onPress={pick} />
            </View>
          </Card>
        ) : null}

        {file && plan ? (
          <>
            <Card style={{ gap: spacing.xs }}>
              <Text variant="caption" color="textMuted" numberOfLines={1}>
                {file.name}
              </Text>
              <Text variant="sectionTitle">{t('import.summary', { count: plan.count })}</Text>
              <Text color="textBody">
                {plan.transfers
                  ? t('import.splitTransfers', {
                      expenses: plan.expenses,
                      incomes: plan.incomes,
                      transfers: plan.transfers,
                    })
                  : t('import.split', { expenses: plan.expenses, incomes: plan.incomes })}
              </Text>
              {plan.first && plan.last ? (
                <Text color="textBody">
                  {t('import.range', {
                    first: longDate(plan.first),
                    last: longDate(plan.last),
                  })}
                </Text>
              ) : null}
              {plan.future ? (
                <Text variant="caption" color="textMuted">
                  {t('import.future', { count: plan.future })}
                </Text>
              ) : null}
              {file.parsed.skipped ? (
                <Text variant="caption" color="textMuted">
                  {t('import.skipped', { count: file.parsed.skipped })}
                </Text>
              ) : null}
            </Card>

            <View style={{ gap: spacing.sm }}>
              <Text variant="captionMedium" weight="600" color="textSubtle">
                {t('import.accounts')}
              </Text>
              {plan.accounts.map((a) => (
                <Card key={a.name} style={{ gap: spacing.sm }}>
                  <Text variant="bodyStrong">
                    {t('import.accountFrom', { name: a.name, count: a.count })}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                    {accounts.map((acc) => (
                      <Chip
                        key={acc.id}
                        label={`${acc.emoji} ${acc.name}`}
                        selected={mapping[a.name] === acc.id}
                        onPress={() => setMapping({ ...mapping, [a.name]: acc.id })}
                      />
                    ))}
                    <Chip
                      label={t('import.newAccount', { name: a.name })}
                      selected={!mapping[a.name]}
                      onPress={() => setMapping({ ...mapping, [a.name]: null })}
                    />
                  </View>
                </Card>
              ))}
            </View>

            <Card>
              <SwitchRow
                label={t('import.replaceCategories')}
                hint={t('import.replaceCategoriesHint', { count: plan.newCategories })}
                value={replaceCategories}
                onChange={setReplaceCategories}
              />
            </Card>

            <Button
              label={busy ? t('import.working') : t('import.run', { count: plan.count })}
              onPress={doImport}
              disabled={busy}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setFile(null)}
              style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="bodyStrong" color="accentStrong">
                {t('import.cancel')}
              </Text>
            </Pressable>
          </>
        ) : null}
      </View>
    </Screen>
  );
}
