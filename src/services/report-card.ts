import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { buildApiHeaders } from '@/lib/api-headers';
import { getApiBaseUrl, reportCardPdfUrl } from '@/services/api';

export async function downloadReportCardPdf(options: {
  studentId: string;
  token: string;
  organizationId: string | null;
}): Promise<string> {
  const urls = [
    reportCardPdfUrl(options.studentId),
    `${getApiBaseUrl()}/api/parent/children/${options.studentId}/report-card?format=pdf`,
  ];

  let lastError = 'Não foi possível baixar o boletim.';
  for (const url of urls) {
    const response = await fetch(url, {
      headers: buildApiHeaders({
        token: options.token,
        organizationId: options.organizationId,
        json: false,
      }),
    });
    if (!response.ok) {
      lastError = `Não foi possível baixar o boletim (${response.status}).`;
      continue;
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length < 5 || String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!) !== '%PDF') {
      lastError = 'O servidor não devolveu um PDF válido.';
      continue;
    }
    const file = new File(Paths.cache, `boletim-${options.studentId}.pdf`);
    if (file.exists) file.delete();
    file.create();
    file.write(bytes);
    return file.uri;
  }
  throw new Error(lastError);
}

export async function shareReportCard(uri: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.open(uri, '_blank');
    return;
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Compartilhar boletim',
      UTI: 'com.adobe.pdf',
    });
    return;
  }
  const file = new File(uri);
  if (await file.canPreview()) {
    await file.preview({ title: 'Boletim' });
  }
}
