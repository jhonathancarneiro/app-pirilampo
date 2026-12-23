import type { StaffMembership } from '@/lib/mobile-me';

export const PARENT_PUSH_TOKEN_REGISTER_PATHS = [
  '/api/parent/push-tokens',
  '/api/parent/push-token',
] as const;

export const STAFF_PUSH_TOKEN_PATHS = [
  '/api/mobile/push-tokens',
  '/api/mobile/push-token',
] as const;

export function isIgnorablePushTokenStatus(status: number): boolean {
  return status === 404 || status === 405;
}

export function parentPushOrganizationId(
  parentOrganizations: { id: string }[] | null | undefined,
  activeOrganizationId: string | null | undefined,
): string | null {
  const ids = (parentOrganizations ?? []).map((organization) => organization.id).filter(Boolean);
  if (activeOrganizationId && ids.includes(activeOrganizationId)) return activeOrganizationId;
  return ids[0] ?? null;
}

export function staffChatOrganizationIds(
  memberships: StaffMembership[] | null | undefined,
): string[] {
  const ids = new Set<string>();
  for (const membership of memberships ?? []) {
    if (membership.permissions?.can_chat && membership.organization_id) {
      ids.add(membership.organization_id);
    }
  }
  return [...ids];
}

export function staffPushTokenPayload(
  expoPushToken: string,
  platform?: string | null,
  deviceName?: string | null,
): { expo_push_token: string; platform?: string; device_name?: string } {
  const body: { expo_push_token: string; platform?: string; device_name?: string } = {
    expo_push_token: expoPushToken,
  };
  if (platform) body.platform = platform;
  if (deviceName) body.device_name = deviceName;
  return body;
}
