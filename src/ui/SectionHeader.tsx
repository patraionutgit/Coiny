import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { spacing } from './tokens';

type Props = { title: string; actionLabel?: string; onAction?: () => void };

export function SectionHeader({ title, actionLabel, onAction }: Props) {
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: spacing.xxl,
        marginBottom: spacing.md,
      }}>
      <Text variant="sectionTitle" accessibilityRole="header">
        {title}
      </Text>
      {actionLabel ? (
        <Pressable accessibilityRole="link" onPress={onAction} hitSlop={12}>
          <Text variant="captionMedium" color="accent" weight="600">
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
