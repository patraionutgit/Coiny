import Constants from 'expo-constants';
import { router } from 'expo-router';
import { ArrowLeft, ChevronRight } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { pickBackup, restoreBackup, shareBackup, shareCsv } from '@/features/data/backup';
import { canUseAppLock, unlockWithDevice } from '@/features/lock/AppLock';
import { allowNotifications } from '@/features/reminders/reminders';
import { parseTime, formatTime } from '@/domain/time';
import { openAdPrivacyOptions } from '@/features/ads/consent';
import { useAds } from '@/features/ads/store';
import { usePeriod } from '@/features/period/store';
import { getCurrency } from '@/domain/currencies';
import { unlocksAdFree } from '@/domain/promo';
import { t } from '@/i18n';

import { CurrencySheet } from './CurrencySheet';
import { getSettings, setSetting } from '@/repositories/settings';
import { monthStartOf, salaryCategoryId } from '@/repositories/monthStart';
import { Card } from '@/ui/Card';
import { SwitchRow } from '@/ui/FormField';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { IconButton } from '@/ui/IconButton';
import { PromptSheet } from '@/ui/PromptSheet';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useToast } from '@/ui/Toast';
import { useTheme } from '@/ui/theme';
import { spacing } from '@/ui/tokens';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text
        variant="captionMedium"
        weight="600"
        color="textSubtle"
        accessibilityRole="header"
        style={{ paddingHorizontal: 2 }}>
        {title}
      </Text>
      <Card style={{ paddingVertical: spacing.xs }}>{children}</Card>
    </View>
  );
}

function Row({
  label,
  value,
  hint,
  onPress,
}: {
  label: string;
  value?: string;
  hint?: string;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      disabled={!onPress}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 }}>
      <View style={{ flex: 1 }}>
        <Text variant="bodyMedium">{label}</Text>
        {hint ? (
          <Text variant="caption" color="textMuted">
            {hint}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="bodyMedium" color="textMuted">
          {value}
        </Text>
      ) : null}
      {onPress ? <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} /> : null}
    </Pressable>
  );
}

