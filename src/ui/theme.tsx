import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ColorTokens } from './tokens';

export type ThemeMode = 'light' | 'dark' | 'system';

type Theme = {
  colors: ColorTokens;
  isDark: boolean;
  /**
   * Background of a category's emoji tile. Light mode uses the stored pastel tint; dark mode
   * derives a muted tile from the category colour so pastels do not glare.
   */
  tileColor: (tint: string, color: string) => string;
};

const lightTile = (tint: string) => tint;
const darkTile = (_tint: string, color: string) => `${color}33`;

const ThemeContext = createContext<Theme>({ colors: lightColors, isDark: false, tileColor: lightTile });

/** Resolves the theme setting ('system' follows the phone) into colour tokens. */
export function ThemeProvider({ mode = 'system', children }: { mode?: ThemeMode; children: ReactNode }) {
  const system = useColorScheme();
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const value = useMemo(
    () => ({ colors: isDark ? darkColors : lightColors, isDark, tileColor: isDark ? darkTile : lightTile }),
    [isDark],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
