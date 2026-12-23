import { MAX_ATTACHMENT_BYTES, formatFileSize, validateAttachment } from '../src/lib/attachments';

describe('validação de anexos no cliente', () => {
  it('aceita imagem, PDF e txt dentro de 4 MB', () => {
    expect(validateAttachment({ filename: 'foto.jpg', mimeType: 'image/jpeg', sizeBytes: 1200 }).ok).toBe(true);
    expect(validateAttachment({ filename: 'boletim.pdf', mimeType: 'application/pdf', sizeBytes: 2048 }).ok).toBe(true);
    expect(validateAttachment({ filename: 'recado.txt', mimeType: 'text/plain', sizeBytes: 80 }).ok).toBe(true);
  });

  it('recusa tipo não permitido e arquivo acima de 4 MB', () => {
    const type = validateAttachment({ filename: 'virus.exe', mimeType: 'application/x-msdownload', sizeBytes: 100 });
    expect(type.ok).toBe(false);
    const size = validateAttachment({
      filename: 'grande.pdf',
      mimeType: 'application/pdf',
      sizeBytes: MAX_ATTACHMENT_BYTES + 1,
    });
    expect(size.ok).toBe(false);
    if (!size.ok) expect(size.message).toContain('4 MB');
    expect(formatFileSize(MAX_ATTACHMENT_BYTES)).toBe('4.0 MB');
  });
});
