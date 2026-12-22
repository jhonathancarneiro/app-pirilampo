export type ChildPermission = {
  student_id: string;
  organization_id?: string | null;
  is_financial_responsible?: boolean | null;
  can_receive_messages?: boolean | null;
};

export type QuickActionId = 'diario' | 'boletim' | 'pix' | 'tarefas' | 'mensagens';

export type QuickAction = {
  id: QuickActionId;
  label: string;
  href: string;
};

export function childrenForOrganization<T extends ChildPermission>(
  children: T[],
  organizationId: string | null | undefined,
): T[] {
  if (!organizationId) return children;
  return children.filter((child) => !child.organization_id || child.organization_id === organizationId);
}

/** Aba Financeiro e bloco do Início só aparecem com responsável financeiro na escola ativa. */
export function canViewFinance(
  children: ChildPermission[],
  organizationId?: string | null,
): boolean {
  return childrenForOrganization(children, organizationId).some(
    (child) => child.is_financial_responsible === true,
  );
}

export function canReceiveMessages(
  children: ChildPermission[],
  organizationId?: string | null,
  studentId?: string | null,
): boolean {
  const scoped = childrenForOrganization(children, organizationId);
  const target = studentId ? scoped.filter((child) => child.student_id === studentId) : scoped;
  return target.some((child) => child.can_receive_messages === true);
}

export function thirdQuickAction(canFinance: boolean): QuickAction {
  if (canFinance) {
    return { id: 'pix', label: 'Pix / Boletos', href: '/financeiro' };
  }
  return { id: 'tarefas', label: 'Tarefas', href: '/agenda?tab=tarefas' };
}

export function homeQuickActions(canFinance: boolean): QuickAction[] {
  return [
    { id: 'diario', label: 'Diário', href: '/agenda?tab=diario' },
    { id: 'boletim', label: 'Boletim', href: '/agenda?tab=boletim' },
    thirdQuickAction(canFinance),
    { id: 'mensagens', label: 'Mensagens', href: '/mensagens' },
  ];
}

export function visibleTabCount(canFinance: boolean): 4 | 5 {
  return canFinance ? 5 : 4;
}
