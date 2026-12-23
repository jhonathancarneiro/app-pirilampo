export const STAFF_ROLES = ['owner', 'admin', 'secretaria', 'pedagoga', 'professor'] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export type StaffPermissions = {
  can_chat: boolean;
  can_daily_agenda: boolean;
  can_attendance: boolean;
  can_occurrences: boolean;
  can_view_announcements: boolean;
  can_create_announcements: boolean;
  can_send_messages: boolean;
  can_receive_messages: boolean;
  can_view_all_conversations: boolean;
};

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  owner: 'Dono(a)',
  admin: 'Administrador(a)',
  secretaria: 'Secretaria',
  pedagoga: 'Pedagoga',
  professor: 'Professor(a)',
};

export function isStaffRole(value: string | null | undefined): value is StaffRole {
  return Boolean(value && (STAFF_ROLES as readonly string[]).includes(value));
}

export function isStaffAdminRole(role: string | null | undefined): boolean {
  return role === 'owner' || role === 'admin';
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 1 || value === '1') return true;
  if (value === 'false' || value === 0 || value === '0') return false;
  return fallback;
}

/** Permissões padrão alinhadas à matriz atual do backend, com chat liberado para a equipe. */
export function defaultPermissionsForRole(role: string | null | undefined): StaffPermissions {
  const staff = isStaffRole(role);
  const academic = role === 'owner' || role === 'admin' || role === 'pedagoga' || role === 'professor';
  const admin = isStaffAdminRole(role);
  return {
    can_chat: staff,
    can_daily_agenda: staff,
    can_attendance: academic,
    can_occurrences: academic,
    can_view_announcements: staff,
    can_create_announcements: staff && role !== 'professor',
    can_send_messages: staff,
    can_receive_messages: staff,
    can_view_all_conversations: admin,
  };
}

export function normalizeStaffPermissions(
  raw: unknown,
  role: string | null | undefined,
): StaffPermissions {
  const fallback = defaultPermissionsForRole(role);
  const admin = isStaffAdminRole(role);
  if (!raw || typeof raw !== 'object') return fallback;
  const record = raw as Record<string, unknown>;
  const canReceive = admin ? true : asBoolean(record.can_receive_messages, true);
  const canSend = admin ? true : asBoolean(record.can_send_messages, true);
  const canChat = asBoolean(record.can_chat, fallback.can_chat) && canReceive;
  return {
    can_chat: canChat,
    can_daily_agenda: asBoolean(record.can_daily_agenda, fallback.can_daily_agenda),
    can_attendance: asBoolean(record.can_attendance, fallback.can_attendance),
    can_occurrences: asBoolean(record.can_occurrences, fallback.can_occurrences),
    can_view_announcements: asBoolean(record.can_view_announcements, fallback.can_view_announcements),
    can_create_announcements: asBoolean(
      record.can_create_announcements,
      fallback.can_create_announcements,
    ),
    can_send_messages: canSend,
    can_receive_messages: canReceive,
    can_view_all_conversations: admin
      ? true
      : asBoolean(record.can_view_all_conversations, false),
  };
}

export function canCreateAnnouncements(permissions: StaffPermissions | null | undefined): boolean {
  return permissions?.can_create_announcements === true;
}

export function canSendStaffMessages(permissions: StaffPermissions | null | undefined): boolean {
  return permissions?.can_send_messages !== false;
}

export function canViewAllConversations(
  permissions: StaffPermissions | null | undefined,
  role?: string | null,
): boolean {
  if (isStaffAdminRole(role)) return true;
  return permissions?.can_view_all_conversations === true;
}

export function canManageTeamAccess(
  permissions: StaffPermissions | null | undefined,
  role?: string | null,
): boolean {
  return canViewAllConversations(permissions, role);
}

export function staffRoleLabel(role: string | null | undefined): string {
  if (isStaffRole(role)) return STAFF_ROLE_LABELS[role];
  return 'Equipe';
}
