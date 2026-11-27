import { Check } from 'lucide-react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useTheme } from './theme';
import { radius, spacing } from './tokens';

export type ToastOptions = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Milliseconds; default 2.4 s, or 5 s when there is an action. */
  duration?: number;
};

type ToastState = ToastOptions & { id: number };

const ToastContext = createContext<(options: ToastOptions) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

/** Dark toast at the top of the screen, optionally with an action (e.g. "Anulează"). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);

  const show = useCallback((options: ToastOptions) => {
    counter.current += 1;
    setToast({ ...options, id: counter.current });
    AccessibilityInfo.announceForAccessibility(options.message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    if (timer.current) clearTimeout(timer.current);
    const duration = toast.duration ?? (toast.actionLabel ? 5000 : 2400);
    timer.current = setTimeout(() => setToast(null), duration);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [toast]);

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? <ToastView key={toast.id} toast={toast} onDone={() => setToast(null)} /> : null}
    </ToastContext.Provider>
  );
}

function ToastView({ toast, onDone }: { toast: ToastState; onDone: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      entering={FadeInUp.duration(200)}
      exiting={FadeOutUp.duration(200)}
      accessibilityRole="alert"
      style={{
        position: 'absolute',
        top: insets.top + spacing.md,
        left: spacing.xxl,
        right: spacing.xxl,
        backgroundColor: colors.dark,
        borderRadius: radius.md,
        paddingVertical: spacing.md + 2,
        paddingHorizontal: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm + 2,
        shadowColor: '#000',
        shadowOpacity: 0.3,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 12 },
        elevation: 60,
        zIndex: 9999,
      }}>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          backgroundColor: colors.income,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Check size={14} strokeWidth={3} color="#FFFFFF" />
      </View>
      <Text variant="bodyMedium" color="onDark" style={{ flex: 1 }} numberOfLines={3}>
        {toast.message}
      </Text>
      {toast.actionLabel ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => {
            toast.onAction?.();
            onDone();
          }}>
          <Text variant="bodyStrong" style={{ color: colors.toastAction }}>
            {toast.actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}
