import { readReceiptLabel } from '../src/lib/read-receipt';

describe('indicador Visualizado', () => {
  const now = new Date('2026-12-23T15:00:00');

  it('mostra Visualizado só no Modo Equipe para mensagem da escola já lida', () => {
    expect(
      readReceiptLabel(
        { mode: 'staff', sender_kind: 'school', read_by_parent_at: '2026-12-23T14:05:00' },
        now,
      ),
    ).toBe('Visualizado às 14:05');
    expect(
      readReceiptLabel(
        { mode: 'staff', sender_kind: 'school', read_by_parent_at: '2026-12-22T09:10:00' },
        now,
      ),
    ).toBe('Visualizado em 22/12 09:10');
  });

  it('nunca devolve Visualizado no Modo Pais', () => {
    expect(
      readReceiptLabel(
        { mode: 'parent', sender_kind: 'school', read_by_parent_at: '2026-12-23T14:05:00' },
        now,
      ),
    ).toBeNull();
    expect(
      readReceiptLabel(
        { mode: 'parent', sender_kind: 'guardian', read_by_parent_at: '2026-12-23T14:05:00' },
        now,
      ),
    ).toBeNull();
  });

  it('omite o indicador quando a escola ainda não foi lida ou a mensagem é do responsável', () => {
    expect(readReceiptLabel({ mode: 'staff', sender_kind: 'school', read_by_parent_at: null }, now)).toBeNull();
    expect(
      readReceiptLabel(
        { mode: 'staff', sender_kind: 'guardian', read_by_parent_at: '2026-12-23T14:05:00' },
        now,
      ),
    ).toBeNull();
  });
});
