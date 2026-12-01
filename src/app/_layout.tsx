import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { Newsreader_400Regular, Newsreader_500Medium } from '@expo-google-fonts/newsreader';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LockGate } from '@/components/lock/LockGate';
import { OnboardingGate } from '@/components/lock/OnboardingGate';
import { usePrivacyScreen } from '@/components/usePrivacyScreen';
import { DataProvider } from '@/data/DataProvider';
import { palettes } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // No screenshots, recordings or app-switcher thumbnails of the journal.
  usePrivacyScreen();
  const scheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const colors = palettes[scheme];
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Newsreader_400Regular,
    Newsreader_500Medium,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <ThemeProvider
        value={{ ...base, colors: { ...base.colors, background: colors.background, card: colors.surface, text: colors.text, border: colors.line, primary: colors.accent } }}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <DataProvider>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="write" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="report" />
            <Stack.Screen name="sources" />
            <Stack.Screen name="habits" />
            <Stack.Screen name="entry/[id]" />
            <Stack.Screen name="deleted" />
            <Stack.Screen name="calendar" />
            <Stack.Screen name="patterns" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="lock-settings" />
            <Stack.Screen name="compose" options={{ animation: 'slide_from_bottom' }} />
          </Stack>
          <OnboardingGate />
          <LockGate />
        </DataProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
