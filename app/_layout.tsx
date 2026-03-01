import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider, AuthContext } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { ThemePreferenceProvider } from '@/context/ThemePreferenceContext';
import { FontSizeProvider } from '@/context/FontSizeContext';
import {
  requestLocalNotificationPermission,
  setupOrderStatusListener,
  stopOrderStatusListener,
  setupNotificationResponseListener,
} from '@/services/orderNotificationService';

export const unstable_settings = {
  anchor: '(tabs)',
};

function RootLayoutNav() {
  const { user, loading } = React.useContext(AuthContext);
  const router = useRouter();
  const prevAuthState = React.useRef<boolean | null>(null);
  const [notificationSubscription, setNotificationSubscription] = useState(null);

  console.log("RootLayoutNav - User:", user?.email || "No user", "Loading:", loading);

  useEffect(() => {
    if (loading) return;

    const isAuthenticated = !!user;

    // Only navigate when auth state actually changes (or on first load)
    if (prevAuthState.current !== isAuthenticated) {
      prevAuthState.current = isAuthenticated;

      if (isAuthenticated) {
        console.log("User authenticated, navigating to home");
        // Initialize real-time order notifications
        if (user?.uid || user?.id) {
          const userId = user.uid || user.id;
          try {
            // Request permission
            requestLocalNotificationPermission().then((hasPermission) => {
              console.log('✅ Notifications initialized:', hasPermission);

              // Start listening to order status changes
              setupOrderStatusListener(userId);

              // Listen for notification taps
              const subscription = setupNotificationResponseListener();
              setNotificationSubscription(subscription);
            });
          } catch (error) {
            console.error('❌ Error initializing notifications:', error);
          }
        }
        router.replace("/(tabs)");
      } else {
        console.log("No user, navigating to auth");
        // Cleanup listeners on logout
        stopOrderStatusListener();
        if (notificationSubscription) {
          notificationSubscription.remove();
          setNotificationSubscription(null);
        }
        router.replace("/auth");
      }
    }
  }, [user, loading, notificationSubscription]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="auth" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}

function InnerLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <RootLayoutNav />
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      <FontSizeProvider>
        <AuthProvider>
          <CartProvider>
            <InnerLayout />
          </CartProvider>
        </AuthProvider>
      </FontSizeProvider>
    </ThemePreferenceProvider>
  );
}
