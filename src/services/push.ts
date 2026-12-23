import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

import { chatNotificationBehavior, getOpenConversation, notificationData } from '@/lib/chatPush';
import { resolveExpoProjectId } from '@/lib/project-id';
import { registerPushToken, unregisterPushToken } from '@/services/api';
import { loadPushToken, savePushToken } from '@/services/session';
import { secureDelete } from '@/services/secure-storage';
import { SESSION_KEYS } from '@/lib/session-model';

Notifications.setNotificationHandler({
  handleNotification: async (notification) =>
    chatNotificationBehavior(notificationData(notification), getOpenConversation()),
});

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return resolveExpoProjectId({
    expoConfigProjectId: extra?.eas?.projectId,
    easConfigProjectId: Constants.easConfig?.projectId,
    envProjectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID,
  });
}

function warnPush(message: string, error?: unknown) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    if (error !== undefined) {
      console.warn(`[push] ${message}`, error);
    } else {
      console.warn(`[push] ${message}`);
    }
  }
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

  const id = projectId();
  if (!id) {
    warnPush(
      'projectId do EAS não configurado. Defina extra.eas.projectId, easConfig.projectId ou EXPO_PUBLIC_EAS_PROJECT_ID.',
    );
  }

  try {
    const token = (await Notifications.getExpoPushTokenAsync(id ? { projectId: id } : undefined)).data;
    await savePushToken(token);
    await registerPushToken(token, Platform.OS);
    return token;
  } catch (error) {
    warnPush('Falha ao registrar o token Expo Push.', error);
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
