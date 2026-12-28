import { useEffect } from 'react';
import { Alert, Platform } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useLocalSearchParams, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { BrandLoadingScreen } from '@/components/brand-loading-screen';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { AppThemeProvider, useAppTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/lib/supabase';
import '@/lib/setupNotificationHandler';

if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch((error: unknown) => {
    console.error('Failed to keep the native splash screen visible.', error);
  });
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <AuthProvider>
          <RootLayoutContent />
        </AuthProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

function RootLayoutContent() {
  const { mode, palette, isReady: isThemeReady } = useAppTheme();
  const router = useRouter();
  const segments = useSegments();
  const { next, vehicleId } = useLocalSearchParams<{
    next?: string;
    vehicleId?: string;
  }>();
  const {
    session,
    role,
    isLoading,
    isBiometricLocked,
    isAccountActive,
    authError,
    retryAuth,
    signOut,
    user,
  } = useAuth();

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const routeFromNotification = (
      notification: Notifications.Notification,
    ) => {
      const route = notification.request.content.data?.route;
      if (route === '/') {
        setTimeout(() => router.replace('/'), 300);
      } else if (route === '/notifications') {
        setTimeout(() => router.replace('/notifications'), 300);
      } else if (route === '/seller') {
        setTimeout(() => router.replace('/seller'), 300);
      } else if (route === '/showroom-application') {
        setTimeout(() => router.replace('/showroom-application'), 300);
      } else if (route === '/admin' && role === 'admin') {
        setTimeout(() => router.replace('/admin'), 300);
      } else if (route === '/admin-announcements' && role === 'admin') {
        setTimeout(() => router.replace('/admin-announcements'), 300);
      }
    };

    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        routeFromNotification(response.notification);
      });

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) routeFromNotification(response.notification);
    });

    return () => responseSubscription.remove();
  }, [role, router]);

  useEffect(() => {
    if (!user || Platform.OS === 'web') return;

    const channel = supabase
      .channel(`marketplace-push-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'app_notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload) => {
          const notification = payload.new as {
            title?: string;
            body?: string;
            route?: string;
            entity_id?: string | null;
          };
          if (!notification.title || !notification.body) return;

          void Notifications.getPermissionsAsync()
            .then((permission) => {
              if (!permission.granted) return;
              return Notifications.scheduleNotificationAsync({
                content: {
                  title: notification.title,
                  body: notification.body,
                  data: {
                    route: notification.route ?? '/notifications',
                    entityId: notification.entity_id ?? null,
                  },
                  sound: 'default',
                },
                trigger: null,
              });
            })
            .catch((error: unknown) => {
              console.warn(
                'Could not show a marketplace notification.',
                error,
              );
            });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user]);

  useEffect(() => {
    if (isLoading) return;

    const segment = segments[0];
    const isAuthRoute = segment === 'login' || segment === 'register';
    const isPublicRoute =
      isAuthRoute || segment === 'store' || segment === 'showrooms' || !segment;

    if (session && !isAccountActive) {
      void signOut()
        .then(() => router.replace('/login'))
        .catch((error: unknown) => {
          Alert.alert(
            'Akun dinonaktifkan',
            error instanceof Error
              ? error.message
              : 'Hubungi administrator untuk bantuan.',
          );
        });
      return;
    }

    if (!session && !isPublicRoute) {
      if (segment === 'checkout' && typeof vehicleId === 'string') {
        router.replace({
          pathname: '/login',
          params: { next: 'checkout', vehicleId },
        });
      } else {
        router.replace('/login');
      }
    } else if (session && isAuthRoute && !isBiometricLocked) {
      if (next === 'checkout' && typeof vehicleId === 'string') {
        router.replace({ pathname: '/checkout', params: { vehicleId } });
      } else {
        router.replace('/');
      }
    } else if (
      session &&
      (segment === 'admin' ||
        segment === 'admin-announcements' ||
        segment === 'users') &&
      role !== 'admin'
    ) {
      router.replace('/');
    }
  }, [
    isLoading,
    isBiometricLocked,
    isAccountActive,
    next,
    role,
    router,
    session,
    segments,
    signOut,
    vehicleId,
  ]);

  return (
    <ThemeProvider value={mode === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <SafeAreaView
        style={{ flex: 1, backgroundColor: palette.cream }}
        edges={['top', 'bottom']}>
        {!isThemeReady || isLoading ? (
          <BrandLoadingScreen />
        ) : authError ? (
          <BrandLoadingScreen error={authError} onRetry={retryAuth} />
        ) : (
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: palette.cream },
            }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="users" />
            <Stack.Screen name="dashboard" />
            <Stack.Screen name="notifications" />
            <Stack.Screen name="admin" />
            <Stack.Screen name="admin-announcements" />
            <Stack.Screen name="checkout" />
            <Stack.Screen name="seller" />
            <Stack.Screen name="showroom-application" />
            <Stack.Screen name="showrooms" />
            <Stack.Screen name="store" />
            <Stack.Screen name="notes" />
            <Stack.Screen name="camera" />
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
          </Stack>
        )}
      </SafeAreaView>
    </ThemeProvider>
  );
}
