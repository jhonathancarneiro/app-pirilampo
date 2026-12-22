export const AGENDA_TABS = ['diario', 'boletim', 'tarefas', 'ocorrencias'] as const;

export type AgendaTab = (typeof AGENDA_TABS)[number];

export function isAgendaTab(value: string | null | undefined): value is AgendaTab {
  return AGENDA_TABS.includes(value as AgendaTab);
}

export function resolveAgendaTab(
  value: string | string[] | null | undefined,
  fallback: AgendaTab = 'diario',
): AgendaTab {
  const raw = Array.isArray(value) ? value[0] : value;
  return isAgendaTab(raw) ? raw : fallback;
}
