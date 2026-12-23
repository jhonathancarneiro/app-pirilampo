import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildAvatar } from '@/components/ChildHeader';
import { Card, IconBadge, Segmented } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import {
  PUSH_CATEGORIES,
  PUSH_CATEGORY_LABELS,
  patchPushPreference,
  type PushCategory,
  type PushPreferences,
} from '@/lib/push-preferences';
import type { AppMode, ThemePreference } from '@/lib/session-model';
import { staffRoleLabel } from '@/lib/staff-permissions';
import { fetchPushPreferences, updatePushPreferences } from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';
import type { IconBadgeKey } from '@/theme/tokens';

const CATEGORY_BADGE: Record<PushCategory, IconBadgeKey> = {
  announcements_polls: 'announcement',
  daily_agenda: 'feeding',
  occurrences: 'occurrence',
  billing: 'finance',
  chat: 'chat',
};

export function ProfilePanel() {
  const { colors, preference, setPreference } = useAppTheme();
  const router = useRouter();
  const {
    profile,
    organizations,
    logout,
    setThemePreference,
    activeChild,
    activeOrganization,
    mode,
    mobileMe,
    canSwitchProfile,
    selectMode,
    selectOrganization,
    staffMembership,
    activeGuardian,
    canManageTeamAccess,
  } = useAppState();
  const studentId = activeChild?.student_id ?? null;
  const organizationId = activeOrganization?.id ?? null;
  const [prefs, setPrefs] = useState<PushPreferences | null>(null);

  const load = useCallback(async () => {
    setPrefs(null);
    try {
      if (mode !== 'parent') return;
      if (!organizationId && !studentId) return;
      setPrefs(await fetchPushPreferences());
    } catch {
      setPrefs(null);
    }
  }, [organizationId, studentId, mode]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const toggle = async (category: PushCategory, enabled: boolean) => {
    if (!prefs) return;
    const next = patchPushPreference(prefs, category, enabled);
    setPrefs(next);
    try {
      setPrefs(await updatePushPreferences(next));
    } catch {
      setPrefs(prefs);
    }
  };

  const displayName =
    mode === 'staff'
      ? mobileMe?.user.name || mobileMe?.user.email || 'Equipe'
      : activeGuardian?.name ?? profile?.guardian.name ?? 'Responsável';
  const displayEmail = activeGuardian?.email ?? profile?.guardian.email ?? mobileMe?.user.email ?? profile?.user.email;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 8 }}>
        <Text style={{ color: colors.foreground, fontSize: 20, fontWeight: '800' }}>Perfil e configurações</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 16 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <ChildAvatar name={displayName} size={50} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '700' }}>{displayName}</Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{displayEmail}</Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 2 }}>
              {mode === 'staff' ? `${staffRoleLabel(staffMembership?.role)} · Modo Equipe` : 'Modo Pais'}
            </Text>
          </View>
        </Card>

        {mode === 'staff' && canManageTeamAccess ? (
          <Pressable onPress={() => router.push('/staff/equipe')}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge name="reportCard" size="sm" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.foreground, fontWeight: '700' }}>Equipe e horários</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 2 }}>
                  Faixas de acesso e permissões de mensagens
                </Text>
              </View>
            </Card>
          </Pressable>
        ) : null}

        {canSwitchProfile ? (
          <View>
            <Text style={{ color: colors.mutedForeground, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6, marginBottom: 8 }}>
              PERFIL ATIVO
            </Text>
            <Segmented
              value={mode}
              onChange={(value: AppMode) => {
                void selectMode(value);
              }}
              options={[
                { id: 'parent', label: 'Modo Pais' },
                { id: 'staff', label: 'Modo Equipe' },
              ]}
            />
          </View>
        ) : null}

        <View>
          <Text style={{ color: colors.mutedForeground, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6, marginBottom: 8 }}>
            ESCOLAS VINCULADAS
          </Text>
          {organizations.map((org) => {
            const selected = org.id === activeOrganization?.id;
            return (
              <Pressable key={org.id} onPress={() => void selectOrganization(org.id)}>
                <Card style={{ marginBottom: 8, borderColor: selected ? colors.primary : colors.border }}>
                  <Text style={{ color: colors.foreground, fontWeight: '700' }}>{org.name}</Text>
                  {org.slug ? <Text style={{ color: colors.mutedForeground, marginTop: 2 }}>{org.slug}</Text> : null}
                </Card>
              </Pressable>
            );
          })}
        </View>

        <View>
          <Text style={{ color: colors.mutedForeground, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6, marginBottom: 8 }}>
            APARÊNCIA
          </Text>
          <Segmented
            value={preference}
            onChange={(value: ThemePreference) => {
              setPreference(value);
              void setThemePreference(value);
            }}
            options={[
              { id: 'system', label: 'Automático' },
              { id: 'light', label: 'Claro' },
              { id: 'dark', label: 'Escuro' },
            ]}
          />
        </View>

        {mode === 'parent' ? (
          <Card style={{ paddingVertical: 4 }}>
            {PUSH_CATEGORIES.map((category) => (
              <View
                key={category}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 54,
                  borderBottomWidth: category === 'chat' ? 0 : 1,
                  borderBottomColor: colors.border,
                }}
              >
                <IconBadge name={CATEGORY_BADGE[category]} size="sm" />
                <Text style={{ flex: 1, color: colors.foreground, fontWeight: '600', fontSize: 13.5 }}>
                  {PUSH_CATEGORY_LABELS[category]}
                </Text>
                <Switch
                  value={prefs?.[category] ?? true}
                  onValueChange={(value) => void toggle(category, value)}
                  trackColor={{ true: colors.primary, false: colors.border }}
                />
              </View>
            ))}
          </Card>
        ) : null}

        <Pressable
          onPress={() => void logout()}
          style={{
            height: 42,
            borderRadius: 14,
            borderWidth: 1.5,
            borderColor: colors.status.overdue.fg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: colors.status.overdue.fg, fontWeight: '700' }}>Sair da conta</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
