import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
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
import type { ThemePreference } from '@/lib/session-model';
import { fetchPushPreferences, updatePushPreferences } from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';
import type { IconBadgeKey } from '@/theme/tokens';

const CATEGORY_BADGE: Record<PushCategory, IconBadgeKey> = {
  announcements_polls: 'announcement',
  daily_agenda: 'feeding',
  occurrences: 'occurrence',
  billing: 'finance',
};

export default function ProfileScreen() {
  const { colors, preference, setPreference } = useAppTheme();
  const { profile, organizations, logout, setThemePreference, activeChild, activeOrganization } = useAppState();
  const studentId = activeChild?.student_id ?? null;
  const organizationId = activeOrganization?.id ?? null;
  const [prefs, setPrefs] = useState<PushPreferences | null>(null);

  const load = useCallback(async () => {
    setPrefs(null);
    try {
      if (!organizationId && !studentId) return;
      setPrefs(await fetchPushPreferences());
    } catch {
      setPrefs(null);
    }
  }, [organizationId, studentId]);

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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 8 }}>
        <Text style={{ color: colors.foreground, fontSize: 20, fontWeight: '800' }}>Perfil e notificações</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 16 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <ChildAvatar name={profile?.guardian.name} size={50} />
          <View>
            <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '700' }}>{profile?.guardian.name ?? 'Responsável'}</Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{profile?.guardian.email ?? profile?.user.email}</Text>
          </View>
        </Card>

        <View>
          <Text style={{ color: colors.mutedForeground, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6, marginBottom: 8 }}>
            ESCOLAS VINCULADAS
          </Text>
          {organizations.map((org) => (
            <Card key={org.id} style={{ marginBottom: 8 }}>
              <Text style={{ color: colors.foreground, fontWeight: '700' }}>{org.name}</Text>
              {org.slug ? <Text style={{ color: colors.mutedForeground, marginTop: 2 }}>{org.slug}</Text> : null}
            </Card>
          ))}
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

        <Card style={{ paddingVertical: 4 }}>
          {PUSH_CATEGORIES.map((category) => (
            <View
              key={category}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 54,
                borderBottomWidth: category === 'billing' ? 0 : 1,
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
