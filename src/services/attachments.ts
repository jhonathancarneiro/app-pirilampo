import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';

import { stripBase64Payload, validateAttachment } from '@/lib/attachments';
import { buildApiHeaders } from '@/lib/api-headers';
import { getApiBaseUrl } from '@/services/api';

export type PickedAttachment = {
  uri: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  contentBase64: string;
};

async function uriToBase64(uri: string, existing?: string | null): Promise<string> {
  if (existing) return stripBase64Payload(existing);
  if (uri.startsWith('data:')) return stripBase64Payload(uri);
  const file = new File(uri);
  return stripBase64Payload(await file.base64());
}

async function sizeOf(uri: string, fallback?: number | null): Promise<number> {
  if (typeof fallback === 'number' && fallback > 0) return fallback;
  try {
    const file = new File(uri);
    if (typeof file.size === 'number' && file.size > 0) return file.size;
  } catch {
    // segue com o fallback
  }
  return fallback ?? 0;
}

async function finalizePick(input: {
  uri: string;
  filename: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  base64?: string | null;
}): Promise<PickedAttachment> {
  const sizeBytes = await sizeOf(input.uri, input.sizeBytes);
  const checked = validateAttachment({
    filename: input.filename,
    mimeType: input.mimeType,
    sizeBytes,
  });
  if (!checked.ok) throw new Error(checked.message);
  return {
    uri: input.uri,
    filename: checked.filename,
    mimeType: checked.mimeType,
    sizeBytes: checked.sizeBytes,
    contentBase64: await uriToBase64(input.uri, input.base64),
  };
}

export async function pickChatImage(source: 'library' | 'camera'): Promise<PickedAttachment | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Permita o acesso à câmera para enviar uma foto.');
    }
  } else {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      throw new Error('Permita o acesso às fotos para enviar uma imagem.');
    }
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.8,
          base64: true,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.8,
          base64: true,
        });

  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  return finalizePick({
    uri: asset.uri,
    filename: asset.fileName || `foto-${Date.now()}.jpg`,
    mimeType: asset.mimeType || 'image/jpeg',
    sizeBytes: asset.fileSize,
    base64: asset.base64,
  });
}

export async function pickChatDocument(): Promise<PickedAttachment | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/pdf',
      'text/plain',
      'text/csv',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'image/*',
    ],
    copyToCacheDirectory: true,
    multiple: false,
    base64: true,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  return finalizePick({
    uri: asset.uri,
    filename: asset.name || `arquivo-${Date.now()}`,
    mimeType: asset.mimeType,
    sizeBytes: asset.size,
    base64: 'base64' in asset ? (asset as { base64?: string }).base64 : null,
  });
}

export async function openChatAttachment(options: {
  url?: string | null;
  filename?: string | null;
  mimeType?: string | null;
  token?: string | null;
  organizationId?: string | null;
}): Promise<void> {
  const url = options.url?.trim();
  if (!url) throw new Error('Este anexo ainda não tem um endereço para abrir.');

  const absolute = url.startsWith('http') ? url : `${getApiBaseUrl()}${url.startsWith('/') ? '' : '/'}${url}`;

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.open(absolute, '_blank');
    return;
  }

  try {
    const response = await fetch(absolute, {
      headers: buildApiHeaders({
        token: options.token,
        organizationId: options.organizationId,
        json: false,
      }),
    });
    if (response.ok) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      const safeName = (options.filename || 'anexo').replace(/[^\w.\-]+/g, '_');
      const file = new File(Paths.cache, safeName);
      if (file.exists) file.delete();
      file.create();
      file.write(bytes);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: options.mimeType || undefined,
          dialogTitle: options.filename || 'Anexo',
        });
        return;
      }
    }
  } catch {
    // cai para o navegador
  }

  await WebBrowser.openBrowserAsync(absolute);
}
