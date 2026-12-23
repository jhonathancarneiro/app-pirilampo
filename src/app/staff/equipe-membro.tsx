import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TimeSelect } from '@/components/TimeSelect';
import { Card, EmptyState, LoadingBlock, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { weekdayLabel, type StaffAccessWindow } from '@/lib/staff-access';
import {
  TEAM_ACCESS_ALWAYS_ALLOWED,
  TEAM_ACCESS_NO_WINDOWS_HINT,
  TEAM_ACCESS_PRIVACY_NOTICE,
  TEAM_ACCESS_UNAVAILABLE_MESSAGE,
  WEEKDAY_ORDER_MON_FIRST,
  canManageTeamAccess,
  copyWindowsToWeekdays,
  defaultNewWindow,
  isTeamMemberAccessEditable,
  teamMemberRoleLabel,
  validateAccessWindows,
  windowsForWeekday,
  type TeamMemberAccess,
} from '@/lib/team-access';
import { ApiError, fetchTeamMembersAccess, updateTeamMemberAccess } from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

function ToggleRow({
  label,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 12 }}>
      <Text style={{ flex: 1, color: colors.foreground, fontWeight: '600' }}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.border }}
      />
    </View>
  );
}

export default function TeamMemberAccessScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ user_id?: string | string[] }>();
  const userId = Array.isArray(params.user_id) ? params.user_id[0] : params.user_id;
  const { staffPermissions, staffMembership, contextEpoch } = useAppState();
  const allowed = canManageTeamAccess(staffPermissions, staffMembership?.role);

  const [member, setMember] = useState<TeamMemberAccess | null>(null);
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canAccess, setCanAccess] = useState(true);
  const [canReceive, setCanReceive] = useState(true);
  const [canSend, setCanSend] = useState(true);
  const [windows, setWindows] = useState<StaffAccessWindow[]>([]);

  const editable = isTeamMemberAccessEditable(member);

  const load = useCallback(async () => {
    if (!allowed || !userId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchTeamMembersAccess();
      setAvailable(result.available);
      const found = result.members.find((item) => item.user_id === userId) ?? null;
      setMember(found);
      if (found) {
        setCanAccess(found.can_access_system);
        setCanReceive(found.can_receive_messages);
        setCanSend(found.can_send_messages);
        setWindows(found.windows);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar este membro.');
    } finally {
      setLoading(false);
    }
  }, [allowed, userId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, contextEpoch]);

  const validationError = useMemo(() => validateAccessWindows(windows), [windows]);

  const updateWindow = (index: number, patch: Partial<StaffAccessWindow>) => {
    setWindows((current) => current.map((window, windowIndex) => (windowIndex === index ? { ...window, ...patch } : window)));
  };

  const save = async () => {
    if (!member || !editable) return;
    const localError = validateAccessWindows(windows);
    if (localError) {
      setError(localError);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateTeamMemberAccess(member.user_id, {
        can_access_system: canAccess,
        can_receive_messages: canReceive,
        can_send_messages: canSend,
        windows,
      });
      router.back();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
        setAvailable(false);
        setError(TEAM_ACCESS_UNAVAILABLE_MESSAGE);
        return;
      }
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  if (!allowed) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={{ padding: 18 }}>
          <Pressable onPress={() => router.back()}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Voltar</Text>
          </Pressable>
          <EmptyState title="Acesso restrito" detail="Somente owner e administradores editam a equipe." />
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
            {member?.name ?? 'Membro da equipe'}
          </Text>
        </View>
        <Card style={{ marginBottom: 12 }}>
          <Text style={{ color: colors.foreground, fontWeight: '700' }}>{TEAM_ACCESS_PRIVACY_NOTICE}</Text>
        </Card>
        {loading ? <LoadingBlock /> : null}
        {!loading && !available ? (
          <EmptyState title="Configuração indisponível" detail={TEAM_ACCESS_UNAVAILABLE_MESSAGE} />
        ) : null}
        {!loading && available && !member ? (
          <EmptyState title="Membro não encontrado" detail="Volte e escolha outra pessoa da equipe." />
        ) : null}
        {member ? (
          <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 28 }}>
            <Text style={{ color: colors.mutedForeground }}>{teamMemberRoleLabel(member.role)}</Text>
            {!editable ? (
              <Card>
                <Text style={{ color: colors.foreground, fontWeight: '800' }}>{TEAM_ACCESS_ALWAYS_ALLOWED}</Text>
                <Text style={{ color: colors.mutedForeground, marginTop: 6 }}>
                  Owner e administradores não têm restrição de horário nem de mensagens.
                </Text>
              </Card>
            ) : (
              <>
                <Card>
                  <ToggleRow label="Acessar o sistema" value={canAccess} onValueChange={setCanAccess} />
                  <ToggleRow label="Receber mensagens" value={canReceive} onValueChange={setCanReceive} />
                  <ToggleRow label="Enviar mensagens" value={canSend} onValueChange={setCanSend} />
                </Card>
                <Text style={{ color: colors.mutedForeground }}>{TEAM_ACCESS_NO_WINDOWS_HINT}</Text>
                {WEEKDAY_ORDER_MON_FIRST.map((weekday) => {
                  const dayWindows = windows
                    .map((window, index) => ({ window, index }))
                    .filter((item) => item.window.weekday === weekday);
                  return (
                    <Card key={weekday} style={{ gap: 10 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: colors.foreground, fontWeight: '800' }}>
                          {weekdayLabel(weekday).replace(/^\w/, (letter) => letter.toUpperCase())}
                        </Text>
                        <Pressable
                          onPress={() => {
                            setWindows((current) => [...current, defaultNewWindow(weekday)]);
                          }}
                        >
                          <Text style={{ color: colors.primary, fontWeight: '700' }}>Adicionar faixa</Text>
                        </Pressable>
                      </View>
                      {dayWindows.length === 0 ? (
                        <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Sem faixa neste dia.</Text>
                      ) : null}
                      {dayWindows.map(({ window, index }) => (
                        <View key={`${weekday}-${index}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <TimeSelect
                            label="Início"
                            value={window.start}
                            onChange={(start) => updateWindow(index, { start })}
                          />
                          <TimeSelect
                            label="Fim"
                            value={window.end}
                            onChange={(end) => updateWindow(index, { end })}
                          />
                          <Pressable onPress={() => setWindows((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                            <Text style={{ color: colors.destructive, fontWeight: '700' }}>Remover</Text>
                          </Pressable>
                        </View>
                      ))}
                      {windowsForWeekday(windows, weekday).length > 0 ? (
                        <SecondaryButton
                          label="Copiar para seg–sex"
                          onPress={() => {
                            setWindows((current) => copyWindowsToWeekdays(current, weekday));
                          }}
                        />
                      ) : null}
                    </Card>
                  );
                })}
                {validationError ? <Text style={{ color: colors.destructive }}>{validationError}</Text> : null}
                {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
                <PrimaryButton
                  label="Salvar"
                  onPress={() => void save()}
                  loading={saving}
                  disabled={Boolean(validationError)}
                />
              </>
            )}
          </ScrollView>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
