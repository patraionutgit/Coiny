import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/i18n';

import { IconButton } from './IconButton';
import { Text } from './Text';
import { useTheme } from './theme';
import { radius, spacing } from './tokens';
import { useKeyboardHeight } from './useKeyboardHeight';

type Props = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** A dialog in the middle of the screen instead of a sheet at the bottom. */
  centered?: boolean;
};

/** Bottom sheet over a dimmed scrim. Android back and tapping the scrim close it. */
export function Sheet({ visible, onClose, title, children, centered }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View
        style={{
          flex: 1,
          justifyContent: centered ? 'center' : 'flex-end',
          padding: centered ? spacing.xl : 0,
        }}>
        <Pressable
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: colors.scrim,
          }}
        />
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            borderBottomLeftRadius: centered ? radius.sheet : 0,
            borderBottomRightRadius: centered ? radius.sheet : 0,
            paddingHorizontal: spacing.xl,
            paddingTop: centered ? spacing.lg : spacing.sm,
            // Above the keyboard while typing, above the navigation bar otherwise.
            paddingBottom: centered
              ? spacing.xl
              : keyboard > 0
                ? keyboard + insets.bottom + spacing.md
                : insets.bottom + spacing.xl,
            maxHeight: '92%',
            gap: spacing.md,
          }}>
          {centered ? null : (
            <View
              style={{
                alignSelf: 'center',
                width: 40,
                height: 5,
                borderRadius: 3,
                backgroundColor: colors.borderStrong,
              }}
            />
          )}
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="screenTitle" style={{ fontSize: 20 }} accessibilityRole="header">
                {title}
              </Text>
              <IconButton icon={X} label={t('common.close')} variant="plain" onPress={onClose} />
            </View>
          ) : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}
