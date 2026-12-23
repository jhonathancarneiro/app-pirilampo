import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';

import { chatNotificationBehavior, getOpenConversation, notificationData } from '@/lib/chatPush';
import { resolveExpoProjectId } from '@/lib/project-id';
import {
  registerPushToken,
  registerStaffPushToken,
  unregisterPushToken,
  unregisterStaffPushToken,
} from '@/services/api';
import { loadPushToken, savePushToken } from '@/services/session';
import { secureDelete } from '@/services/secure-storage';
import { SESSION_KEYS } from '@/lib/session-model';

export type PushRegistrationTarget = {
  hasParentAccess: boolean;
  parentOrganizationId: string | null;
  staffChatOrganizationIds: string[];
};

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

async function ensurePushPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Pirilampo',
      importance: 5,
    });
  }

  if (!Device.isDevice && Platform.OS !== 'web') {
    return false;
  }

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;
  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  return status === 'granted';
}

async function resolveExpoPushToken(): Promise<string | null> {
  const id = projectId();
  if (!id) {
    warnPush(
      'projectId do EAS não configurado. Defina extra.eas.projectId, easConfig.projectId ou EXPO_PUBLIC_EAS_PROJECT_ID.',
    );
  }
  const token = (await Notifications.getExpoPushTokenAsync(id ? { projectId: id } : undefined)).data;
  await savePushToken(token);
  return token;
}

export async function registerForPush(target: PushRegistrationTarget): Promise<string | null> {
  if (!(await ensurePushPermission())) return null;

  try {
    const token = await resolveExpoPushToken();
    if (!token) return null;

    if (target.hasParentAccess && target.parentOrganizationId) {
      try {
        await registerPushToken(token, Platform.OS, target.parentOrganizationId);
      } catch {
        // o registro da equipe segue mesmo se a rota dos pais falhar
      }
    }

    const deviceName = Device.modelName ?? Device.deviceName ?? null;
    for (const organizationId of target.staffChatOrganizationIds) {
      try {
        await registerStaffPushToken(token, organizationId, Platform.OS, deviceName);
      } catch {
        // 404 até o backend mergear; outros erros de uma escola não bloqueiam as demais.
      }
    }
    return token;
  } catch (error) {
    warnPush('Falha ao registrar o token Expo Push.', error);
    return null;
  }
}

export async function unregisterPush(target: {
  hasParentAccess?: boolean;
  parentOrganizationId?: string | null;
  staffChatOrganizationIds?: string[];
} = {}): Promise<void> {
  const token = await loadPushToken();
  if (token) {
    if (target.hasParentAccess && target.parentOrganizationId) {
      try {
        await unregisterPushToken(token, target.parentOrganizationId);
      } catch {
        // logout segue mesmo se a rota dos pais falhar
      }
    }
    for (const organizationId of target.staffChatOrganizationIds ?? []) {
      try {
        await unregisterStaffPushToken(token, organizationId);
      } catch {
        // 404 até o backend mergear
      }
    }
  }
  await secureDelete(SESSION_KEYS.pushToken);
}
