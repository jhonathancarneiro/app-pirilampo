import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { ClassDateBar } from '@/components/ClassDateBar';
import { Card, EmptyState, LoadingBlock, PrimaryButton } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import {
  ATTENDANCE_LABELS,
  attendanceSummary,
  nextAttendanceStatus,
  normalizeAttendanceStatus,
  type AttendanceStatus,
} from '@/lib/attendance';
import { todayISO } from '@/lib/format';
import {
  fetchStaffAttendance,
  fetchStaffClasses,
  fetchStaffStudents,
  saveStaffAttendance,
  type StaffAttendanceRow,
  type StaffClass,
  type StaffStudent,
} from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function StaffAttendanceScreen() {
  const { colors } = useAppTheme();
  const { activeOrganization, contextEpoch } = useAppState();
  const [classes, setClasses] = useState<StaffClass[]>([]);
  const [classId, setClassId] = useState<string | null>(null);
  const [date, setDate] = useState(todayISO());
  const [students, setStudents] = useState<StaffStudent[]>([]);
  const [records, setRecords] = useState<StaffAttendanceRow[]>([]);
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    const rows = await fetchStaffClasses();
    setClasses(rows);
    setClassId((current) => current && rows.some((row) => row.id === current) ? current : rows[0]?.id ?? null);
  }, []);

  const loadRoster = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    setError(null);
    try {
      const [roster, attendance] = await Promise.all([
        fetchStaffStudents(classId),
        fetchStaffAttendance(classId, date),
      ]);
      setStudents(roster);
      setRecords(attendance);
      const next: Record<string, AttendanceStatus> = {};
      for (const student of roster) {
        const current = attendance.find((row) => row.student_id === student.id);
        next[student.id] = normalizeAttendanceStatus(current?.status);
      }
      setMarks(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar a chamada.');
    } finally {
      setLoading(false);
    }
  }, [classId, date]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadClasses().catch((err) => setError(err instanceof Error ? err.message : 'Falha ao carregar turmas.'));
    }, 0);
    return () => clearTimeout(timer);
  }, [loadClasses, contextEpoch, activeOrganization?.id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRoster();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadRoster]);

  const summary = useMemo(() => attendanceSummary(students.map((student) => marks[student.id])), [students, marks]);

  const save = async () => {
    if (!classId) return;
    setSaving(true);
    setError(null);
    try {
      await saveStaffAttendance({
        class_id: classId,
        date,
        records: students.map((student) => ({
          student_id: student.id,
          status: marks[student.id] ?? 'presente',
          id: records.find((row) => row.student_id === student.id)?.id ?? null,
        })),
      });
      await loadRoster();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a chamada.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 12 }}>
        <ClassDateBar classes={classes} classId={classId} onClassChange={setClassId} date={date} onDateChange={setDate} />
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.foreground, fontWeight: '700' }}>Presentes {summary.presente}</Text>
          <Text style={{ color: colors.foreground, fontWeight: '700' }}>Faltas {summary.falta}</Text>
          <Text style={{ color: colors.foreground, fontWeight: '700' }}>Just. {summary.justificada}</Text>
        </Card>
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
        {students.length === 0 && !loading ? <EmptyState title="Nenhum aluno nesta turma" /> : null}
        {students.map((student) => {
          const status = marks[student.id] ?? 'presente';
          return (
            <Pressable
              key={student.id}
              onPress={() => setMarks((prev) => ({ ...prev, [student.id]: nextAttendanceStatus(prev[student.id]) }))}
            >
              <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: colors.foreground, fontWeight: '700' }}>{student.name}</Text>
                <View
                  style={{
                    backgroundColor:
                      status === 'presente'
                        ? colors.iconBadges.reportCard.bg
                        : status === 'falta'
                          ? colors.iconBadges.occurrence.bg
                          : colors.iconBadges.note.bg,
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                  }}
                >
                  <Text
                    style={{
                      color:
                        status === 'presente'
                          ? colors.iconBadges.reportCard.fg
                          : status === 'falta'
                            ? colors.iconBadges.occurrence.fg
                            : colors.iconBadges.note.fg,
                      fontWeight: '700',
                    }}
                  >
                    {ATTENDANCE_LABELS[status]}
                  </Text>
                </View>
              </Card>
            </Pressable>
          );
        })}
        <PrimaryButton label="Salvar chamada" onPress={() => void save()} loading={saving} disabled={!classId || students.length === 0} />
      </ScrollView>
    </SafeAreaView>
  );
}
