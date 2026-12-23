import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, EmptyState, IconBadge, LoadingBlock } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import {
  TEAM_ACCESS_PRIVACY_NOTICE,
  TEAM_ACCESS_UNAVAILABLE_MESSAGE,
  canManageTeamAccess,
  isTeamMemberAccessEditable,
  summarizeMemberAccess,
  teamMemberRoleLabel,
  type TeamMemberAccess,
} from '@/lib/team-access';
import { fetchTeamMembersAccess } from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function TeamAccessListScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { staffPermissions, staffMembership, contextEpoch, activeOrganization } = useAppState();
  const allowed = canManageTeamAccess(staffPermissions, staffMembership?.role);
  const [members, setMembers] = useState<TeamMemberAccess[]>([]);
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchTeamMembersAccess();
      setAvailable(result.available);
      setMembers(result.members);
    } catch (err) {
      setMembers([]);
      setError(err instanceof Error ? err.message : 'Não foi possível carregar a equipe.');
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, contextEpoch, activeOrganization?.id]);

  if (!allowed) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={{ paddingHorizontal: 18, paddingTop: 12 }}>
          <Pressable onPress={() => router.back()}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Voltar</Text>
          </Pressable>
          <EmptyState
            title="Acesso restrito"
            detail="Somente owner e administradores configuram horários e permissões da equipe."
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ paddingHorizontal: 18, paddingTop: 12, flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <Pressable onPress={() => router.back()}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Voltar</Text>
          </Pressable>
          <Text style={{ color: colors.foreground, fontWeight: '800', fontSize: 18, flex: 1 }}>
            Equipe e horários
          </Text>
        </View>
        <Card style={{ marginBottom: 12 }}>
          <Text style={{ color: colors.foreground, fontWeight: '700' }}>{TEAM_ACCESS_PRIVACY_NOTICE}</Text>
        </Card>
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive, marginBottom: 8 }}>{error}</Text> : null}
        {!loading && !available ? (
          <EmptyState title="Configuração indisponível" detail={TEAM_ACCESS_UNAVAILABLE_MESSAGE} />
        ) : null}
        <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 28 }}>
          {available
            ? members.map((member) => {
                const editable = isTeamMemberAccessEditable(member);
                return (
                  <Pressable
                    key={member.user_id}
                    disabled={!editable}
                    onPress={() => {
                      if (!editable) return;
                      router.push({
                        pathname: '/staff/equipe-membro',
                        params: { user_id: member.user_id },
                      });
                    }}
                  >
                    <Card style={{ flexDirection: 'row', gap: 12, opacity: editable ? 1 : 0.92 }}>
                      <IconBadge name="reportCard" />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.foreground, fontWeight: '700' }}>{member.name}</Text>
                        <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 2 }}>
                          {teamMemberRoleLabel(member.role)}
                        </Text>
                        <Text style={{ color: colors.foreground, marginTop: 6 }}>
                          {summarizeMemberAccess(member)}
                        </Text>
                        <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 4 }}>
                          {member.can_access_system ? 'Acessa o sistema' : 'Sem acesso ao sistema'}
                          {' · '}
                          {member.can_receive_messages ? 'Recebe mensagens' : 'Não recebe mensagens'}
                          {' · '}
                          {member.can_send_messages ? 'Envia mensagens' : 'Não envia mensagens'}
                        </Text>
                      </View>
                    </Card>
                  </Pressable>
                );
              })
            : null}
          {available && !loading && members.length === 0 ? (
            <EmptyState title="Nenhum membro encontrado" detail="A escola ainda não tem equipe cadastrada." />
          ) : null}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
