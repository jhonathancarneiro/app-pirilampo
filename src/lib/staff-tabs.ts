import type { StaffPermissions } from '@/lib/staff-permissions';

export const STAFF_TAB_ORDER = ['chat', 'agenda', 'chamada', 'ocorrencias', 'comunicados'] as const;

export type StaffTabName = (typeof STAFF_TAB_ORDER)[number];

export type StaffTabVisibility = Record<StaffTabName, boolean>;

const TAB_PERMISSION: Record<StaffTabName, keyof StaffPermissions> = {
  chat: 'can_chat',
  agenda: 'can_daily_agenda',
  chamada: 'can_attendance',
  ocorrencias: 'can_occurrences',
  comunicados: 'can_view_announcements',
};

export function staffTabVisibility(permissions: StaffPermissions | null | undefined): StaffTabVisibility {
  return {
    chat: permissions?.can_chat === true && permissions?.can_receive_messages !== false,
    agenda: permissions?.can_daily_agenda === true,
    chamada: permissions?.can_attendance === true,
    ocorrencias: permissions?.can_occurrences === true,
    comunicados: permissions?.can_view_announcements === true,
  };
}

export function visibleStaffTabs(permissions: StaffPermissions | null | undefined): StaffTabName[] {
  const visibility = staffTabVisibility(permissions);
  return STAFF_TAB_ORDER.filter((tab) => visibility[tab]);
}

export function firstAllowedStaffTab(permissions: StaffPermissions | null | undefined): StaffTabName {
  return visibleStaffTabs(permissions)[0] ?? 'chat';
}

export function staffTabHref(tab: StaffTabName): `/(staff)/${StaffTabName}` {
  return `/(staff)/${tab}`;
}

export function isStaffTabName(value: string | null | undefined): value is StaffTabName {
  return Boolean(value && (STAFF_TAB_ORDER as readonly string[]).includes(value));
}

export function staffTabPermissionKey(tab: StaffTabName): keyof StaffPermissions {
  return TAB_PERMISSION[tab];
}
