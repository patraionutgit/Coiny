import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { getLocales } from 'expo-localization';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import * as SystemUI from 'expo-system-ui';

import { DatabaseProvider, useDbQuery } from '@/db/DatabaseProvider';
import { resolveCurrency, setCurrency } from '@/domain/currencies';
import { AppLock } from '@/features/lock/AppLock';
import { scheduleDailyReminder } from '@/features/reminders/reminders';
import { getSettings } from '@/repositories/settings';
import { resolveLanguage, setLanguage, t } from '@/i18n';
import { EmptyState } from '@/ui/EmptyState';
import { ThemeProvider, useTheme } from '@/ui/theme';
import { ToastProvider } from '@/ui/Toast';

/** Applies the theme, the language and the currency chosen in Settings. */
function ThemedApp({ children }: { children: React.ReactNode }) {
  const mode = useDbQuery((d) => getSettings(d).theme);
  const languageChoice = useDbQuery((d) => getSettings(d).language);
  const savedCurrency = useDbQuery((d) => getSettings(d).mainCurrency);
  const onboardingDone = useDbQuery((d) => getSettings(d).onboardingDone);
  const phone = getLocales()[0];
  const language = resolveLanguage(languageChoice, phone?.languageCode);
  const currency = resolveCurrency(savedCurrency, onboardingDone, phone?.currencyCode);
  // Set before the children render, so every screen reads the right strings and amounts.
  setLanguage(language);
  setCurrency(currency);
  const reminderTime = useDbQuery((d) => getSettings(d).reminderTime);
  useEffect(() => {
    // Re-arm (or cancel) the daily reminder on start and whenever the setting changes.
    scheduleDailyReminder(reminderTime).catch((e) => console.error('Reminder failed', e));
  }, [reminderTime, language]);
  // Keyed by language and currency: switching remounts the app so every screen redraws.
  return (
    <ThemeProvider key={`${language}-${currency}`} mode={mode}>
      {children}
    </ThemeProvider>
  );
}

function DatabaseError({ message }: { message: string }) {
  console.error('Database migration failed:', message);
  return <EmptyState emoji="⚠️" text={t('errors.database')} />;
}

SplashScreen.preventAutoHideAsync();
// The phone's language until the saved choice is read (e.g. for a database error message).
setLanguage(resolveLanguage('system', getLocales()[0]?.languageCode));

/** Keeps the tabs under a screen opened by a link (the home screen widget), so Back works. */
export const unstable_settings = { anchor: '(tabs)' };

const sheetOptions = { presentation: 'transparentModal', animation: 'slide_from_bottom' } as const;

function RootStack() {
  const { colors, isDark } = useTheme();
  useEffect(() => {
    // Root view behind screens and the keyboard, so transitions do not flash white.
    SystemUI.setBackgroundColorAsync(colors.bg);
  }, [colors.bg]);
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="category/[id]" options={{ animation: 'slide_from_right' }} />
        {[
          'settings',
          'categories',
          'recurring',
          'upcoming',
          'budgets',
          'import',
          'account/new',
          'account/[id]',
          'account/edit/[id]',
          'onboarding',
        ].map((name) => (
          <Stack.Screen key={name} name={name} options={{ animation: 'slide_from_right' }} />
        ))}
        {['transaction/new', 'transaction/[id]', 'transaction/copy', 'transfer/new'].map((name) => (
          <Stack.Screen key={name} name={name} options={sheetOptions} />
        ))}
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider mode="system">
        <DatabaseProvider onError={(error) => <DatabaseError message={error.message} />}>
          <ThemedApp>
            <AppLock>
              <ToastProvider>
                <RootStack />
              </ToastProvider>
            </AppLock>
          </ThemedApp>
        </DatabaseProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
