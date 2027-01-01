import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { PixSheet, copyPixCode } from '@/components/PixSheet';
import { Card, EmptyState, IconBadge, LoadingBlock, PrimaryButton } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { useBillingPushRefresh } from '@/hooks/useBillingPushRefresh';
import { nextOpenCharge, normalizeBilling, type BillingItem } from '@/lib/billing';
import { firstName, formatCurrency, formatDateBR, greetingForHour } from '@/lib/format';
import { homeQuickActions } from '@/lib/permissions';
import {
  fetchAnnouncements,
  fetchBilling,
  fetchDailyAgenda,
  fetchPolls,
  type Announcement,
  type DailyAgendaEntry,
  type Poll,
} from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';
import type { IconBadgeKey } from '@/theme/tokens';

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const { activeGuardian, activeChild, canFinance, unread, contextEpoch, error } = useAppState();
  const [agenda, setAgenda] = useState<DailyAgendaEntry | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [nextCharge, setNextCharge] = useState<BillingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!activeChild) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [agendaRows, anns, pollRows] = await Promise.all([
        fetchDailyAgenda(activeChild.student_id).catch(() => []),
        fetchAnnouncements().catch(() => []),
        fetchPolls().catch(() => []),
      ]);
      setAgenda(agendaRows[0] ?? null);
      setAnnouncements(anns.slice(0, 3));
      setPolls(pollRows.slice(0, 2));
      if (canFinance) {
        const billing = await fetchBilling().catch(() => null);
        setNextCharge(nextOpenCharge(normalizeBilling(billing)));
      } else {
        setNextCharge(null);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeChild, canFinance]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, contextEpoch]);

  useBillingPushRefresh(() => load(), canFinance);

  const actions = homeQuickActions(canFinance);
  const unreadMessages = (unread?.announcements ?? 0) + (unread?.circulars ?? 0) + (unread?.polls ?? 0);
  const greeting = greetingForHour(new Date().getHours());

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} />}
      >
        <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>
          {greeting}, {activeGuardian?.name?.split(' ')[0] ?? 'família'}
        </Text>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {actions.map((action) => {
            const badge: IconBadgeKey =
              action.id === 'diario' ? 'feeding' : action.id === 'boletim' ? 'reportCard' : action.id === 'tarefas' ? 'tasks' : action.id === 'pix' ? 'finance' : 'announcement';
            return (
              <Pressable key={action.id} onPress={() => router.push(action.href as never)} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <View>
                  <IconBadge name={badge} size="lg" />
                  {action.id === 'mensagens' && unreadMessages > 0 ? (
                    <View style={{ position: 'absolute', top: -3, right: -4, minWidth: 18, height: 18, borderRadius: 99, backgroundColor: colors.badgeUnreadBg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                      <Text style={{ color: colors.badgeUnreadFg, fontSize: 10, fontWeight: '700' }}>{unreadMessages}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={{ color: colors.foreground, fontSize: 11.5, fontWeight: '600', textAlign: 'center' }}>{action.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? <LoadingBlock /> : null}
        {!loading && !activeChild ? (
          <EmptyState
            title="Nenhum filho disponível nesta conta"
            detail={
              error ||
              'O aluno pode estar cadastrado na escola, mas o app só mostra filhos vinculados ao e-mail do login.'
            }
          />
        ) : null}

        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
            <Text style={{ color: colors.foreground, fontSize: 15, fontWeight: '700' }}>
              Dia do(a) {firstName(activeChild?.name)}
            </Text>
            <Pressable onPress={() => router.push('/agenda?tab=diario')}>
              <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 12.5 }}>Ver completo ›</Text>
            </Pressable>
          </View>
          {agenda ? (
            <>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[
                  { key: 'feeding' as const, value: agenda.feeding || 'Sem registro', sub: 'Alimentação' },
                  { key: 'sleep' as const, value: agenda.sleep || 'Sem registro', sub: 'Sono' },
                  { key: 'hygiene' as const, value: agenda.hygiene || 'Sem registro', sub: 'Higiene' },
                ].map((item) => (
                  <Pressable
                    key={item.key}
                    onPress={() => router.push('/agenda?tab=diario')}
                    style={{ flex: 1, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 10, alignItems: 'center', gap: 6 }}
                  >
                    <IconBadge name={item.key} size="sm" />
                    <Text style={{ color: colors.foreground, fontSize: 12.5, fontWeight: '700', textAlign: 'center' }} numberOfLines={2}>
                      {item.value}
                    </Text>
                    <Text style={{ color: colors.mutedForeground, fontSize: 10.5 }}>{item.sub}</Text>
                  </Pressable>
                ))}
              </View>
              {agenda.parent_note ? (
                <Pressable
                  onPress={() => router.push('/agenda?tab=diario')}
                  style={{ marginTop: 11, padding: 10, borderRadius: 13, backgroundColor: colors.iconBadges.note.bg, flexDirection: 'row', gap: 10, alignItems: 'center' }}
                >
                  <IconBadge name="note" size="sm" />
                  <Text style={{ color: colors.foreground, flex: 1, fontSize: 12.5, lineHeight: 18 }} numberOfLines={2}>
                    {agenda.parent_note}
                  </Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <EmptyState title="Agenda do dia ainda não publicada" detail="Quando a professora registrar o dia, o resumo aparece aqui." />
          )}
        </Card>

        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ color: colors.foreground, fontSize: 15, fontWeight: '700' }}>Comunicados recentes</Text>
            <Pressable onPress={() => router.push('/mensagens')}>
              <Text style={{ color: colors.primary, fontWeight: '600', fontSize: 12.5 }}>Ver mural ›</Text>
            </Pressable>
          </View>
          {announcements.length === 0 && polls.length === 0 ? (
            <EmptyState title="Nenhum aviso novo" />
          ) : (
            <>
              {polls.map((poll) => (
                <Pressable key={poll.id} onPress={() => router.push('/mensagens')} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10 }}>
                  <IconBadge name="poll" size="sm" />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.foreground, fontWeight: '600' }}>{poll.title}</Text>
                    <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Enquete{poll.due_date ? ` · até ${formatDateBR(poll.due_date)}` : ''}</Text>
                  </View>
                </Pressable>
              ))}
              {announcements.map((item) => (
                <Pressable key={item.id} onPress={() => router.push('/mensagens')} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10 }}>
                  <IconBadge name="announcement" size="sm" />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.foreground, fontWeight: '600' }}>{item.title}</Text>
                    <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Comunicado</Text>
                  </View>
                </Pressable>
              ))}
            </>
          )}
        </Card>

        {canFinance && nextCharge ? (
          <Pressable onPress={() => setSheet(true)}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge name="finance" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.status[nextCharge.status].fg, fontSize: 12, fontWeight: '600' }}>
                  {nextCharge.status === 'soon' ? 'Vence em breve' : nextCharge.status === 'overdue' ? 'Vencido' : 'Em aberto'} · {formatDateBR(nextCharge.dueDate)}
                </Text>
                <Text style={{ color: colors.foreground, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                  {formatCurrency(nextCharge.amount)}
                </Text>
              </View>
              <View style={{ width: 118 }}>
                <PrimaryButton
                  label={copied ? 'Copiado!' : 'Copiar Pix'}
                  onPress={async () => {
                    const ok = await copyPixCode(nextCharge.pixCopyPaste);
                    if (ok) {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1600);
                    } else {
                      setSheet(true);
                    }
                  }}
                />
              </View>
            </Card>
          </Pressable>
        ) : null}
      </ScrollView>
      <PixSheet item={nextCharge} visible={sheet} onClose={() => setSheet(false)} />
    </SafeAreaView>
  );
}
