import Constants from 'expo-constants';
import { router } from 'expo-router';
import { ArrowLeft, ChevronRight } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { db, useDbQuery } from '@/db/DatabaseProvider';
import { pickBackup, restoreBackup, shareBackup, shareCsv } from '@/features/data/backup';
import { usePeriod } from '@/features/period/store';
import { t } from '@/i18n';
import { getSettings, setSetting } from '@/repositories/settings';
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
  const [prompt, setPrompt] = useState<'name' | 'monthStart' | null>(null);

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
                usePeriod.getState().resetToToday(getSettings(db).monthStartDay);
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
          <Row label={t('settings.currency')} value="RON (lei)" />
          <Row
            label={t('settings.monthStart')}
            value={t('settings.monthStartValue', { day: settings.monthStartDay })}
            onPress={() => setPrompt('monthStart')}
          />
          <Row
            label={t('settings.weekStart')}
            value={settings.weekStart === 1 ? t('settings.monday') : t('settings.sunday')}
            onPress={() => setSetting(db, 'weekStart', settings.weekStart === 1 ? 0 : 1)}
          />
          <SwitchRow
            label={t('settings.transfersInSold')}
            hint={t('settings.transfersInSoldHint')}
            value={settings.includeTransfersInSold}
            onChange={(v) => setSetting(db, 'includeTransfersInSold', v)}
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
        </Section>
        <Section title={t('settings.about')}>
          <Row label={t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })} />
        </Section>
      </View>

      {prompt ? (
        <PromptSheet
          visible
          numeric={prompt === 'monthStart'}
          title={prompt === 'name' ? t('settings.name') : t('settings.monthStartPrompt')}
          initial={prompt === 'name' ? settings.profileName : String(settings.monthStartDay)}
          onSubmit={(text) => {
            if (prompt === 'name') setSetting(db, 'profileName', text.trim());
            else {
              const day = Math.round(Number(text));
              if (day >= 1 && day <= 28) {
                setSetting(db, 'monthStartDay', day);
                usePeriod.getState().resetToToday(day);
              }
            }
          }}
          onClose={() => setPrompt(null)}
        />
      ) : null}
    </Screen>
  );
}
