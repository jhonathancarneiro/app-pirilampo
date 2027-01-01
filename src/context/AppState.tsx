import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState as RNAppState } from 'react-native';

import {
  canSwitchMode,
  canSwitchSchoolOrMode,
  membershipForOrganization,
  organizationsForMode,
  resolveActiveOrganizationId,
  resolveInitialMode,
  type MobileMeResponse,
  type StaffMembership,
} from '@/lib/mobile-me';
import { guardianForOrganization, type GuardianProfile } from '@/lib/parent-guardian';
import { canReceiveMessages, canViewFinance, childrenForOrganization } from '@/lib/permissions';
import { parentPushOrganizationId, staffChatOrganizationIds } from '@/lib/push-token-paths';
import type { AppMode, ThemePreference } from '@/lib/session-model';
import {
  resolveStaffAccessBlock,
  staffAccessErrorCode,
  type StaffAccessApiErrorLike,
  type StaffAccessBlock,
} from '@/lib/staff-access';
import {
  canSendStaffMessages,
  canManageTeamAccess,
  canViewAllConversations,
  type StaffPermissions,
} from '@/lib/staff-permissions';
import {
  fetchMobileMe,
  fetchParentProfile,
  fetchUnreadCounts,
  login as apiLogin,
  setApiSession,
  setNeonJwtListener,
  setNeonSessionExpiredListener,
  setStaffAccessErrorListener,
  type Child,
  type Organization,
  type ParentMe,
  type UnreadCounts,
} from '@/services/api';
import {
  clearSession,
  loadSession,
  saveActiveContext,
  saveAppMode,
  saveThemePreference,
  saveToken,
} from '@/services/session';
import { registerForPush, unregisterPush } from '@/services/push';
import { isNeonAuthProvider } from '@/lib/auth-provider';
import {
  NEON_JWT_NETWORK_RETRY_MS,
  scheduleNeonJwtRefresh,
} from '@/lib/neon-jwt';
import { logoutNeon, refreshNeonJwtShared } from '@/services/neon-auth';

type AppStateValue = {
  ready: boolean;
  token: string | null;
  mode: AppMode;
  mobileMe: MobileMeResponse | null;
  profile: ParentMe | null;
  organizations: Organization[];
  children: Child[];
  activeOrganization: Organization | null;
  activeChild: Child | null;
  staffMembership: StaffMembership | null;
  staffPermissions: StaffPermissions | null;
  staffAccessBlock: StaffAccessBlock | null;
  activeGuardian: GuardianProfile | null;
  canFinance: boolean;
  canChat: boolean;
  canSendMessages: boolean;
  canViewAllConversations: boolean;
  canManageTeamAccess: boolean;
  canSwitchProfile: boolean;
  canSwitchContext: boolean;
  unread: UnreadCounts | null;
  themePreference: ThemePreference;
  error: string | null;
  contextEpoch: number;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  selectChild: (organizationId: string, studentId: string) => Promise<void>;
  selectOrganization: (organizationId: string) => Promise<void>;
  selectMode: (mode: AppMode) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshUnread: () => Promise<void>;
  retryStaffAccess: () => Promise<void>;
  setThemePreference: (preference: ThemePreference) => Promise<void>;
};

const AppStateContext = createContext<AppStateValue | null>(null);

const EMPTY_UNREAD: UnreadCounts = {
  announcements: 0,
  circulars: 0,
  polls: 0,
  homework: 0,
  diary: 0,
  calendar: 0,
  messages: 0,
  total: 0,
};

