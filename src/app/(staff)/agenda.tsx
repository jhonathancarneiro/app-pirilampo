import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { ClassDateBar } from '@/components/ClassDateBar';
import { Card, EmptyState, IconBadge, LoadingBlock, PrimaryButton } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { todayISO } from '@/lib/format';
import {
  fetchStaffClasses,
  fetchStaffDailyAgenda,
  fetchStaffStudents,
  saveStaffDailyAgenda,
  type DailyAgendaEntry,
  type StaffClass,
  type StaffStudent,
} from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function StaffAgendaScreen() {
  const { colors } = useAppTheme();
  const { activeOrganization, contextEpoch } = useAppState();
  const [classes, setClasses] = useState<StaffClass[]>([]);
  const [classId, setClassId] = useState<string | null>(null);
  const [date, setDate] = useState(todayISO());
  const [students, setStudents] = useState<StaffStudent[]>([]);
  const [entries, setEntries] = useState<DailyAgendaEntry[]>([]);
  const [selected, setSelected] = useState<StaffStudent | null>(null);
  const [feeding, setFeeding] = useState('');
  const [sleep, setSleep] = useState('');
  const [hygiene, setHygiene] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchStaffClasses();
      setClasses(rows);
      setClassId((current) => current && rows.some((row) => row.id === current) ? current : rows[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as turmas.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadRoster = useCallback(async () => {
    if (!classId) {
      setStudents([]);
      setEntries([]);
      return;
    }
    setLoading(true);
    try {
      const [roster, agenda] = await Promise.all([
        fetchStaffStudents(classId),
        fetchStaffDailyAgenda(classId, date),
      ]);
      setStudents(roster);
      setEntries(agenda);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar a agenda.');
    } finally {
      setLoading(false);
    }
  }, [classId, date]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadClasses();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadClasses, contextEpoch, activeOrganization?.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRoster();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadRoster]);

  const filled = useMemo(() => new Set(entries.map((entry) => entry.student_id)), [entries]);

  const openStudent = (student: StaffStudent) => {
    const current = entries.find((entry) => entry.student_id === student.id);
    setSelected(student);
    setFeeding(current?.feeding ?? '');
    setSleep(current?.sleep ?? '');
    setHygiene(current?.hygiene ?? '');
    setNote(current?.parent_note ?? '');
  };

  const save = async () => {
    if (!selected || !classId) return;
    setSaving(true);
    setError(null);
    try {
      await saveStaffDailyAgenda({
        student_id: selected.id,
        class_id: classId,
        recorded_date: date,
        feeding: feeding.trim() || null,
        sleep: sleep.trim() || null,
        hygiene: hygiene.trim() || null,
        parent_note: note.trim() || null,
      });
      setSelected(null);
      await loadRoster();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a agenda.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 12 }}>
        <ClassDateBar
          classes={classes}
          classId={classId}
          onClassChange={setClassId}
          date={date}
          onDateChange={setDate}
        />
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
        {students.length === 0 && !loading ? <EmptyState title="Nenhum aluno nesta turma" /> : null}
        {students.map((student) => (
          <Pressable key={student.id} onPress={() => openStudent(student)}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBadge name={filled.has(student.id) ? 'feeding' : 'note'} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.foreground, fontWeight: '700' }}>{student.name}</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>
                  {filled.has(student.id) ? 'Agenda preenchida' : 'Toque para preencher'}
                </Text>
              </View>
            </Card>
          </Pressable>
        ))}

        {selected ? (
          <Card style={{ gap: 10 }}>
            <Text style={{ color: colors.foreground, fontWeight: '800' }}>{selected.name}</Text>
            {[
              { label: 'Alimentação', value: feeding, set: setFeeding, badge: 'feeding' as const },
              { label: 'Sono', value: sleep, set: setSleep, badge: 'sleep' as const },
              { label: 'Higiene', value: hygiene, set: setHygiene, badge: 'hygiene' as const },
              { label: 'Recado para os pais', value: note, set: setNote, badge: 'note' as const },
            ].map((field) => (
              <View key={field.label} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <IconBadge name={field.badge} size="sm" />
                  <Text style={{ color: colors.foreground, fontWeight: '700' }}>{field.label}</Text>
                </View>
                <TextInput
                  value={field.value}
                  onChangeText={field.set}
                  placeholder={field.label}
                  placeholderTextColor={colors.input}
                  style={{
                    minHeight: 44,
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    color: colors.foreground,
                    backgroundColor: colors.background,
                  }}
                />
              </View>
            ))}
            <PrimaryButton label="Salvar agenda" onPress={() => void save()} loading={saving} />
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
