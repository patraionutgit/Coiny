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

import { DatabaseProvider } from '@/db/DatabaseProvider';
import { t } from '@/i18n';
import { EmptyState } from '@/ui/EmptyState';
import { ThemeProvider, useTheme } from '@/ui/theme';
import { ToastProvider } from '@/ui/Toast';

function DatabaseError({ message }: { message: string }) {
  console.error('Database migration failed:', message);
  return <EmptyState emoji="⚠️" text={t('errors.database')} />;
}

SplashScreen.preventAutoHideAsync();

const sheetOptions = { presentation: 'transparentModal', animation: 'slide_from_bottom' } as const;

function RootStack() {
  const { colors, isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="category/[id]" options={{ animation: 'slide_from_right' }} />
        {['settings', 'categories', 'account/new', 'account/[id]', 'account/edit/[id]', 'onboarding'].map(
          (name) => (
            <Stack.Screen key={name} name={name} options={{ animation: 'slide_from_right' }} />
          ),
        )}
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
      <ThemeProvider mode="light">
        <DatabaseProvider onError={(error) => <DatabaseError message={error.message} />}>
          <ToastProvider>
            <RootStack />
          </ToastProvider>
        </DatabaseProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
