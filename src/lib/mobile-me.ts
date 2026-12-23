import type { AppMode } from '@/lib/session-model';
import { normalizeStaffAccess, type StaffAccess } from '@/lib/staff-access';
import {
  isStaffRole,
  normalizeStaffPermissions,
  type StaffPermissions,
  type StaffRole,
} from '@/lib/staff-permissions';

export type MobileUser = {
  id: string;
  email: string;
  name?: string | null;
};

export type ParentOrganization = {
  id: string;
  name: string;
  slug?: string | null;
  logo_url?: string | null;
};

export type StaffMembership = {
  organization_id: string;
  organization_name: string;
  organization_slug?: string | null;
  logo_url?: string | null;
  role: StaffRole;
  permissions: StaffPermissions;
  access: StaffAccess;
};

export type MobileMeResponse = {
  user: MobileUser;
  has_parent_access: boolean;
  parent_organizations: ParentOrganization[];
  staff_memberships: StaffMembership[];
};

export type AuthOrganizationLike = {
  id: string;
  name?: string | null;
  slug?: string | null;
  logo_url?: string | null;
  role?: string | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function emptyMobileMe(user?: Partial<MobileUser> | null): MobileMeResponse {
  return {
    user: {
      id: user?.id ?? '',
      email: user?.email ?? '',
      name: user?.name ?? null,
    },
    has_parent_access: false,
    parent_organizations: [],
    staff_memberships: [],
  };
}

function mapParentOrganization(raw: unknown): ParentOrganization | null {
  const record = asRecord(raw);
  if (!record) return null;
  const id = asString(record.id) ?? asString(record.organization_id);
  if (!id) return null;
  return {
    id,
    name: asString(record.name) ?? asString(record.organization_name) ?? 'Escola',
    slug: asString(record.slug) ?? asString(record.organization_slug),
    logo_url: asString(record.logo_url),
  };
}

function mapStaffMembership(raw: unknown): StaffMembership | null {
  const record = asRecord(raw);
  if (!record) return null;
  const organizationId = asString(record.organization_id) ?? asString(record.id);
  const role = asString(record.role);
  if (!organizationId || !isStaffRole(role)) return null;
  return {
    organization_id: organizationId,
    organization_name:
      asString(record.organization_name) ?? asString(record.name) ?? 'Escola',
    organization_slug: asString(record.organization_slug) ?? asString(record.slug),
    logo_url: asString(record.logo_url),
    role,
    permissions: normalizeStaffPermissions(record.permissions, role),
    access: normalizeStaffAccess(record.access),
  };
}

export function normalizeMobileMe(payload: unknown): MobileMeResponse {
  const record = asRecord(payload) ?? {};
  const userRecord = asRecord(record.user) ?? {};
  const parentOrganizations = asArray(record.parent_organizations)
    .map(mapParentOrganization)
    .filter((item): item is ParentOrganization => Boolean(item));
  const staffMemberships = asArray(record.staff_memberships)
    .map(mapStaffMembership)
    .filter((item): item is StaffMembership => Boolean(item));
  const hasParent =
    record.has_parent_access === true ||
    parentOrganizations.length > 0 ||
    asArray(record.children).length > 0;

  return {
    user: {
      id: asString(userRecord.id) ?? asString(record.user_id) ?? '',
      email: asString(userRecord.email) ?? asString(record.email) ?? '',
      name: asString(userRecord.name) ?? asString(record.name),
    },
    has_parent_access: hasParent,
    parent_organizations: parentOrganizations,
    staff_memberships: staffMemberships,
  };
}

export function mobileMeFromAuthAndParent(input: {
  authUser?: { id?: string | null; email?: string | null; name?: string | null } | null;
  authOrganizations?: AuthOrganizationLike[] | null;
  parentMe?: {
    user?: { id?: string | null; email?: string | null };
    organizations?: AuthOrganizationLike[] | null;
    organization?: AuthOrganizationLike | null;
    children?: unknown[] | null;
    guardian?: { name?: string | null; email?: string | null } | null;
  } | null;
}): MobileMeResponse {
  const parentOrgs = new Map<string, ParentOrganization>();
  const staff: StaffMembership[] = [];

  for (const org of input.authOrganizations ?? []) {
    if (!org?.id) continue;
    if (org.role === 'responsavel' || !org.role) {
      parentOrgs.set(org.id, {
        id: org.id,
        name: org.name?.trim() || 'Escola',
        slug: org.slug ?? null,
        logo_url: org.logo_url ?? null,
      });
    } else if (isStaffRole(org.role)) {
      staff.push({
        organization_id: org.id,
        organization_name: org.name?.trim() || 'Escola',
        organization_slug: org.slug ?? null,
        logo_url: org.logo_url ?? null,
        role: org.role,
        permissions: normalizeStaffPermissions(null, org.role),
        access: normalizeStaffAccess(null),
      });
    }
  }

  for (const org of input.parentMe?.organizations ?? []) {
    if (!org?.id) continue;
    parentOrgs.set(org.id, {
      id: org.id,
      name: org.name?.trim() || parentOrgs.get(org.id)?.name || 'Escola',
      slug: org.slug ?? parentOrgs.get(org.id)?.slug ?? null,
      logo_url: org.logo_url ?? parentOrgs.get(org.id)?.logo_url ?? null,
    });
  }

  if (input.parentMe?.organization?.id) {
    const org = input.parentMe.organization;
    parentOrgs.set(org.id, {
      id: org.id,
      name: org.name?.trim() || parentOrgs.get(org.id)?.name || 'Escola',
      slug: org.slug ?? parentOrgs.get(org.id)?.slug ?? null,
      logo_url: org.logo_url ?? parentOrgs.get(org.id)?.logo_url ?? null,
    });
  }

  const hasParent =
    parentOrgs.size > 0 || (input.parentMe?.children?.length ?? 0) > 0 || Boolean(input.parentMe?.guardian);

  return {
    user: {
      id: input.parentMe?.user?.id || input.authUser?.id || '',
      email: input.parentMe?.user?.email || input.authUser?.email || input.parentMe?.guardian?.email || '',
      name: input.parentMe?.guardian?.name || input.authUser?.name || null,
    },
    has_parent_access: hasParent,
    parent_organizations: [...parentOrgs.values()],
    staff_memberships: staff,
  };
}

export function hasStaffAccess(me: MobileMeResponse | null | undefined): boolean {
  return (me?.staff_memberships.length ?? 0) > 0;
}

export function hasParentAccess(me: MobileMeResponse | null | undefined): boolean {
  return Boolean(me?.has_parent_access) || (me?.parent_organizations.length ?? 0) > 0;
}

export function canSwitchMode(me: MobileMeResponse | null | undefined): boolean {
  return hasStaffAccess(me) && hasParentAccess(me);
}

export function organizationCount(me: MobileMeResponse | null | undefined): number {
  const ids = new Set<string>();
  for (const org of me?.parent_organizations ?? []) ids.add(org.id);
  for (const membership of me?.staff_memberships ?? []) ids.add(membership.organization_id);
  return ids.size;
}

export function canSwitchSchoolOrMode(me: MobileMeResponse | null | undefined): boolean {
  return canSwitchMode(me) || organizationCount(me) > 1;
}

/** Só equipe → staff. Só responsável → parent. Ambos → preferência persistida ou parent. */
export function resolveInitialMode(
  me: MobileMeResponse,
  persisted?: AppMode | null,
): AppMode {
  const staff = hasStaffAccess(me);
  const parent = hasParentAccess(me);
  if (staff && !parent) return 'staff';
  if (parent && !staff) return 'parent';
  if (persisted === 'staff' && staff) return 'staff';
  if (persisted === 'parent' && parent) return 'parent';
  if (parent) return 'parent';
  if (staff) return 'staff';
  return 'parent';
}

export function membershipForOrganization(
  me: MobileMeResponse | null | undefined,
  organizationId: string | null | undefined,
): StaffMembership | null {
  if (!me || !organizationId) return me?.staff_memberships[0] ?? null;
  return me.staff_memberships.find((item) => item.organization_id === organizationId) ?? null;
}

export function organizationsForMode(
  me: MobileMeResponse | null | undefined,
  mode: AppMode,
): ParentOrganization[] {
  if (!me) return [];
  if (mode === 'staff') {
    return me.staff_memberships.map((item) => ({
      id: item.organization_id,
      name: item.organization_name,
      slug: item.organization_slug ?? null,
      logo_url: item.logo_url ?? null,
    }));
  }
  return me.parent_organizations;
}

export function resolveActiveOrganizationId(
  me: MobileMeResponse,
  mode: AppMode,
  preferred?: string | null,
): string | null {
  const orgs = organizationsForMode(me, mode);
  if (preferred && orgs.some((org) => org.id === preferred)) return preferred;
  return orgs[0]?.id ?? null;
}
