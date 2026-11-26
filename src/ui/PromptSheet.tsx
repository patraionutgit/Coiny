import { useState } from 'react';
import { Pressable, TextInput } from 'react-native';

import { t } from '@/i18n';

import { Sheet } from './Sheet';
import { Text } from './Text';
import { useTheme } from './theme';
import { fontFamily, radius } from './tokens';

type PromptProps = {
  /** Button colour (default: accent). */
  color?: string;
  visible: boolean;
  title: string;
  initial: string;
  numeric?: boolean;
  onSubmit: (value: string) => void;
  onClose: () => void;
};

/** Small sheet with one text input (fee, note, budget). */
export function PromptSheet({ visible, title, initial, numeric, color, onSubmit, onClose }: PromptProps) {
  const { colors } = useTheme();
  const [text, setText] = useState(initial);
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <TextInput
        autoFocus
        value={text}
        onChangeText={setText}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        accessibilityLabel={title}
        onSubmitEditing={() => {
          onSubmit(text);
          onClose();
        }}
        style={{
          minHeight: 48,
          paddingHorizontal: 14,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.borderStrong,
          fontFamily: fontFamily['400'],
          fontSize: 16,
          color: colors.text,
        }}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          onSubmit(text);
          onClose();
        }}
        style={{
          height: 48,
          borderRadius: radius.md,
          backgroundColor: color ?? colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text variant="bodyStrong" color="onAccent">
          {t('add.done')}
        </Text>
      </Pressable>
    </Sheet>
  );
}
