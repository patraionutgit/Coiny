import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import * as SystemUI from 'expo-system-ui';

import { DatabaseProvider, useDbQuery } from '@/db/DatabaseProvider';
import { AppLock } from '@/features/lock/AppLock';
import { scheduleDailyReminder } from '@/features/reminders/reminders';
import { getSettings } from '@/repositories/settings';
import { t } from '@/i18n';
import { EmptyState } from '@/ui/EmptyState';
import { ThemeProvider, useTheme } from '@/ui/theme';
import { ToastProvider } from '@/ui/Toast';

/** Applies the theme chosen in Setări (Sistem / Luminos / Întunecat). */
function ThemedApp({ children }: { children: React.ReactNode }) {
  const mode = useDbQuery((d) => getSettings(d).theme);
  const reminderTime = useDbQuery((d) => getSettings(d).reminderTime);
  useEffect(() => {
    // Re-arm (or cancel) the daily reminder on start and whenever the setting changes.
    scheduleDailyReminder(reminderTime).catch((e) => console.error('Reminder failed', e));
  }, [reminderTime]);
  return <ThemeProvider mode={mode}>{children}</ThemeProvider>;
}

function DatabaseError({ message }: { message: string }) {
  console.error('Database migration failed:', message);
  return <EmptyState emoji="⚠️" text={t('errors.database')} />;
}

SplashScreen.preventAutoHideAsync();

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
