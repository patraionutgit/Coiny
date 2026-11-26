import { Directory, File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Store, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import type { VendorRow } from '@/db/schema';
import { t } from '@/i18n';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { fontFamily, radius, spacing } from '@/ui/tokens';
import { newId } from '@/utils/id';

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
};

/** "Vânzător (opțional)" with a clear button and suggestion chips (hidden once there is text). */
export function VendorField({ value, onChange, suggestions }: VendorProps) {
  const { colors } = useTheme();
  const showChips = value.trim() === '' && suggestions.length > 0;
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={[inputStyle(colors), { paddingLeft: 14, paddingRight: 4 }]}>
        <Store size={18} color={colors.textMuted} strokeWidth={2} />
        <TextInput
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

/** Copies a picked photo into the app's documents folder so it survives cache clean-up. */
async function keepReceipt(uri: string): Promise<string> {
  const dir = new Directory(Paths.document, 'receipts');
  if (!dir.exists) dir.create({ intermediates: true });
  const ext = /\.(\w+)$/.exec(uri)?.[1] ?? 'jpg';
  const dest = new File(dir, `${newId()}.${ext}`);
  await new File(uri).copy(dest);
  return dest.uri;
}

async function pickReceipt(source: 'camera' | 'gallery'): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('add.attachReceipt'), t('add.receiptDenied'));
      return null;
    }
  }
  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? undefined : result.assets[0];
  return asset ? keepReceipt(asset.uri) : null;
}

type NoteProps = {
  value: string;
  onChange: (value: string) => void;
  receiptUri: string | null;
  onReceipt: (uri: string | null) => void;
};

/** Note input with a camera button; an attached receipt shows as a thumbnail chip. */
export function NoteField({ value, onChange, receiptUri, onReceipt }: NoteProps) {
  const { colors } = useTheme();
  const attach = () =>
    Alert.alert(t('add.attachReceipt'), undefined, [
      { text: t('add.receiptCamera'), onPress: () => pickReceipt('camera').then((u) => u && onReceipt(u)) },
      { text: t('add.receiptGallery'), onPress: () => pickReceipt('gallery').then((u) => u && onReceipt(u)) },
      { text: t('add.keepEditing'), style: 'cancel' },
    ]);

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={[inputStyle(colors), { paddingLeft: 14, paddingRight: 6 }]}>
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('add.attachReceipt')}
          onPress={attach}
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: colors.surfaceMuted,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Camera size={18} color={colors.textBody} strokeWidth={2} />
        </Pressable>
      </View>
      {receiptUri ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            alignSelf: 'flex-start',
            gap: spacing.sm,
            padding: 4,
            paddingRight: 4,
            borderRadius: radius.pill,
            backgroundColor: colors.surfaceMuted,
          }}>
          <Image source={{ uri: receiptUri }} style={{ width: 28, height: 28, borderRadius: 14 }} />
          <Text variant="caption" weight="500" color="textBody">
            {t('add.receipt')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('add.removeReceipt')}
            onPress={() => onReceipt(null)}
            style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
            <X size={14} strokeWidth={2.2} color={colors.textMuted} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
