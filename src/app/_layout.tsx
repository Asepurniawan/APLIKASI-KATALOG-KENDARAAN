import { useEffect } from 'react';
import { ActivityIndicator, View, useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import '@/lib/setupNotificationHandler';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutContent />
    </AuthProvider>
  );
}

function RootLayoutContent() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const segments = useSegments();
  const { session, role, isLoading, isBiometricLocked } = useAuth();

  useEffect(() => {
    const routeFromNotification = (
      notification: Notifications.Notification,
    ) => {
      const route = notification.request.content.data?.route;
      if (route === '/notifications' || route === '/') {
        setTimeout(() => router.replace(route), 300);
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
  }, [router]);

  useEffect(() => {
    if (isLoading) return;

    const segment = segments[0];
    const isPublicRoute = segment === 'login' || segment === 'register';

    if (!session && !isPublicRoute) {
      router.replace('/login');
    } else if (session && isPublicRoute && !isBiometricLocked) {
      router.replace('/');
    } else if (
      session &&
      (segment === 'admin' || segment === 'users') &&
      role !== 'admin'
    ) {
      router.replace('/');
    }
  }, [isLoading, isBiometricLocked, role, router, session, segments]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      {isLoading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f6f4ef' }}>
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: '#f6f4ef' },
          }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="users" />
          <Stack.Screen name="dashboard" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="admin" />
          <Stack.Screen name="checkout" />
          <Stack.Screen name="notes" />
          <Stack.Screen name="camera" />
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
        </Stack>
      )}
    </ThemeProvider>
  );
}
