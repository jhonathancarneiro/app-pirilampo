import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { canReceiveMessages, canViewFinance } from '@/lib/permissions';
import type { ThemePreference } from '@/lib/session-model';
import {
  fetchParentProfile,
  fetchUnreadCounts,
  login as apiLogin,
  setApiSession,
  type Child,
  type Organization,
  type ParentMe,
  type UnreadCounts,
} from '@/services/api';
import {
  clearSession,
  loadSession,
  saveActiveContext,
  saveThemePreference,
  saveToken,
} from '@/services/session';
import { registerForPush, unregisterPush } from '@/services/push';

type AppStateValue = {
  ready: boolean;
  token: string | null;
  profile: ParentMe | null;
  organizations: Organization[];
  children: Child[];
  activeOrganization: Organization | null;
  activeChild: Child | null;
  canFinance: boolean;
  canChat: boolean;
  unread: UnreadCounts | null;
  themePreference: ThemePreference;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  selectChild: (organizationId: string, studentId: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshUnread: () => Promise<void>;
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

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<ParentMe | null>(null);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');
  const [unread, setUnread] = useState<UnreadCounts | null>(null);
  const [error, setError] = useState<string | null>(null);

  const organizations = useMemo(() => profile?.organizations ?? [], [profile]);
  const allChildren = useMemo(() => profile?.children ?? [], [profile]);

  const activeOrganization = useMemo(() => {
    return organizations.find((org) => org.id === organizationId) ?? organizations[0] ?? null;
  }, [organizations, organizationId]);

  const scopedChildren = useMemo(() => {
    if (!activeOrganization) return allChildren;
    return allChildren.filter((child) => child.organization_id === activeOrganization.id);
  }, [allChildren, activeOrganization]);

  const activeChild = useMemo(() => {
    return scopedChildren.find((child) => child.student_id === studentId) ?? scopedChildren[0] ?? null;
  }, [scopedChildren, studentId]);

  const canFinance = canViewFinance(allChildren, activeOrganization?.id);
  const canChat = canReceiveMessages(allChildren, activeOrganization?.id, activeChild?.student_id);

  const applyProfile = useCallback(async (nextToken: string, preferredOrg?: string | null, preferredStudent?: string | null) => {
    const nextProfile = await fetchParentProfile(nextToken);
    const org =
      nextProfile.organizations.find((item) => item.id === preferredOrg) ??
      nextProfile.organizations[0] ??
      null;
    const kids = nextProfile.children.filter((child) => !org || child.organization_id === org.id);
    const child = kids.find((item) => item.student_id === preferredStudent) ?? kids[0] ?? null;
    setProfile(nextProfile);
    setOrganizationId(org?.id ?? null);
    setStudentId(child?.student_id ?? null);
    setApiSession(nextToken, org?.id ?? null);
    if (org?.id && child?.student_id) {
      await saveActiveContext(org.id, child.student_id);
    }
    return { org, child };
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!token || !organizationId) return;
    try {
      setUnread(await fetchUnreadCounts());
    } catch {
      setUnread(EMPTY_UNREAD);
    }
  }, [token, organizationId]);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    await applyProfile(token, organizationId, studentId);
    await refreshUnread();
  }, [token, organizationId, studentId, applyProfile, refreshUnread]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await loadSession();
        if (cancelled) return;
        setThemePreferenceState(session.theme);
        if (session.token) {
          setToken(session.token);
          setApiSession(session.token, session.organizationId);
          await applyProfile(session.token, session.organizationId, session.studentId);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Não foi possível restaurar a sessão.');
          await clearSession();
          setToken(null);
          setProfile(null);
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyProfile]);

  useEffect(() => {
    if (token && organizationId) {
      const timer = setTimeout(() => {
        void refreshUnread();
      }, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [token, organizationId, studentId, refreshUnread]);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    const nextToken = await apiLogin(email.trim(), password);
    await saveToken(nextToken);
    setToken(nextToken);
    setApiSession(nextToken, null);
    const { org } = await applyProfile(nextToken);
    try {
      await registerForPush(org?.id ?? null);
    } catch {
      // Push é complementar; o login segue mesmo sem token.
    }
  }, [applyProfile]);

  const logout = useCallback(async () => {
    try {
      await unregisterPush();
    } catch {
      // segue o logout mesmo se o backend ainda não tiver a rota
    }
    await clearSession();
    setApiSession(null, null);
    setToken(null);
    setProfile(null);
    setOrganizationId(null);
    setStudentId(null);
    setUnread(null);
  }, []);

  const selectChild = useCallback(async (nextOrgId: string, nextStudentId: string) => {
    setOrganizationId(nextOrgId);
    setStudentId(nextStudentId);
    setApiSession(token, nextOrgId);
    await saveActiveContext(nextOrgId, nextStudentId);
  }, [token]);

  const setThemePreference = useCallback(async (preference: ThemePreference) => {
    setThemePreferenceState(preference);
    await saveThemePreference(preference);
  }, []);

  const value = useMemo<AppStateValue>(
    () => ({
      ready,
      token,
      profile,
      organizations,
      children: allChildren,
      activeOrganization,
      activeChild,
      canFinance,
      canChat,
      unread,
      themePreference,
      error,
      login,
      logout,
      selectChild,
      refreshProfile,
      refreshUnread,
      setThemePreference,
    }),
    [
      ready,
      token,
      profile,
      organizations,
      allChildren,
      activeOrganization,
      activeChild,
      canFinance,
      canChat,
      unread,
      themePreference,
      error,
      login,
      logout,
      selectChild,
      refreshProfile,
      refreshUnread,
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
