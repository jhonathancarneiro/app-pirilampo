import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { ClassDateBar } from '@/components/ClassDateBar';
import { Card, EmptyState, IconBadge, LoadingBlock, PrimaryButton, Segmented } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { formatDateBR, todayISO } from '@/lib/format';
import { studentsForClass } from '@/lib/staff-classes';
import {
  createStaffOccurrence,
  fetchStaffClasses,
  fetchStaffOccurrences,
  type StaffClass,
  type StaffOccurrence,
  type StaffStudent,
} from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function StaffOccurrencesScreen() {
  const { colors } = useAppTheme();
  const { activeOrganization, contextEpoch } = useAppState();
  const [classes, setClasses] = useState<StaffClass[]>([]);
  const [classId, setClassId] = useState<string | null>(null);
  const [students, setStudents] = useState<StaffStudent[]>([]);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [rows, setRows] = useState<StaffOccurrence[]>([]);
  const [kind, setKind] = useState<'ocorrencia' | 'elogio'>('ocorrencia');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const classRows = await fetchStaffClasses();
      setClasses(classRows);
      const nextClass = classId && classRows.some((row) => row.id === classId) ? classId : classRows[0]?.id ?? null;
      setClassId(nextClass);
      if (nextClass) {
        const roster = studentsForClass(classRows, nextClass);
        const occurrences = await fetchStaffOccurrences({ classId: nextClass });
        setStudents(roster);
        setStudentId((current) => current && roster.some((row) => row.id === current) ? current : roster[0]?.id ?? null);
        setRows(occurrences);
      } else {
        setStudents([]);
        setRows([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as ocorrências.');
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, contextEpoch, activeOrganization?.id]);

  const save = async () => {
    if (!classId || !studentId || !title.trim()) {
      setError('Escolha o aluno e informe o título.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createStaffOccurrence({
        class_id: classId,
        student_id: studentId,
        type: kind === 'elogio' ? 'positiva' : 'disciplina',
        title: title.trim(),
        description: description.trim() || null,
        occurred_at: todayISO(),
      });
      setTitle('');
      setDescription('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível registrar.');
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
          date={todayISO()}
          onDateChange={() => undefined}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {students.map((student) => {
            const active = student.id === studentId;
            return (
              <Pressable
                key={student.id}
                onPress={() => setStudentId(student.id)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: active ? colors.primarySoft : colors.card,
                  borderWidth: 1,
                  borderColor: active ? colors.primary : colors.border,
                }}
              >
                <Text style={{ color: active ? colors.primary : colors.foreground, fontWeight: '700' }}>{student.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { id: 'ocorrencia', label: 'Ocorrência' },
            { id: 'elogio', label: 'Elogio' },
          ]}
        />
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Título"
          placeholderTextColor={colors.input}
          style={{ height: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, color: colors.foreground, backgroundColor: colors.card }}
        />
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Descrição"
          placeholderTextColor={colors.input}
          multiline
          style={{ minHeight: 80, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, color: colors.foreground, backgroundColor: colors.card }}
        />
        <PrimaryButton label={kind === 'elogio' ? 'Registrar elogio' : 'Registrar ocorrência'} onPress={() => void save()} loading={saving} />
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
        {rows.length === 0 && !loading ? <EmptyState title="Nenhuma ocorrência nesta turma" /> : null}
        {rows.map((item) => {
          const praise = (item.type ?? '').toLowerCase().includes('positiva') || (item.type ?? '').toLowerCase().includes('elog');
          return (
            <Card key={item.id} style={{ flexDirection: 'row', gap: 12 }}>
              <IconBadge name={praise ? 'praise' : 'occurrence'} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: praise ? colors.iconBadges.praise.fg : colors.iconBadges.occurrence.fg, fontWeight: '700', fontSize: 12 }}>
                  {praise ? 'Elogio' : 'Ocorrência'} · {formatDateBR(item.occurred_at)}
                </Text>
                <Text style={{ color: colors.foreground, fontWeight: '700', marginTop: 4 }}>{item.title}</Text>
                {item.description ? <Text style={{ color: colors.mutedForeground, marginTop: 3 }}>{item.description}</Text> : null}
              </View>
            </Card>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
