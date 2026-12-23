import {
  ALLOWED_ATTACHMENT_MIME_TYPES,
  MAX_ATTACHMENT_BYTES,
  formatFileSize,
  isImageAttachment,
  validateAttachment,
} from '../src/lib/attachments';

describe('validação de anexos no cliente', () => {
  it('usa o limite de 3 MB e exatamente os 15 MIME types do backend', () => {
    expect(MAX_ATTACHMENT_BYTES).toBe(3 * 1024 * 1024);
    expect(MAX_ATTACHMENT_BYTES).toBe(3_145_728);
    expect([...ALLOWED_ATTACHMENT_MIME_TYPES]).toEqual([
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
    ]);
  });

  it('aceita imagem, PDF, HEIC de iPhone e txt dentro de 3 MB', () => {
    expect(validateAttachment({ filename: 'foto.jpg', mimeType: 'image/jpeg', sizeBytes: 1200 }).ok).toBe(true);
    expect(validateAttachment({ filename: 'foto.heic', mimeType: 'image/heic', sizeBytes: 2048 }).ok).toBe(true);
    expect(validateAttachment({ filename: 'boletim.pdf', mimeType: 'application/pdf', sizeBytes: 2048 }).ok).toBe(true);
    expect(validateAttachment({ filename: 'recado.txt', mimeType: 'text/plain', sizeBytes: 80 }).ok).toBe(true);
    expect(isImageAttachment('image/heic', 'IMG_1001.HEIC')).toBe(true);
    expect(isImageAttachment('application/pdf', 'boletim.pdf')).toBe(false);
  });

  it('recusa tipo não permitido e arquivo acima de 3 MB', () => {
    const type = validateAttachment({ filename: 'virus.exe', mimeType: 'application/x-msdownload', sizeBytes: 100 });
    expect(type.ok).toBe(false);
    const extraImage = validateAttachment({ filename: 'foto.bmp', mimeType: 'image/bmp', sizeBytes: 100 });
    expect(extraImage.ok).toBe(false);
    const size = validateAttachment({
      filename: 'grande.pdf',
      mimeType: 'application/pdf',
      sizeBytes: MAX_ATTACHMENT_BYTES + 1,
    });
    expect(size.ok).toBe(false);
    if (!size.ok) expect(size.message).toContain('3 MB');
    expect(formatFileSize(MAX_ATTACHMENT_BYTES)).toBe('3.0 MB');
  });
});
