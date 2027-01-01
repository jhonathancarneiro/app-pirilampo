export type OrganizationLike = {
  id: string;
  name: string;
  slug?: string | null;
  logo_url?: string | null;
  role?: string | null;
  enabled_modules?: string[] | null;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function asOptionalString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

export function organizationFromParentMe(
  me: Record<string, unknown>,
  fallback: OrganizationLike,
): OrganizationLike {
  const branding = asRecord(me.organization);
  const id = String(branding?.id ?? me.organization_id ?? fallback.id ?? '');
  const name =
    asOptionalString(branding?.name) ??
    asOptionalString(fallback.name) ??
    asOptionalString(me.organization_name) ??
    'Escola';

  return {
    id,
    name,
    slug: asOptionalString(branding?.slug) ?? fallback.slug ?? null,
    logo_url: asOptionalString(branding?.logo_url) ?? fallback.logo_url ?? null,
    role: fallback.role ?? 'responsavel',
    enabled_modules: fallback.enabled_modules ?? null,
  };
}

/** Escolas em que o app deve pedir /api/parent/me: primeiro as de responsável, depois as do login. */
export function organizationsForParentProfile(
  parentOrganizations: OrganizationLike[] | null | undefined,
  authOrganizations: OrganizationLike[] | null | undefined,
): OrganizationLike[] {
  let list: OrganizationLike[] = [];
  for (const org of parentOrganizations ?? []) {
    if (org?.id) list = mergeOrganization(list, org);
  }
  if (list.length > 0) return list;
  for (const org of authOrganizations ?? []) {
    if (org?.id) list = mergeOrganization(list, org);
  }
  return list;
}

export function mergeOrganization<T extends OrganizationLike>(list: T[], next: OrganizationLike): T[] {
  if (!next.id) return list;
  const index = list.findIndex((item) => item.id === next.id);
  if (index < 0) return [...list, next as T];
  const current = list[index]!;
  const merged = {
    ...current,
    name: next.name || current.name,
    slug: next.slug ?? current.slug ?? null,
    logo_url: next.logo_url ?? current.logo_url ?? null,
    role: next.role ?? current.role ?? null,
    enabled_modules: next.enabled_modules ?? current.enabled_modules ?? null,
  } as T;
  return list.map((item, itemIndex) => (itemIndex === index ? merged : item));
}