function toOrganizations(me: MobileMeResponse, mode: AppMode): Organization[] {
  return organizationsForMode(me, mode).map((org) => ({
    id: org.id,
    name: org.name,
    slug: org.slug ?? null,
    logo_url: org.logo_url ?? null,
  }));
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [mode, setMode] = useState<AppMode>('parent');
  const [mobileMe, setMobileMe] = useState<MobileMeResponse | null>(null);
  const [profile, setProfile] = useState<ParentMe | null>(null);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [unread, setUnread] = useState<UnreadCounts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contextEpoch, setContextEpoch] = useState(0);
  const [staffAccessApiError, setStaffAccessApiError] = useState<StaffAccessApiErrorLike | null>(null);
  const logoutRef = useRef<() => Promise<void>>(async () => undefined);
  const loggingOutRef = useRef(false);

  const organizations = useMemo(
    () => (mobileMe ? toOrganizations(mobileMe, mode) : profile?.organizations ?? []),
    [mobileMe, mode, profile],
  );
  const allChildren = useMemo(() => profile?.children ?? [], [profile]);

  const activeOrganization = useMemo(() => {
    return organizations.find((org) => org.id === organizationId) ?? organizations[0] ?? null;
  }, [organizations, organizationId]);

  const scopedChildren = useMemo(() => {
    return childrenForOrganization(allChildren, activeOrganization?.id);
  }, [allChildren, activeOrganization]);

  const activeChild = useMemo(() => {
    return scopedChildren.find((child) => child.student_id === studentId) ?? scopedChildren[0] ?? null;
  }, [scopedChildren, studentId]);

  const staffMembership = membershipForOrganization(mobileMe, activeOrganization?.id);
  const staffPermissions = staffMembership?.permissions ?? null;
  const staffAccessBlock =
    mode === 'staff'
      ? resolveStaffAccessBlock({
          role: staffMembership?.role,
          access: staffMembership?.access,
          apiError: staffAccessApiError,
        })
      : null;
  const activeGuardian = guardianForOrganization(profile, activeOrganization?.id);
  const canFinance = mode === 'parent' && canViewFinance(allChildren, activeOrganization?.id);
  const canChat =
    mode === 'staff'
      ? staffPermissions?.can_chat !== false
      : canReceiveMessages(allChildren, activeOrganization?.id, activeChild?.student_id);
  const canSendMessages = mode === 'staff' ? canSendStaffMessages(staffPermissions) : canChat;
  const canViewAllConversationsFlag =
    mode === 'staff' && canViewAllConversations(staffPermissions, staffMembership?.role);
  const canManageTeamAccessFlag =
    mode === 'staff' && canManageTeamAccess(staffPermissions, staffMembership?.role);
  const canSwitchProfile = canSwitchMode(mobileMe);
  const canSwitchContext = canSwitchSchoolOrMode(mobileMe);

  const bumpContext = useCallback(() => {
    setUnread(null);
    setContextEpoch((value) => value + 1);
  }, []);

  const applySession = useCallback(
    async (
      nextToken: string,
      preferred?: {
        mode?: AppMode | null;
        organizationId?: string | null;
        studentId?: string | null;
      },
    ) => {
      const me = await fetchMobileMe(nextToken, preferred?.organizationId);
      const nextMode = resolveInitialMode(me, preferred?.mode);
      const nextOrgId = resolveActiveOrganizationId(me, nextMode, preferred?.organizationId);
      setMobileMe(me);
      setMode(nextMode);
      setOrganizationId(nextOrgId);
      setApiSession(nextToken, nextOrgId);
      setStaffAccessApiError(null);
      await saveAppMode(nextMode);

      let nextProfile: ParentMe | null = null;
      let nextStudentId: string | null = null;
      if (nextMode === 'parent') {
        try {
          nextProfile = await fetchParentProfile(nextToken);
          const kids = childrenForOrganization(nextProfile.children, nextOrgId);
          const child = kids.find((item) => item.student_id === preferred?.studentId) ?? kids[0] ?? null;
          nextStudentId = child?.student_id ?? null;
          setError(null);
        } catch (err) {
          nextProfile = null;
          setError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os filhos vinculados a esta conta.',
          );
        }
      } else {
        setError(null);
      }
      setProfile(nextProfile);
      setStudentId(nextStudentId);
      if (nextOrgId) {
        await saveActiveContext(nextOrgId, nextStudentId, nextMode);
      }
      return { me, mode: nextMode, organizationId: nextOrgId };
    },
    [],
  );

  const refreshUnread = useCallback(async () => {
    if (!token || !organizationId || mode !== 'parent') {
      setUnread(EMPTY_UNREAD);
      return;
    }
    try {
      setUnread(await fetchUnreadCounts());
    } catch {
      setUnread(EMPTY_UNREAD);
    }
  }, [token, organizationId, mode]);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    await applySession(token, { mode, organizationId, studentId });
    await refreshUnread();
  }, [token, mode, organizationId, studentId, applySession, refreshUnread]);

  const retryStaffAccess = useCallback(async () => {
    if (!token) return;
    await applySession(token, { mode, organizationId, studentId });
  }, [token, mode, organizationId, studentId, applySession]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await loadSession();
        if (cancelled) return;
        setThemePreferenceState(session.theme);
        if (session.token) {
          let activeToken = session.token;
          let refreshNetworkError = false;
          if (isNeonAuthProvider()) {
            const refreshed = await refreshNeonJwtShared();
            if (refreshed.status === 'ok') {
              activeToken = refreshed.jwt;
              await saveToken(refreshed.jwt);
            } else if (refreshed.status === 'session_expired') {
              await clearSession();
              setToken(null);
              setProfile(null);
              setMobileMe(null);
              return;
            } else {
              refreshNetworkError = true;
            }
          }
          setToken(activeToken);
          setApiSession(activeToken, session.organizationId);
          try {
            await applySession(activeToken, {
              mode: session.mode,
              organizationId: session.organizationId,
              studentId: session.studentId,
            });
          } catch (err) {
            if (refreshNetworkError || err instanceof TypeError) {
              if (!cancelled) {
                setError(err instanceof Error ? err.message : 'Não foi possível restaurar a sessão.');
              }
              return;
            }
            throw err;
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Não foi possível restaurar a sessão.');
          await clearSession();
          setToken(null);
          setProfile(null);
          setMobileMe(null);
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applySession]);

  useEffect(() => {
    if (token && organizationId) {
      const timer = setTimeout(() => {
        void refreshUnread();
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [token, organizationId, studentId, mode, refreshUnread]);

  useEffect(() => {
    setStaffAccessErrorListener((apiError) => {
      const code = staffAccessErrorCode(apiError);
      if (code === 'outside_access_window' || code === 'access_disabled') {
        setStaffAccessApiError({
          status: apiError.status,
          code: apiError.code,
          message: apiError.message,
          nextWindowStart: apiError.nextWindowStart,
        });
      }
    });
    return () => setStaffAccessErrorListener(null);
  }, []);

  const applyNeonJwt = useCallback(
    async (jwt: string) => {
      await saveToken(jwt);
      setToken(jwt);
      setApiSession(jwt, organizationId);
    },
    [organizationId],
  );

  const expireNeonSession = useCallback(async () => {
    if (loggingOutRef.current) return;
    await logoutRef.current();
  }, []);

  useEffect(() => {
    setNeonJwtListener((jwt) => {
      void applyNeonJwt(jwt);
    });
    setNeonSessionExpiredListener(() => {
      void expireNeonSession();
    });
    return () => {
      setNeonJwtListener(null);
      setNeonSessionExpiredListener(null);
    };
  }, [applyNeonJwt, expireNeonSession]);

  useEffect(() => {
    if (!ready || !token || !isNeonAuthProvider()) return undefined;
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const runRefresh = async () => {
      const refreshed = await refreshNeonJwtShared();
      if (cancelled) return;
      if (refreshed.status === 'ok') {
        await applyNeonJwt(refreshed.jwt);
        return;
      }
      if (refreshed.status === 'session_expired') {
        await expireNeonSession();
        return;
      }
      retryTimer = setTimeout(() => {
        void runRefresh();
      }, NEON_JWT_NETWORK_RETRY_MS);
    };

    const cancelSchedule = scheduleNeonJwtRefresh({
      token,
      refresh: runRefresh,
    });

    return () => {
      cancelled = true;
      cancelSchedule();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [ready, token, applyNeonJwt, expireNeonSession]);

  useEffect(() => {
    const subscription = RNAppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' || !token) return;
      if (isNeonAuthProvider()) {
        void refreshNeonJwtShared().then((refreshed) => {
          if (refreshed.status === 'ok') {
            void applyNeonJwt(refreshed.jwt);
            return;
          }
          if (refreshed.status === 'session_expired') {
            void expireNeonSession();
          }
        });
      }
      if (mode === 'staff') {
        void retryStaffAccess();
      }
    });
    return () => subscription.remove();
  }, [token, mode, organizationId, retryStaffAccess, applyNeonJwt, expireNeonSession]);

  const staffPushOrganizationIds = useMemo(
    () => staffChatOrganizationIds(mobileMe?.staff_memberships),
    [mobileMe],
  );
  const parentPushOrgId = useMemo(
    () =>
      parentPushOrganizationId(mobileMe?.parent_organizations, organizationId) ??
      (mobileMe?.has_parent_access ? organizationId : null),
    [mobileMe, organizationId],
  );
  const hasParentPushAccess = Boolean(mobileMe?.has_parent_access);

  useEffect(() => {
    if (!ready || !token) return undefined;
    const timer = setTimeout(() => {
      void registerForPush({
        hasParentAccess: hasParentPushAccess,
        parentOrganizationId: parentPushOrgId,
        staffChatOrganizationIds: staffPushOrganizationIds,
      }).catch(() => undefined);
    }, 0);
    return () => clearTimeout(timer);
  }, [ready, token, organizationId, mode, hasParentPushAccess, parentPushOrgId, staffPushOrganizationIds]);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    const nextToken = await apiLogin(email.trim(), password);
    await saveToken(nextToken);
    setToken(nextToken);
    setApiSession(nextToken, null);
    await applySession(nextToken);
  }, [applySession]);

  const logout = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    try {
      try {
        await unregisterPush({
          hasParentAccess: hasParentPushAccess,
          parentOrganizationId: parentPushOrgId,
          staffChatOrganizationIds: staffPushOrganizationIds,
        });
      } catch {
        // segue o logout mesmo se o backend ainda não tiver a rota
      }
      if (isNeonAuthProvider()) {
        await logoutNeon();
      }
      await clearSession();
      setApiSession(null, null);
      setToken(null);
      setProfile(null);
      setMobileMe(null);
      setOrganizationId(null);
      setStudentId(null);
      setUnread(null);
      setMode('parent');
      setStaffAccessApiError(null);
    } finally {
      loggingOutRef.current = false;
    }
  }, [hasParentPushAccess, parentPushOrgId, staffPushOrganizationIds]);

  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  const selectChild = useCallback(async (nextOrgId: string, nextStudentId: string) => {
    setOrganizationId(nextOrgId);
    setStudentId(nextStudentId);
    setApiSession(token, nextOrgId);
    setStaffAccessApiError(null);
    await saveActiveContext(nextOrgId, nextStudentId, mode);
    bumpContext();
  }, [token, mode, bumpContext]);

  const selectOrganization = useCallback(async (nextOrgId: string) => {
    if (!mobileMe) return;
    const nextMode = mode;
    const orgId = resolveActiveOrganizationId(mobileMe, nextMode, nextOrgId);
    setOrganizationId(orgId);
    setApiSession(token, orgId);
    setStaffAccessApiError(null);
    if (nextMode === 'parent' && profile) {
      const kids = childrenForOrganization(profile.children, orgId);
      const child = kids[0] ?? null;
      setStudentId(child?.student_id ?? null);
      if (orgId) await saveActiveContext(orgId, child?.student_id ?? null, nextMode);
    } else if (orgId) {
      setStudentId(null);
      await saveActiveContext(orgId, null, nextMode);
    }
    bumpContext();
  }, [mobileMe, mode, token, profile, bumpContext]);

  const selectMode = useCallback(async (nextMode: AppMode) => {
    if (!mobileMe || !token) return;
    const orgId = resolveActiveOrganizationId(mobileMe, nextMode, organizationId);
    setMode(nextMode);
    setOrganizationId(orgId);
    setApiSession(token, orgId);
    setStaffAccessApiError(null);
    await saveAppMode(nextMode);

    if (nextMode === 'parent') {
      try {
        const nextProfile = profile ?? (await fetchParentProfile(token));
        setProfile(nextProfile);
        const kids = childrenForOrganization(nextProfile.children, orgId);
        const child = kids.find((item) => item.student_id === studentId) ?? kids[0] ?? null;
        setStudentId(child?.student_id ?? null);
        if (orgId) await saveActiveContext(orgId, child?.student_id ?? null, nextMode);
        setError(null);
      } catch (err) {
        setProfile(null);
        setStudentId(null);
        setError(
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar os filhos vinculados a esta conta.',
        );
      }
    } else {
      setStudentId(null);
      if (orgId) await saveActiveContext(orgId, null, nextMode);
    }
    bumpContext();
  }, [mobileMe, token, organizationId, profile, studentId, bumpContext]);

  const setThemePreference = useCallback(async (preference: ThemePreference) => {
    setThemePreferenceState(preference);
    await saveThemePreference(preference);
  }, []);

  const value = useMemo<AppStateValue>(
    () => ({
      ready,
      token,
      mode,
      mobileMe,
      profile,
      organizations,
      children: allChildren,
      activeOrganization,
      activeChild,
      staffMembership,
      staffPermissions,
      staffAccessBlock,
      activeGuardian,
      canFinance,
      canChat,
      canSendMessages,
      canViewAllConversations: canViewAllConversationsFlag,
      canManageTeamAccess: canManageTeamAccessFlag,
      canSwitchProfile,
      canSwitchContext,
      unread,
      themePreference,
      error,
      contextEpoch,
      login,
      logout,
      selectChild,
      selectOrganization,
      selectMode,
      refreshProfile,
      refreshUnread,
      retryStaffAccess,
      setThemePreference,
    }),
    [
      ready,
      token,
      mode,
      mobileMe,
      profile,
      organizations,
      allChildren,
      activeOrganization,
      activeChild,
      staffMembership,
      staffPermissions,
      staffAccessBlock,
      activeGuardian,
      canFinance,
      canChat,
      canSendMessages,
      canViewAllConversationsFlag,
      canManageTeamAccessFlag,
      canSwitchProfile,
      canSwitchContext,
      unread,
      themePreference,
      error,
      contextEpoch,
      login,
      logout,
      selectChild,
      selectOrganization,
      selectMode,
      refreshProfile,
      refreshUnread,
      retryStaffAccess,
      setThemePreference,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState precisa do AppStateProvider');
  return ctx;
}
