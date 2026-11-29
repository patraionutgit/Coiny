import { Store, X } from 'lucide-react-native';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import type { VendorRow } from '@/db/schema';
import { t } from '@/i18n';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fontFamily, radius, spacing } from '@/ui/tokens';

/** Compact rounded pill button (account, date, repeat, fee, note). */
export function FieldPill({
  icon,
  label,
  onPress,
  accessibilityLabel,
}: {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 36,
        paddingHorizontal: spacing.md,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: colors.borderStrong,
        backgroundColor: colors.surface,
      }}>
      {icon}
      <Text variant="captionMedium" color="textBody" numberOfLines={1} style={{ maxWidth: 160 }}>
        {label}
      </Text>
    </Pressable>
  );
}

function inputStyle(colors: ReturnType<typeof useTheme>['colors']) {
  return {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    minHeight: 46,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 14,
  };
}

type VendorProps = {
  value: string;
  onChange: (value: string) => void;
  suggestions: readonly VendorRow[];
  /** Lets the sheet put the cursor here (right after a category is chosen). */
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
};

/** "Vânzător (opțional)" with a clear button and suggestion chips (hidden once there is text). */
export function VendorField({ value, onChange, suggestions, inputRef }: VendorProps) {
  const { colors } = useTheme();
  const showChips = value.trim() === '' && suggestions.length > 0;
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={[inputStyle(colors), { paddingLeft: 14, paddingRight: 4 }]}>
        <Store size={18} color={colors.textMuted} strokeWidth={2} />
        <TextInput
          ref={inputRef}
          testID="vendor-input"
          value={value}
          onChangeText={onChange}
          placeholder={t('add.vendor')}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t('add.vendor')}
          autoCapitalize="words"
          returnKeyType="done"
          maxLength={60}
          style={{
            flex: 1,
            fontFamily: fontFamily['400'],
            fontSize: 15,
            color: colors.text,
            paddingVertical: 10,
          }}
        />
        {value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('add.clearVendor')}
            onPress={() => onChange('')}
            style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <X size={16} strokeWidth={2.2} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {showChips ? (
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {suggestions.map((s) => (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              onPress={() => onChange(s.name)}
              style={{
                minHeight: 32,
                paddingHorizontal: spacing.md,
                borderRadius: radius.pill,
                backgroundColor: colors.accentSoft2,
                justifyContent: 'center',
              }}>
              <Text variant="caption" weight="500" color="accentStrong">
                {s.name}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

type NoteProps = {
  value: string;
  onChange: (value: string) => void;
};

/** Free-text note for the transaction. */
export function NoteField({ value, onChange }: NoteProps) {
  const { colors } = useTheme();
  return (
    <View style={[inputStyle(colors), { paddingHorizontal: 14 }]}>
      <TextInput
        testID="note-input"
        value={value}
        onChangeText={onChange}
        placeholder={t('add.note')}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={t('add.noteLabel')}
        returnKeyType="done"
        maxLength={200}
        style={{
          flex: 1,
          fontFamily: fontFamily['400'],
          fontSize: 15,
          color: colors.text,
          paddingVertical: 10,
        }}
      />
    </View>
  );
}
