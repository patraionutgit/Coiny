import { View, type ViewProps } from 'react-native';

import { useTheme } from './theme';
import { radius, spacing } from './tokens';

type Props = ViewProps & { padded?: boolean };

export function Card({ padded = true, style, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.card,
          padding: padded ? spacing.lg : 0,
        },
        style,
      ]}
    />
  );
}
