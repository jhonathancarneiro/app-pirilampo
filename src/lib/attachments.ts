export const MAX_ATTACHMENT_BYTES = 3 * 1024 * 1024;

export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
] as const;

export const IMAGE_ATTACHMENT_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
] as const;

const MIME_ALIASES: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/heic-sequence': 'image/heic',
  'image/heif-sequence': 'image/heif',
  'application/csv': 'text/csv',
  'text/comma-separated-values': 'text/csv',
};

const EXTENSION_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
  pdf: 'application/pdf',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export type AttachmentCandidate = {
  filename?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
};

export type AttachmentValidation =
  | { ok: true; filename: string; mimeType: string; sizeBytes: number }
  | { ok: false; message: string };

export function extensionOf(filename: string | null | undefined): string {
  const name = (filename ?? '').trim().toLowerCase();
  const index = name.lastIndexOf('.');
  if (index < 0) return '';
  return name.slice(index + 1);
}

export function canonicalMimeType(mimeType?: string | null): string {
  const mime = (mimeType ?? '').trim().toLowerCase();
  return MIME_ALIASES[mime] ?? mime;
}

export function inferMimeType(filename?: string | null, mimeType?: string | null): string {
  const mime = canonicalMimeType(mimeType);
  if (mime && mime !== 'application/octet-stream') return mime;
  return EXTENSION_MIME[extensionOf(filename)] ?? mime;
}

export function isImageMime(mimeType: string | null | undefined): boolean {
  const mime = canonicalMimeType(mimeType);
  return (IMAGE_ATTACHMENT_MIME_TYPES as readonly string[]).includes(mime);
}

export function isImageAttachment(mimeType?: string | null, filename?: string | null): boolean {
  if (isImageMime(inferMimeType(filename, mimeType))) return true;
  return ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif'].includes(extensionOf(filename));
}

export function isAllowedAttachmentType(filename?: string | null, mimeType?: string | null): boolean {
  const mime = inferMimeType(filename, mimeType);
  return (ALLOWED_ATTACHMENT_MIME_TYPES as readonly string[]).includes(mime);
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateAttachment(input: AttachmentCandidate): AttachmentValidation {
  const filename = (input.filename ?? '').trim() || 'arquivo';
  const mimeType = inferMimeType(filename, input.mimeType);
  const sizeBytes = typeof input.sizeBytes === 'number' && Number.isFinite(input.sizeBytes) ? input.sizeBytes : 0;

  if (!isAllowedAttachmentType(filename, mimeType)) {
    return {
      ok: false,
      message: 'Envie uma imagem, PDF, documento, planilha, apresentação ou arquivo .txt/.csv.',
    };
  }
  if (sizeBytes <= 0) {
    return { ok: false, message: 'Não foi possível ler o tamanho do arquivo. Tente outro anexo.' };
  }
  if (sizeBytes > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      message: `O arquivo tem ${formatFileSize(sizeBytes)}. O limite é 3 MB.`,
    };
  }
  return { ok: true, filename, mimeType: mimeType || 'application/octet-stream', sizeBytes };
}

export function stripBase64Payload(value: string): string {
  const trimmed = value.trim();
  const marker = 'base64,';
  const index = trimmed.indexOf(marker);
  return index >= 0 ? trimmed.slice(index + marker.length) : trimmed;
}
