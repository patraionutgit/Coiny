import * as LocalAuthentication from 'expo-local-authentication';
import { Lock } from 'lucide-react-native';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { useDbQuery } from '@/db/DatabaseProvider';
import { t } from '@/i18n';
import { getSettings } from '@/repositories/settings';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { radius, spacing } from '@/ui/tokens';

import { useIsLocked } from './lockState';

/** Away longer than this → locked again on return. */
const RELOCK_AFTER_MS = 30_000;

/** Whether the phone has a screen lock (PIN, pattern, password or biometrics) to unlock with. */
export async function canUseAppLock(): Promise<boolean> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    return level !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

/** Asks for the fingerprint/face or the phone's own PIN. */
export async function unlockWithDevice(): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: t('lock.prompt'),
      cancelLabel: t('lock.cancel'),
      disableDeviceFallback: false,
    });
    return result.success;
  } catch {
    return false;
  }
}

/**
 * App lock setting: when on, the app opens locked and locks again after 30 s in the
 * background. The lock is drawn over the app, so the open screen is kept.
 */
export function AppLock({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const enabled = useDbQuery((d) => getSettings(d).appLock);
  // Locked only while the setting is on: turning it off in Settings unlocks at once, and turning
  // it on does not lock the running session.
  const [lockedFlag, setLockedFlag] = useState(enabled);
  const locked = enabled && lockedFlag;
  useLayoutEffect(() => useIsLocked.setState({ locked }), [locked]);
  const authenticating = useRef(false);
  const leftAt = useRef<number | null>(null);

  const unlock = useCallback(() => {
    if (authenticating.current) return;
    authenticating.current = true;
    unlockWithDevice().then((ok) => {
      authenticating.current = false;
      if (ok) setLockedFlag(false);
    });
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      // The system unlock prompt itself sends the app to the background: ignore that.
      if (authenticating.current || !enabled) return;
      if (state === 'background') leftAt.current = Date.now();
      if (state === 'active' && leftAt.current !== null) {
        const away = Date.now() - leftAt.current;
        leftAt.current = null;
        if (away > RELOCK_AFTER_MS) {
          setLockedFlag(true);
          unlock();
        }
      }
    });
    return () => sub.remove();
  }, [enabled, unlock]);

  // Ask right away when the app opens locked (once, on start).
  useEffect(() => {
    if (!lockedFlag) return;
    const timer = setTimeout(unlock, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {locked ? (
        <View
          accessibilityViewIsModal
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: colors.bg,
              alignItems: 'center',
              justifyContent: 'center',
              gap: spacing.lg,
              padding: spacing.xxl,
              zIndex: 10000,
              elevation: 100,
            },
          ]}>
          <View
            style={{
              width: 72,
              height: 72,
              borderRadius: 36,
              backgroundColor: colors.accentSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Lock size={32} color={colors.accentStrong} strokeWidth={2} />
          </View>
          <Text variant="screenTitle" accessibilityRole="header">
            {t('lock.title')}
          </Text>
          <Text color="textMuted" style={{ textAlign: 'center' }}>
            {t('lock.hint')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={unlock}
            style={{
              minHeight: 52,
              paddingHorizontal: spacing.xxl,
              borderRadius: radius.md,
              backgroundColor: colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Text variant="bodyStrong" color="onAccent">
              {t('lock.unlock')}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
