/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const BrandPalette = {
  ink: '#171719',
  gold: '#ffb21a',
  goldDeep: '#9a6200',
  goldSoft: '#fff3d6',
  cream: '#f7f5ef',
  surface: '#ffffff',
  line: '#e8e2d7',
  text: '#202124',
  muted: '#6b7280',
  onInk: '#ffffff',
  onInkMuted: '#cbd5e1',
  danger: '#b91c1c',
  dangerSoft: '#fef2f2',
  success: '#15803d',
  successSoft: '#dcfce7',
  warning: '#9a3412',
  warningSoft: '#fef3c7',
} as const;

export type BrandPaletteValues = Record<keyof typeof BrandPalette, string>;
export type AppThemeMode = 'light' | 'dark';

export const DarkBrandPalette: BrandPaletteValues = {
  ink: '#171719',
  gold: '#ffb21a',
  goldDeep: '#ffd27a',
  goldSoft: '#3a2d18',
  cream: '#111214',
  surface: '#1c1e22',
  line: '#34363c',
  text: '#f3f0e8',
  muted: '#a3a6ad',
  onInk: '#f3f0e8',
  onInkMuted: '#b8bbc1',
  danger: '#fca5a5',
  dangerSoft: '#3b1f22',
  success: '#86efac',
  successSoft: '#183426',
  warning: '#fdba74',
  warningSoft: '#3a2d18',
};

export function getBrandPalette(mode: AppThemeMode): BrandPaletteValues {
  return mode === 'dark' ? DarkBrandPalette : BrandPalette;
}

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
