import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono';
import { View } from 'react-native';

import { AppStateProvider, useAppState } from '@/context/AppState';
import { ThemeProvider, useAppTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { ready, token, themePreference, setThemePreference } = useAppState();
  const segments = useSegments();
  const router = useRouter();

  return (
    <ThemeProvider preference={themePreference} onPreferenceChange={(preference) => void setThemePreference(preference)}>
      <Gate ready={ready} token={token} segments={segments} router={router} />
    </ThemeProvider>
  );
}

function Gate({
  ready,
  token,
  segments,
  router,
}: {
  ready: boolean;
  token: string | null;
  segments: string[];
  router: ReturnType<typeof useRouter>;
}) {
  const { colors, scheme } = useAppTheme();

  useEffect(() => {
    if (!ready) return;
    const onLogin = segments[0] === 'login';
    if (!token && !onLogin) router.replace('/login');
    if (token && onLogin) router.replace('/');
  }, [ready, token, segments, router]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_400Regular,
  });

  if (!fontsLoaded) return null;

  return (
    <AppStateProvider>
      <RootNavigator />
    </AppStateProvider>
  );
}
