import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { useTheme } from './theme';
import { fontFamily, typography, type ColorTokens, type FontWeight, type TypographyVariant } from './tokens';

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  color?: keyof ColorTokens;
  weight?: FontWeight;
  /** Use tabular figures (all amounts). */
  tabular?: boolean;
  align?: TextStyle['textAlign'];
};

export function Text({
  variant = 'body',
  color = 'text',
  weight,
  tabular,
  align,
  style,
  ...rest
}: TextProps) {
  const { colors } = useTheme();
  const type = typography[variant];
  return (
    <RNText
      maxFontSizeMultiplier={2}
      {...rest}
      style={[
        {
          fontFamily: fontFamily[weight ?? type.weight],
          fontSize: type.fontSize,
          letterSpacing: type.letterSpacing,
          color: colors[color],
          textAlign: align,
        },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
    />
  );
}
