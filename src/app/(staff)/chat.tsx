import { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { Card, EmptyState, IconBadge, LoadingBlock, PrimaryButton } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { useChatInboxRefresh } from '@/hooks/useChatInboxRefresh';
import {
  filterStaffContacts,
  filterStaffConversations,
  staffChatFiltersForRequest,
  type StaffContact,
  type TeamTeacher,
} from '@/lib/chat';
import { runPullToRefresh } from '@/lib/conversationRefresh';
import { formatDateTimeBR } from '@/lib/format';
import {
  fetchStaffClasses,
  fetchStaffContacts,
  fetchStaffConversations,
  fetchTeamTeachers,
  type StaffClass,
  type StaffConversation,
} from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

const PRIVACY_NOTICE = 'A escola pode ler todas as conversas entre a equipe e os responsáveis.';

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 12,
        height: 34,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
        backgroundColor: selected ? colors.primarySoft : colors.card,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: selected ? colors.primary : colors.foreground, fontWeight: '700', fontSize: 12 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function StaffChatListScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { activeOrganization, contextEpoch, staffPermissions, canViewAllConversations } = useAppState();
  const organizationId = activeOrganization?.id ?? null;
  const [rows, setRows] = useState<StaffConversation[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [contacts, setContacts] = useState<StaffContact[]>([]);
  const [contactQuery, setContactQuery] = useState('');
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filterScope, setFilterScope] = useState<{
    organizationId: string | null;
    classId: string | null;
    teacherUserId: string | null;
  }>({ organizationId, classId: null, teacherUserId: null });
  const [classes, setClasses] = useState<StaffClass[]>([]);
  const [teachers, setTeachers] = useState<TeamTeacher[]>([]);
  const classId = filterScope.organizationId === organizationId ? filterScope.classId : null;
  const teacherUserId = filterScope.organizationId === organizationId ? filterScope.teacherUserId : null;

  const filters = useMemo(
    () =>
      staffChatFiltersForRequest({
        canViewAllConversations,
        classId,
        teacherUserId,
      }),
    [canViewAllConversations, classId, teacherUserId],
  );

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
      setRows([]);
    }
    try {
      if (!organizationId) return;
      setRows(await fetchStaffConversations(null, filters));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as conversas.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [organizationId, filters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, contextEpoch]);

  useEffect(() => {
    if (!organizationId || !canViewAllConversations) return undefined;
    let cancelled = false;
    (async () => {
      const [classRows, teacherRows] = await Promise.all([
        fetchStaffClasses().catch(() => []),
        fetchTeamTeachers().catch(() => []),
      ]);
      if (cancelled) return;
      setClasses(classRows);
      setTeachers(teacherRows);
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId, canViewAllConversations, contextEpoch]);

  useChatInboxRefresh(() => load(true), Boolean(organizationId) && staffPermissions?.can_chat !== false);

  const onPullRefresh = () => {
    void runPullToRefresh(() => load(true), setRefreshing);
  };

  const visible = useMemo(() => filterStaffConversations(rows, query), [rows, query]);
  const visibleContacts = useMemo(() => filterStaffContacts(contacts, contactQuery), [contacts, contactQuery]);

  const openComposer = async () => {
    setComposerOpen(true);
    setContactQuery('');
    setContactsError(null);
    setContactsLoading(true);
    try {
      setContacts(await fetchStaffContacts(filters));
    } catch (err) {
      setContacts([]);
      setContactsError(err instanceof Error ? err.message : 'Não foi possível carregar os contatos.');
    } finally {
      setContactsLoading(false);
    }
  };

  const openThread = (item: {
    student_id: string;
    guardian_id: string;
    student_name: string;
    guardian_name: string;
  }) => {
    setComposerOpen(false);
    router.push({
      pathname: '/staff/thread',
      params: {
        student_id: item.student_id,
        guardian_id: item.guardian_id,
        student_name: item.student_name,
        guardian_name: item.guardian_name,
      },
    });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <View style={{ paddingHorizontal: 18, flex: 1 }}>
        {staffPermissions?.can_chat === false ? (
          <EmptyState title="Chat indisponível" detail="Seu papel nesta escola não tem acesso às mensagens." />
        ) : (
          <>
            {canViewAllConversations ? (
              <Card style={{ marginBottom: 12, gap: 10 }}>
                <Text style={{ color: colors.foreground, fontWeight: '700' }}>{PRIVACY_NOTICE}</Text>
                <Pressable onPress={() => router.push('/staff/equipe')}>
                  <Text style={{ color: colors.primary, fontWeight: '700' }}>Equipe e horários</Text>
                </Pressable>
              </Card>
            ) : null}
            <PrimaryButton label="Nova conversa" onPress={() => void openComposer()} />
            {canViewAllConversations ? (
              <View style={{ marginTop: 12, gap: 8 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  <FilterChip
                    label="Todas as turmas"
                    selected={!classId}
                    onPress={() => setFilterScope({ organizationId, classId: null, teacherUserId })}
                  />
                  {classes.map((item) => (
                    <FilterChip
                      key={item.id}
                      label={item.name}
                      selected={classId === item.id}
                      onPress={() => setFilterScope({ organizationId, classId: item.id, teacherUserId })}
                    />
                  ))}
                </ScrollView>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  <FilterChip
                    label="Todos os professores"
                    selected={!teacherUserId}
                    onPress={() => setFilterScope({ organizationId, classId, teacherUserId: null })}
                  />
                  {teachers.map((item) => (
                    <FilterChip
                      key={item.user_id}
                      label={item.name}
                      selected={teacherUserId === item.user_id}
                      onPress={() => setFilterScope({ organizationId, classId, teacherUserId: item.user_id })}
                    />
                  ))}
                </ScrollView>
              </View>
            ) : null}
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar aluno, responsável ou turma"
              placeholderTextColor={colors.input}
              style={{
                height: 48,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 14,
                paddingHorizontal: 12,
                color: colors.foreground,
                backgroundColor: colors.card,
                marginTop: 12,
                marginBottom: 12,
              }}
            />
            {loading ? <LoadingBlock /> : null}
            {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
            <ScrollView
              contentContainerStyle={{ gap: 10, paddingBottom: 28 }}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullRefresh} />}
            >
              {visible.map((item) => (
                <Pressable
                  key={`${item.guardian_id}:${item.student_id}`}
                  onPress={() => openThread(item)}
                >
                  <Card style={{ flexDirection: 'row', gap: 12 }}>
                    <IconBadge name="chat" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.foreground, fontWeight: '700' }}>{item.student_name}</Text>
                      <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>
                        {[item.guardian_name, item.class_name].filter(Boolean).join(' · ')}
                      </Text>
                      <Text style={{ color: colors.foreground, marginTop: 6 }} numberOfLines={2}>
                        {item.last_message || 'Sem mensagens'}
                      </Text>
                      <Text style={{ color: colors.mutedForeground, fontSize: 11.5, marginTop: 4 }}>
                        {formatDateTimeBR(item.last_message_at)}
                      </Text>
                    </View>
                  </Card>
                </Pressable>
              ))}
              {!loading && visible.length === 0 ? (
                <EmptyState title="Nenhuma conversa encontrada" detail="Toque em Nova conversa para falar com uma família." />
              ) : null}
            </ScrollView>
          </>
        )}
      </View>

      <Modal visible={composerOpen} animationType="slide" onRequestClose={() => setComposerOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
          <View style={{ paddingHorizontal: 18, paddingTop: 12, flex: 1 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ color: colors.foreground, fontWeight: '800', fontSize: 18 }}>Nova conversa</Text>
              <Pressable onPress={() => setComposerOpen(false)}>
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Fechar</Text>
              </Pressable>
            </View>
            <TextInput
              value={contactQuery}
              onChangeText={setContactQuery}
              placeholder="Buscar turma, aluno ou responsável"
              placeholderTextColor={colors.input}
              style={{
                height: 48,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 14,
                paddingHorizontal: 12,
                color: colors.foreground,
                backgroundColor: colors.card,
                marginBottom: 12,
              }}
            />
            {contactsLoading ? <LoadingBlock /> : null}
            {contactsError ? <Text style={{ color: colors.destructive, marginBottom: 8 }}>{contactsError}</Text> : null}
            <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 28 }}>
              {visibleContacts.map((item) => (
                <Pressable
                  key={`${item.guardian_id}:${item.student_id}`}
                  onPress={() => openThread(item)}
                >
                  <Card style={{ flexDirection: 'row', gap: 12 }}>
                    <IconBadge name="chat" />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.foreground, fontWeight: '700' }}>{item.student_name}</Text>
                      <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>
                        {[item.guardian_name, item.guardian_relationship, item.class_name].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </Card>
                </Pressable>
              ))}
              {!contactsLoading && visibleContacts.length === 0 ? (
                <EmptyState title="Nenhum contato encontrado" detail="Tente outro nome de turma, aluno ou responsável." />
              ) : null}
            </ScrollView>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
