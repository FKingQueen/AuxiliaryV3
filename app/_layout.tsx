import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider, AuthContext } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';

export const unstable_settings = {
  anchor: '(tabs)',
};

function RootLayoutNav() {
  const { user, loading } = React.useContext(AuthContext);
  const router = useRouter();
  const prevAuthState = React.useRef<boolean | null>(null);

  console.log("RootLayoutNav - User:", user?.email || "No user", "Loading:", loading);

  useEffect(() => {
    if (loading) return;

    const isAuthenticated = !!user;

    // Only navigate when auth state actually changes (or on first load)
    if (prevAuthState.current !== isAuthenticated) {
      prevAuthState.current = isAuthenticated;

      if (isAuthenticated) {
        console.log("User authenticated, navigating to home");
        router.replace("/(tabs)");
      } else {
        console.log("No user, navigating to auth");
        router.replace("/auth");
      }
    }
  }, [user, loading]);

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
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <AuthProvider>
      <CartProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <RootLayoutNav />
          <StatusBar style="auto" />
        </ThemeProvider>
      </CartProvider>
    </AuthProvider>
  );
}
