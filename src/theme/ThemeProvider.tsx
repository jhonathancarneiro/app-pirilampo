import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { resolveColorScheme, type ThemePreference } from '@/lib/session-model';
import {
  mobileElevation,
  mobileRadii,
  mobileSpacing,
  mobileThemes,
  mobileTouchTargets,
  mobileTypography,
  type ColorSchemeMode,
  type MobileTheme,
} from '@/theme/tokens';

type ThemeContextValue = {
  preference: ThemePreference;
  scheme: ColorSchemeMode;
  colors: MobileTheme;
  spacing: typeof mobileSpacing;
  radii: typeof mobileRadii;
  typography: typeof mobileTypography;
  touch: typeof mobileTouchTargets;
  elevation: (typeof mobileElevation)[ColorSchemeMode];
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  preference,
  onPreferenceChange,
  children,
}: {
  preference: ThemePreference;
  onPreferenceChange: (preference: ThemePreference) => void;
  children: ReactNode;
}) {
  const system = useColorScheme();
  const scheme = resolveColorScheme(preference, system === 'dark' ? 'dark' : 'light');

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      scheme,
      colors: mobileThemes[scheme],
      spacing: mobileSpacing,
      radii: mobileRadii,
      typography: mobileTypography,
      touch: mobileTouchTargets,
      elevation: mobileElevation[scheme],
      setPreference: onPreferenceChange,
    }),
    [preference, scheme, onPreferenceChange],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme precisa do ThemeProvider');
  return ctx;
}
