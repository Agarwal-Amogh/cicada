import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { Fraunces_500Medium_Italic, Fraunces_600SemiBold } from '@expo-google-fonts/fraunces';
import { Newsreader_400Regular, Newsreader_500Medium } from '@expo-google-fonts/newsreader';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Opening } from '@/components/Opening';
import { usePrivacyScreen } from '@/components/usePrivacyScreen';
import { DataProvider } from '@/data/DataProvider';
import { useScreenTelemetry } from '@/observability/useScreenTelemetry';
import { palettes } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // No screenshots, recordings or app-switcher thumbnails of the journal.
  usePrivacyScreen();
  // Each screen opened shows on the observability dashboard (the route name only, never its contents).
  useScreenTelemetry();
  const scheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const colors = palettes[scheme];
  const [loaded, error] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Newsreader_400Regular,
    Newsreader_500Medium,
    Fraunces_500Medium_Italic,
    Fraunces_600SemiBold,
  });

  // The opening screen hides the native splash once its first frame (the
  // same mark on the same ground) is ready.

  if (!loaded && !error) return null;

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  // Screens that grow out of what was tapped (MorphScreen) draw their own
  // opening over the screen below, so the stack adds no animation of its own.
  const morphing = { presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } } as const;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <ThemeProvider
        value={{ ...base, colors: { ...base.colors, background: colors.background, card: colors.surface, text: colors.text, border: colors.line, primary: colors.accent } }}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <DataProvider>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="write" options={morphing} />
            <Stack.Screen name="report" />
            <Stack.Screen name="sources" />
            <Stack.Screen name="entry/[id]" options={morphing} />
            <Stack.Screen name="deleted" />
            <Stack.Screen name="calendar" />
            <Stack.Screen name="patterns" />
            {/* Mind map pages draw their own way in: grown from a circle, or slid in from a list row. */}
            <Stack.Screen name="mind/[page]" options={morphing} />
            <Stack.Screen name="compose" options={{ animation: 'slide_from_bottom' }} />
          </Stack>
        </DataProvider>
        <Opening />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
