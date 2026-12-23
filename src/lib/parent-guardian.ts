export type GuardianProfile = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
};

export type ParentProfileLike = {
  organization_id?: string | null;
  guardian?: GuardianProfile | null;
  guardians_by_organization?: Record<string, GuardianProfile> | null;
};

/** Guardian da escola ativa. Pais com filhos em várias escolas têm um vínculo por organização. */
export function guardianForOrganization(
  profile: ParentProfileLike | null | undefined,
  organizationId: string | null | undefined,
): GuardianProfile | null {
  if (!profile) return null;
  if (organizationId) {
    const scoped = profile.guardians_by_organization?.[organizationId];
    if (scoped) return scoped;
    if (profile.organization_id && profile.organization_id !== organizationId) {
      return null;
    }
  }
  return profile.guardian ?? null;
}

export function guardianIdForOrganization(
  profile: ParentProfileLike | null | undefined,
  organizationId: string | null | undefined,
): string | null {
  const id = guardianForOrganization(profile, organizationId)?.id?.trim();
  return id ? id : null;
}
