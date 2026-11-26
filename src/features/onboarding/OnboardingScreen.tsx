import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { db } from '@/db/DatabaseProvider';
import { parseMoney } from '@/domain/money';
import { t } from '@/i18n';
import { Card } from '@/ui/Card';
import { FormField, SwitchRow } from '@/ui/FormField';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { finishOnboarding } from './finishOnboarding';

const toBani = (text: string) => Math.abs(parseMoney(text.replace(/\s/g, '').replace(/\./g, '')) ?? 0);

/** First run: name → accounts quick setup → optional monthly budget. */
export function OnboardingScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [cash, setCash] = useState({ enabled: true, text: '' });
  const [bank, setBank] = useState({ enabled: true, text: '' });
  const [card, setCard] = useState({ enabled: false, text: '' });
  const [budget, setBudget] = useState('');

  const finish = (withBudget: boolean) => {
    finishOnboarding(db, {
      name,
      cash: { enabled: cash.enabled, balance: toBani(cash.text), label: t('onboarding.wallet') },
      bank: { enabled: bank.enabled, balance: toBani(bank.text), label: t('onboarding.bankName') },
      card: { enabled: card.enabled, owed: toBani(card.text), label: t('onboarding.card') },
      budget: withBudget ? toBani(budget) || null : null,
    });
    router.replace('/');
  };

  const button = (label: string, onPress: () => void, secondary = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        height: 54,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: secondary ? 'transparent' : colors.accent,
      }}>
      <Text weight="700" style={{ fontSize: 16 }} color={secondary ? 'textSubtle' : 'onAccent'}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + spacing.xl }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: spacing.xl }}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={{
              width: i === step ? 22 : 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: i === step ? colors.accent : colors.borderStrong,
            }}
          />
        ))}
      </View>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.screenX,
          paddingBottom: insets.bottom + spacing.xl,
          gap: spacing.lg,
        }}
        keyboardShouldPersistTaps="handled">
        {step === 0 ? (
          <>
            <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl }}>
              <View
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: 36,
                  backgroundColor: colors.accentSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ fontSize: 64 }}>🪙</Text>
              </View>
              <Text variant="screenTitle" align="center" accessibilityRole="header">
                {t('onboarding.welcomeTitle')}
              </Text>
              <Text variant="body" color="textMuted" align="center">
                {t('onboarding.welcomeText')}
              </Text>
            </View>
            <FormField
              label={t('onboarding.nameLabel')}
              placeholder={t('onboarding.namePlaceholder')}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              maxLength={30}
            />
            {button(t('onboarding.start'), () => setStep(1))}
          </>
        ) : step === 1 ? (
          <>
            <Text variant="screenTitle" accessibilityRole="header">
              {t('onboarding.accountsTitle')}
            </Text>
            <Text variant="body" color="textMuted">
              {t('onboarding.accountsText')}
            </Text>
            {(
              [
                ['💵', t('onboarding.cash'), cash, setCash, t('onboarding.balance')],
                ['🏦', t('onboarding.bank'), bank, setBank, t('onboarding.balance')],
                ['💳', t('onboarding.card'), card, setCard, t('onboarding.cardOwed')],
              ] as const
            ).map(([emoji, label, state, set, fieldLabel]) => (
              <Card key={label} style={{ gap: spacing.sm }}>
                <SwitchRow
                  label={`${emoji}  ${label}`}
                  value={state.enabled}
                  onChange={(enabled) => set({ ...state, enabled })}
                />
                {state.enabled ? (
                  <FormField
                    label={fieldLabel}
                    value={state.text}
                    onChangeText={(text) => set({ ...state, text })}
                    keyboardType="decimal-pad"
                    placeholder="0"
                  />
                ) : null}
              </Card>
            ))}
            {button(t('onboarding.next'), () => setStep(2))}
          </>
        ) : (
          <>
            <Text variant="screenTitle" accessibilityRole="header">
              {t('onboarding.budgetTitle')}
            </Text>
            <Text variant="body" color="textMuted">
              {t('onboarding.budgetText')}
            </Text>
            <FormField
              label={t('onboarding.budgetLabel')}
              value={budget}
              onChangeText={setBudget}
              keyboardType="decimal-pad"
              placeholder="2500"
            />
            {button(t('onboarding.done'), () => finish(true))}
            {button(t('onboarding.skip'), () => finish(false), true)}
          </>
        )}
      </ScrollView>
    </View>
  );
}