/** Settings (MVP): profile, general, organisation, data, about. */
export function SettingsScreen() {
  const toast = useToast();
  const settings = useDbQuery((d) => getSettings(d));
  const [prompt, setPrompt] = useState<'name' | 'monthStart' | 'reminder' | 'promo' | null>(null);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const currency = getCurrency();
  const adPrivacy = useAds((s) => s.privacyOptions);
  const setReminder = async (time: string | null) => {
    if (time && !(await allowNotifications())) {
      Alert.alert(t('settings.reminder'), t('settings.reminderDenied'));
      return;
    }
    // The root layout (re)schedules the notification whenever this setting changes.
    setSetting(db, 'reminderTime', time);
  };

  // Months can start on a fixed day or on the day the salary comes in (which can move).
  const chooseMonthStart = () =>
    Alert.alert(t('settings.monthStart'), t('settings.monthStartChoose'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('settings.monthStartFixed'), onPress: () => setPrompt('monthStart') },
      {
        text: t('settings.monthStartSalary'),
        onPress: () => {
          if (!salaryCategoryId(db)) {
            Alert.alert(t('settings.monthStart'), t('settings.monthStartNoSalary'));
            return;
          }
          setSetting(db, 'monthStartMode', 'salary');
          usePeriod.getState().resetToToday(monthStartOf(db));
        },
      },
    ]);

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (e) {
      console.error(e);
      toast({ message: t('settings.actionFailed') });
    }
  };

  const restore = async () => {
    try {
      const preview = await pickBackup();
      if (!preview) return;
      Alert.alert(
        t('settings.restoreConfirmTitle'),
        t('settings.restoreConfirm', {
          name: preview.name,
          count: preview.transactions,
          date: preview.lastDate?.slice(0, 10) ?? '—',
        }),
        [
          { text: t('add.keepEditing'), style: 'cancel' },
          {
            text: t('settings.restoreDo'),
            style: 'destructive',
            onPress: () => {
              try {
                restoreBackup(preview);
                usePeriod.getState().resetToToday(monthStartOf(db));
                toast({ message: t('settings.restored') });
              } catch (e) {
                console.error(e);
                toast({
                  message:
                    e instanceof Error && e.message === 'backup-newer'
                      ? t('settings.restoreNewer')
                      : t('settings.restoreFailed'),
                });
              }
            },
          },
        ],
      );
    } catch (e) {
      console.error(e);
      toast({ message: t('settings.restoreFailed') });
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
            {t('settings.title')}
          </Text>
        </View>
      }>
      <View style={{ gap: spacing.xl }}>
        <Section title={t('settings.profile')}>
          <Row
            label={t('settings.name')}
            value={settings.profileName || '—'}
            onPress={() => setPrompt('name')}
          />
        </Section>
        <Section title={t('settings.general')}>
          <Row
            label={t('settings.currency')}
            value={`${currency.symbol} · ${currency.code}`}
            onPress={() => setCurrencyOpen(true)}
          />
          <Row
            label={t('settings.monthStart')}
            value={
              settings.monthStartMode === 'salary'
                ? t('settings.monthStartSalary')
                : t('settings.monthStartValue', { day: settings.monthStartDay })
            }
            hint={settings.monthStartMode === 'salary' ? t('settings.monthStartSalaryHint') : undefined}
            onPress={chooseMonthStart}
          />
          <Row
            label={t('settings.weekStart')}
            value={settings.weekStart === 1 ? t('settings.monday') : t('settings.sunday')}
            onPress={() => setSetting(db, 'weekStart', settings.weekStart === 1 ? 0 : 1)}
          />
          <SwitchRow
            label={t('settings.transfersInBalance')}
            hint={t('settings.transfersInBalanceHint')}
            value={settings.includeTransfersInBalance}
            onChange={(v) => setSetting(db, 'includeTransfersInBalance', v)}
          />
        </Section>
        <Section title={t('settings.appearance')}>
          <View style={{ paddingVertical: spacing.sm, gap: spacing.sm }}>
            <Text variant="bodyMedium">{t('settings.theme')}</Text>
            <SegmentedControl
              segments={[
                { value: 'system', label: t('settings.themeSystem') },
                { value: 'light', label: t('settings.themeLight') },
                { value: 'dark', label: t('settings.themeDark') },
              ]}
              value={settings.theme}
              onChange={(theme) => setSetting(db, 'theme', theme)}
            />
          </View>
          <View style={{ paddingVertical: spacing.sm, gap: spacing.sm }}>
            <Text variant="bodyMedium">{t('settings.language')}</Text>
            <SegmentedControl
              segments={[
                { value: 'system', label: t('settings.languageSystem') },
                { value: 'ro', label: t('settings.languageRo') },
                { value: 'en', label: t('settings.languageEn') },
              ]}
              value={settings.language}
              onChange={(language) => setSetting(db, 'language', language)}
            />
          </View>
        </Section>
        <Section title={t('settings.security')}>
          <SwitchRow
            label={t('settings.appLock')}
            hint={t('settings.appLockHint')}
            value={settings.appLock}
            onChange={async (on) => {
              if (!on) {
                setSetting(db, 'appLock', false);
                return;
              }
              if (!(await canUseAppLock())) {
                Alert.alert(t('settings.appLock'), t('settings.appLockUnavailable'));
                return;
              }
              // Confirm it works before turning it on, so nobody locks themselves out.
              if (await unlockWithDevice()) setSetting(db, 'appLock', true);
            }}
          />
        </Section>
        <Section title={t('settings.notifications')}>
          <SwitchRow
            label={t('settings.reminder')}
            hint={t('settings.reminderHint')}
            value={settings.reminderTime !== null}
            onChange={(on) => setReminder(on ? '21:00' : null)}
          />
          {settings.reminderTime ? (
            <Row
              label={t('settings.reminderTime')}
              value={settings.reminderTime}
              onPress={() => setPrompt('reminder')}
            />
          ) : null}
        </Section>
        <Section title={t('settings.organize')}>
          <Row label={t('settings.categories')} onPress={() => router.push('/categories')} />
          <Row label={t('settings.budgets')} onPress={() => router.push('/budgets')} />
          <Row label={t('settings.recurring')} onPress={() => router.push('/recurring')} />
          <Row label={t('settings.accounts')} onPress={() => router.navigate('/accounts')} />
        </Section>
        <Section title={t('settings.data')}>
          <Row
            label={t('settings.backup')}
            hint={t('settings.backupHint')}
            onPress={() => run(shareBackup)}
          />
          <Row label={t('settings.restore')} onPress={restore} />
          <Row
            label={t('settings.exportCsv')}
            hint={t('settings.exportCsvHint')}
            onPress={() => run(shareCsv)}
          />
          <Row
            label={t('settings.import')}
            hint={t('settings.importHint')}
            onPress={() => router.push('/import')}
          />
        </Section>
        <Section title={t('settings.promo')}>
          <Row
            label={settings.adFree ? t('settings.promoActive') : t('settings.promoEnter')}
            onPress={settings.adFree ? undefined : () => setPrompt('promo')}
          />
        </Section>
        <Section title={t('settings.about')}>
          {adPrivacy && !settings.adFree ? (
            <Row
              label={t('settings.adPrivacy')}
              onPress={() =>
                openAdPrivacyOptions().catch(() =>
                  Alert.alert(t('settings.adPrivacy'), t('settings.adPrivacyFailed')),
                )
              }
            />
          ) : null}
          <Row label={t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })} />
        </Section>
      </View>

      {prompt ? (
        <PromptSheet
          visible
          numeric={prompt === 'monthStart'}
          title={
            prompt === 'name'
              ? t('settings.name')
              : prompt === 'reminder'
                ? t('settings.reminderPrompt')
                : prompt === 'promo'
                  ? t('settings.promoPrompt')
                  : t('settings.monthStartPrompt')
          }
          initial={
            prompt === 'name'
              ? settings.profileName
              : prompt === 'reminder'
                ? (settings.reminderTime ?? '21:00')
                : prompt === 'promo'
                  ? ''
                  : String(settings.monthStartDay)
          }
          onSubmit={(text) => {
            if (prompt === 'name') setSetting(db, 'profileName', text.trim());
            else if (prompt === 'promo') {
              if (unlocksAdFree(text)) {
                setSetting(db, 'adFree', true);
                toast({ message: t('settings.promoDone') });
              } else Alert.alert(t('settings.promo'), t('settings.promoInvalid'));
            } else if (prompt === 'reminder') {
              const time = parseTime(text);
              if (time) setReminder(formatTime(time));
              else Alert.alert(t('settings.reminder'), t('settings.reminderInvalid'));
            } else {
              const day = Math.round(Number(text));
              if (day >= 1 && day <= 28) {
                setSetting(db, 'monthStartDay', day);
                setSetting(db, 'monthStartMode', 'day');
                usePeriod.getState().resetToToday(day);
              }
            }
          }}
          onClose={() => setPrompt(null)}
        />
      ) : null}
      <CurrencySheet
        visible={currencyOpen}
        selected={currency.code}
        onSelect={(code) => setSetting(db, 'mainCurrency', code)}
        onClose={() => setCurrencyOpen(false)}
      />
    </Screen>
  );
}
