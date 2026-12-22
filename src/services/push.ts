import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

import { registerPushToken, unregisterPushToken } from '@/services/api';
import { loadPushToken, savePushToken } from '@/services/session';
import { secureDelete } from '@/services/secure-storage';
import { SESSION_KEYS } from '@/lib/session-model';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: true,
  }),
});

function projectId(): string | undefined {
  return (
    Constants.easConfig?.projectId ??
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId
  );
}

export async function registerForPush(_organizationId: string | null): Promise<string | null> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Pirilampo',
      importance: 5,
    });
  }

  if (!Device.isDevice && Platform.OS !== 'web') {
    return null;
  }

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') return null;

  try {
    const token = (
      await Notifications.getExpoPushTokenAsync(projectId() ? { projectId: projectId() } : undefined)
    ).data;
    await savePushToken(token);
    await registerPushToken(token, Platform.OS);
    return token;
  } catch {
    return null;
  }
}

export async function unregisterPush(): Promise<void> {
  const token = await loadPushToken();
  if (token) {
    await unregisterPushToken(token);
  }
  await secureDelete(SESSION_KEYS.pushToken);
}
