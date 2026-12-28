import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { getBrandPalette } from '@/constants/theme';
import type { AppThemeMode, BrandPaletteValues } from '@/constants/theme';
import { authStorage } from '@/lib/secureStorage';

const THEME_STORAGE_KEY = 'garasi-prime.theme';

interface ThemeContextValue {
  mode: AppThemeMode;
  palette: BrandPaletteValues;
  isReady: boolean;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function AppThemeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<AppThemeMode>('light');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    void authStorage
      .getItem(THEME_STORAGE_KEY)
      .then((storedMode) => {
        if (isMounted && (storedMode === 'light' || storedMode === 'dark')) {
          setMode(storedMode);
        }
      })
      .catch((error: unknown) => {
        console.error('Failed to restore the saved app theme.', error);
      })
      .finally(() => {
        if (isMounted) setIsReady(true);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const nextMode = mode === 'light' ? 'dark' : 'light';
    setMode(nextMode);
    void authStorage.setItem(THEME_STORAGE_KEY, nextMode).catch((error: unknown) => {
      console.error('Failed to save the app theme preference.', error);
    });
  }, [mode]);

  const value = useMemo(
    () => ({
      mode,
      palette: getBrandPalette(mode),
      isReady,
      toggleTheme,
    }),
    [isReady, mode, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useAppTheme hanya dapat digunakan di dalam AppThemeProvider.');
  }
  return context;
}
