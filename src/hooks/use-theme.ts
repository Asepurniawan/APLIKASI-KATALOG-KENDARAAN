/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { useAppTheme } from '@/contexts/ThemeContext';

export function useTheme() {
  const { palette } = useAppTheme();

  return {
    text: palette.text,
    background: palette.cream,
    backgroundElement: palette.surface,
    backgroundSelected: palette.goldSoft,
    textSecondary: palette.muted,
    link: palette.goldDeep,
  };
}
