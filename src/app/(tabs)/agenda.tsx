import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { Card, EmptyState, IconBadge, LoadingBlock, PrimaryButton, SecondaryButton, Segmented } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { isAgendaTab, resolveAgendaTab, type AgendaTab } from '@/lib/agenda-tab';
import { addDaysISO, formatDateBR, todayISO, weekdayShort } from '@/lib/format';
import {
  fetchDailyAgenda,
  fetchOccurrences,
  fetchReportCard,
  fetchTasks,
  type DailyAgendaEntry,
  type OccurrenceItem,
  type ReportCard,
  type TaskItem,
} from '@/services/api';
import { downloadReportCardPdf, shareReportCard } from '@/services/report-card';
import { useAppTheme } from '@/theme/ThemeProvider';

function subjectName(subject: ReportCard['grades'][number]['subject']): string {
  if (!subject) return 'Disciplina';
  if (Array.isArray(subject)) return subject[0]?.name ?? 'Disciplina';
  return subject.name;
}

export default function AgendaScreen() {
  const { colors } = useAppTheme();
  const { activeChild, token, activeOrganization, contextEpoch, error: sessionError } = useAppState();
  const params = useLocalSearchParams<{ tab?: string | string[] }>();
  const [tab, setTab] = useState<AgendaTab>(() => resolveAgendaTab(params.tab));
  const [date, setDate] = useState(todayISO());
  const [agenda, setAgenda] = useState<DailyAgendaEntry[]>([]);
  const [report, setReport] = useState<ReportCard | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [occurrences, setOccurrences] = useState<OccurrenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      const raw = Array.isArray(params.tab) ? params.tab[0] : params.tab;
      if (isAgendaTab(raw)) {
        setTab(raw);
      }
    }, [params.tab]),
  );

  const days = useMemo(() => {
    const today = todayISO();
    return [-3, -2, -1, 0].map((offset) => addDaysISO(today, offset));
  }, []);

  const load = useCallback(async () => {
    if (!activeChild) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (tab === 'diario') setAgenda(await fetchDailyAgenda(activeChild.student_id, date));
      if (tab === 'boletim') setReport(await fetchReportCard(activeChild.student_id));
      if (tab === 'tarefas') setTasks(await fetchTasks(activeChild.student_id));
      if (tab === 'ocorrencias') setOccurrences(await fetchOccurrences(activeChild.student_id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar.');
    } finally {
      setLoading(false);
    }
  }, [activeChild, tab, date]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, contextEpoch]);

  const latestPeriod = report?.periods?.[report.periods.length - 1];
  const grades = (report?.grades ?? []).filter((grade) => !latestPeriod || grade.grading_period_id === latestPeriod.id);

  const handlePdf = async (share: boolean) => {
    if (!activeChild || !token) return;
    setPdfBusy(true);
    setError(null);
    try {
      const uri = await downloadReportCardPdf({
        studentId: activeChild.student_id,
        token,
        organizationId: activeOrganization?.id ?? null,
      });
      await shareReportCard(uri);
      if (!share) {
        // download já abre o compartilhamento nativo para salvar ou enviar
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao baixar o PDF.');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 14 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { id: 'diario', label: 'Diário' },
            { id: 'boletim', label: 'Boletim' },
            { id: 'tarefas', label: 'Tarefas' },
            { id: 'ocorrencias', label: 'Ocorrências' },
          ]}
        />
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
        {!loading && !activeChild ? (
          <EmptyState
            title="Nenhum filho disponível nesta conta"
            detail={
              sessionError ||
              'O aluno pode estar cadastrado na escola, mas o app só mostra filhos vinculados ao e-mail do login.'
            }
          />
        ) : null}

        {tab === 'diario' ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {days.map((day) => {
                const active = day === date;
                return (
                  <Pressable
                    key={day}
                    onPress={() => setDate(day)}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 13,
                      alignItems: 'center',
                      backgroundColor: active ? colors.primary : colors.card,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : colors.border,
                    }}
                  >
                    <Text style={{ color: active ? colors.primaryForeground : colors.mutedForeground, fontSize: 10.5, fontWeight: '600' }}>
                      {day === todayISO() ? 'HOJE' : weekdayShort(day)}
                    </Text>
                    <Text style={{ color: active ? colors.primaryForeground : colors.foreground, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                      {day.slice(8)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {agenda.length === 0 && !loading ? <EmptyState title="Sem registros neste dia" /> : null}
            {agenda.map((entry) => (
              <View key={entry.id} style={{ gap: 10 }}>
                {entry.feeding ? (
                  <Card style={{ flexDirection: 'row', gap: 12 }}>
                    <IconBadge name="feeding" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.foreground, fontWeight: '700' }}>Alimentação</Text>
                      <Text style={{ color: colors.mutedForeground, marginTop: 3 }}>{entry.feeding}</Text>
                    </View>
                  </Card>
                ) : null}
                {entry.sleep ? (
                  <Card style={{ flexDirection: 'row', gap: 12 }}>
                    <IconBadge name="sleep" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.foreground, fontWeight: '700' }}>Sono</Text>
                      <Text style={{ color: colors.mutedForeground, marginTop: 3 }}>{entry.sleep}</Text>
                    </View>
                  </Card>
                ) : null}
                {entry.hygiene ? (
                  <Card style={{ flexDirection: 'row', gap: 12 }}>
                    <IconBadge name="hygiene" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.foreground, fontWeight: '700' }}>Higiene</Text>
                      <Text style={{ color: colors.mutedForeground, marginTop: 3 }}>{entry.hygiene}</Text>
                    </View>
                  </Card>
                ) : null}
                {entry.parent_note ? (
                  <Card style={{ flexDirection: 'row', gap: 12, backgroundColor: colors.iconBadges.note.bg }}>
                    <IconBadge name="note" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.iconBadges.note.fg, fontWeight: '700' }}>Recado da professora</Text>
                      <Text style={{ color: colors.foreground, marginTop: 3 }}>{entry.parent_note}</Text>
                    </View>
                  </Card>
                ) : null}
              </View>
            ))}
          </>
        ) : null}

        {tab === 'boletim' ? (
          <>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge name="reportCard" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.foreground, fontSize: 16, fontWeight: '800' }}>
                  {latestPeriod?.name ?? 'Boletim'} {activeOrganization?.name ? `· ${activeOrganization.name}` : ''}
                </Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>
                  {grades.length} disciplina{grades.length === 1 ? '' : 's'} liberada{grades.length === 1 ? '' : 's'}
                </Text>
              </View>
            </Card>
            <Card style={{ paddingVertical: 4 }}>
              {grades.length === 0 ? <EmptyState title="Nenhuma nota liberada ainda" /> : null}
              {grades.map((grade) => (
                <View key={grade.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                  <Text style={{ color: colors.foreground, fontSize: 14 }}>{subjectName(grade.subject)}</Text>
                  <View style={{ backgroundColor: colors.iconBadges.reportCard.bg, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}>
                    <Text style={{ color: colors.iconBadges.reportCard.fg, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                      {grade.score ?? '—'}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
            <PrimaryButton label={pdfBusy ? 'Baixando…' : 'Baixar boletim em PDF'} onPress={() => handlePdf(false)} loading={pdfBusy} />
            <SecondaryButton label="Compartilhar boletim" onPress={() => handlePdf(true)} />
          </>
        ) : null}

        {tab === 'tarefas' ? (
          <>
            {tasks.length === 0 && !loading ? <EmptyState title="Nenhuma tarefa pendente" /> : null}
            {tasks.map((task) => (
              <Card key={task.id} style={{ flexDirection: 'row', gap: 12 }}>
                <IconBadge name="tasks" />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <View style={{ backgroundColor: colors.iconBadges.tasks.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Text style={{ color: colors.iconBadges.tasks.fg, fontWeight: '700', fontSize: 11.5 }}>{task.subject_name ?? 'Tarefas'}</Text>
                    </View>
                    <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{formatDateBR(task.due_date)}</Text>
                  </View>
                  <Text style={{ color: colors.foreground, fontWeight: '700', marginTop: 7, textDecorationLine: task.completed ? 'line-through' : 'none' }}>
                    {task.title}
                  </Text>
                  {task.description ? <Text style={{ color: colors.mutedForeground, marginTop: 3 }}>{task.description}</Text> : null}
                </View>
              </Card>
            ))}
          </>
        ) : null}

        {tab === 'ocorrencias' ? (
          <>
            {occurrences.length === 0 && !loading ? <EmptyState title="Nenhuma ocorrência visível" /> : null}
            {occurrences.map((item) => {
              const praise = (item.type ?? '').toLowerCase().includes('elog') || (item.type ?? '').toLowerCase() === 'praise';
              return (
                <Card
                  key={item.id}
                  style={{
                    flexDirection: 'row',
                    gap: 12,
                    borderLeftWidth: 4,
                    borderLeftColor: praise ? colors.iconBadges.praise.fg : colors.iconBadges.occurrence.fg,
                  }}
                >
                  <IconBadge name={praise ? 'praise' : 'occurrence'} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <View style={{ backgroundColor: praise ? colors.iconBadges.praise.bg : colors.iconBadges.occurrence.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                        <Text style={{ color: praise ? colors.iconBadges.praise.fg : colors.iconBadges.occurrence.fg, fontWeight: '700', fontSize: 11.5 }}>
                          {praise ? 'Elogio' : 'Ocorrência'}
                        </Text>
                      </View>
                      <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{formatDateBR(item.occurred_at)}</Text>
                    </View>
                    <Text style={{ color: colors.foreground, fontWeight: '700', marginTop: 7 }}>{item.title}</Text>
                    {item.description ? <Text style={{ color: colors.mutedForeground, marginTop: 3 }}>{item.description}</Text> : null}
                  </View>
                </Card>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
