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

import { ChatPushBridge } from '@/components/ChatPushBridge';
import { AppStateProvider, useAppState } from '@/context/AppState';
import { firstAllowedStaffTab, staffTabHref } from '@/lib/staff-tabs';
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
  const { mode, staffPermissions, staffAccessBlock } = useAppState();

  useEffect(() => {
    if (!ready) return;
    const root = segments[0];
    const onLogin = root === 'login';
    const onBlocked = root === 'staff' && segments[1] === 'blocked';
    if (!token && !onLogin) router.replace('/login');
    if (token && onLogin) router.replace('/');
    if (!token) return;
    if (mode === 'staff' && staffAccessBlock && !onBlocked) {
      router.replace('/staff/blocked');
      return;
    }
    if (mode === 'staff' && !staffAccessBlock && onBlocked) {
      router.replace(staffTabHref(firstAllowedStaffTab(staffPermissions)));
      return;
    }
    if (mode === 'staff' && root === '(tabs)') {
      router.replace(staffTabHref(firstAllowedStaffTab(staffPermissions)));
    }
    if (mode === 'parent' && (root === '(staff)' || root === 'staff')) router.replace('/(tabs)');
  }, [ready, token, segments, router, mode, staffPermissions, staffAccessBlock]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <ChatPushBridge />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(staff)" />
        <Stack.Screen name="staff/thread" />
        <Stack.Screen name="staff/blocked" />
        <Stack.Screen name="staff/equipe" />
        <Stack.Screen name="staff/equipe-membro" />
        <Stack.Screen name="perfil" />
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
