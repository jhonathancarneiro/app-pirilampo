import type { AppMode } from '@/lib/session-model';

export type ReadReceiptInput = {
  mode: AppMode | string | null | undefined;
  sender_kind?: string | null;
  read_by_parent_at?: string | null;
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatReadReceiptTime(value: string, now: Date = new Date()): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return `${hours}:${minutes}`;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${hours}:${minutes}`;
}

/** Indicador "Visualizado" só no Modo Equipe, em mensagem da escola já lida pelo responsável. */
export function readReceiptLabel(input: ReadReceiptInput, now: Date = new Date()): string | null {
  if (input.mode !== 'staff') return null;
  if (input.sender_kind !== 'school') return null;
  if (!input.read_by_parent_at) return null;
  const formatted = formatReadReceiptTime(input.read_by_parent_at, now);
  if (!formatted) return null;
  const date = new Date(input.read_by_parent_at);
  const sameDay =
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  return sameDay ? `Visualizado às ${formatted}` : `Visualizado em ${formatted}`;
}
