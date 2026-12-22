import type { StatusKey } from '@/theme/tokens';

const BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatCurrency(value: number | string | null | undefined): string {
  const amount = typeof value === 'string' ? Number(value) : value;
  if (amount == null || !Number.isFinite(amount)) return 'R$ 0,00';
  return BRL.format(amount);
}

export function formatDateBR(value: string | null | undefined): string {
  if (!value) return '—';
  const iso = value.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return value;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatDateTimeBR(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return formatDateBR(value);
  const day = formatDateBR(value.includes('T') ? value : `${value}T12:00:00`);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  if (!value.includes('T') && !value.includes(' ')) return day;
  return `${day} · ${hours}:${minutes}`;
}

export function todayISO(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, (month ?? 1) - 1, (day ?? 1) + days);
  return todayISO(date);
}

export function weekdayShort(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  return ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'][date.getDay()] ?? '';
}

export function daysUntil(dueDate: string | null | undefined, today: string = todayISO()): number | null {
  if (!dueDate) return null;
  const due = dueDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return null;
  const dueMs = Date.parse(`${due}T00:00:00`);
  const todayMs = Date.parse(`${today}T00:00:00`);
  return Math.round((dueMs - todayMs) / 86_400_000);
}

export function mapBillingStatus(
  rawStatus: string | null | undefined,
  dueDate: string | null | undefined,
  today: string = todayISO(),
): StatusKey {
  const status = (rawStatus ?? '').toLowerCase();
  if (status === 'pago' || status === 'paid' || status === 'received' || status === 'confirmed') return 'paid';
  if (status === 'cancelado' || status === 'cancelled' || status === 'canceled') return 'cancelled';
  if (status === 'parcial' || status === 'partial') return 'partial';

  const remaining = daysUntil(dueDate, today);
  if (status === 'atrasado' || status === 'overdue' || (remaining != null && remaining < 0)) return 'overdue';
  if (remaining != null && remaining <= 3) return 'soon';
  return 'due';
}

export function statusLabel(status: StatusKey): string {
  const labels: Record<StatusKey, string> = {
    paid: 'Pago',
    due: 'Em aberto',
    soon: 'Vence em breve',
    overdue: 'Vencido',
    partial: 'Parcial',
    cancelled: 'Cancelado',
  };
  return labels[status];
}

export function firstName(fullName: string | null | undefined): string {
  const trimmed = (fullName ?? '').trim();
  if (!trimmed) return 'aluno';
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

export function initials(fullName: string | null | undefined): string {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function greetingForHour(hour: number): string {
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function monthYearLabel(monthYear: string | null | undefined): string {
  if (!monthYear) return 'Mensalidade';
  const match = /^(\d{4})-(\d{2})$/.exec(monthYear);
  if (!match) return monthYear;
  const months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];
  const index = Number(match[2]) - 1;
  return `Mensalidade · ${months[index] ?? match[2]}`;
}
