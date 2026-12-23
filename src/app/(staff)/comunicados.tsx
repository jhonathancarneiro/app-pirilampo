import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { Card, EmptyState, IconBadge, LoadingBlock, PrimaryButton, Segmented } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { formatDateBR } from '@/lib/format';
import { canCreateAnnouncements } from '@/lib/staff-permissions';
import {
  createStaffAnnouncement,
  fetchStaffAnnouncements,
  fetchStaffClasses,
  type Announcement,
  type StaffClass,
} from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function StaffAnnouncementsScreen() {
  const { colors } = useAppTheme();
  const { staffPermissions, contextEpoch, activeOrganization } = useAppState();
  const canCreate = canCreateAnnouncements(staffPermissions);
  const [rows, setRows] = useState<Announcement[]>([]);
  const [classes, setClasses] = useState<StaffClass[]>([]);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<'all' | 'parents' | 'class'>('all');
  const [classId, setClassId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [announcements, classRows] = await Promise.all([
        fetchStaffAnnouncements(),
        fetchStaffClasses(),
      ]);
      setRows(announcements);
      setClasses(classRows);
      setClassId((current) => current ?? classRows[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os comunicados.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, contextEpoch, activeOrganization?.id]);

  const save = async () => {
    if (!title.trim() || !body.trim()) {
      setError('Informe o título e o texto do comunicado.');
      return;
    }
    if (audience === 'class' && !classId) {
      setError('Selecione a turma do comunicado.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createStaffAnnouncement({
        title: title.trim(),
        body: body.trim(),
        audience,
        class_id: audience === 'class' ? classId : null,
      });
      setTitle('');
      setBody('');
      setCreating(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível publicar o comunicado.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 12 }}>
        {canCreate ? (
          <PrimaryButton label={creating ? 'Cancelar' : 'Novo comunicado'} onPress={() => setCreating((value) => !value)} />
        ) : null}
        {creating && canCreate ? (
          <Card style={{ gap: 10 }}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Título"
              placeholderTextColor={colors.input}
              style={{ height: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, color: colors.foreground, backgroundColor: colors.background }}
            />
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Texto do comunicado"
              placeholderTextColor={colors.input}
              multiline
              style={{ minHeight: 90, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, color: colors.foreground, backgroundColor: colors.background }}
            />
            <Segmented
              value={audience}
              onChange={setAudience}
              options={[
                { id: 'all', label: 'Todos' },
                { id: 'parents', label: 'Pais' },
                { id: 'class', label: 'Turma' },
              ]}
            />
            {audience === 'class' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {classes.map((item) => {
                  const active = item.id === classId;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setClassId(item.id)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 999,
                        backgroundColor: active ? colors.primary : colors.card,
                        borderWidth: 1,
                        borderColor: active ? colors.primary : colors.border,
                      }}
                    >
                      <Text style={{ color: active ? colors.primaryForeground : colors.foreground, fontWeight: '700' }}>{item.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <PrimaryButton label="Publicar" onPress={() => void save()} loading={saving} />
          </Card>
        ) : null}
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
        {rows.length === 0 && !loading ? <EmptyState title="Nenhum comunicado publicado" /> : null}
        {rows.map((item) => (
          <Card key={item.id} style={{ flexDirection: 'row', gap: 12 }}>
            <IconBadge name="announcement" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.foreground, fontWeight: '700' }}>{item.title}</Text>
              <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 2 }}>
                {item.audience ?? 'all'} · {formatDateBR(item.created_at)}
              </Text>
              {item.body ? <Text style={{ color: colors.foreground, marginTop: 6 }}>{item.body}</Text> : null}
            </View>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
