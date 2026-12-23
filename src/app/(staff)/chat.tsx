import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { Card, EmptyState, IconBadge, LoadingBlock } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { filterStaffConversations } from '@/lib/chat';
import { formatDateTimeBR } from '@/lib/format';
import { fetchStaffConversations, type StaffConversation } from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function StaffChatListScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { activeOrganization, contextEpoch, staffPermissions } = useAppState();
  const organizationId = activeOrganization?.id ?? null;
  const [rows, setRows] = useState<StaffConversation[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRows([]);
    try {
      if (!organizationId) return;
      setRows(await fetchStaffConversations());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as conversas.');
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, contextEpoch]);

  const visible = useMemo(() => filterStaffConversations(rows, query), [rows, query]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <View style={{ paddingHorizontal: 18, flex: 1 }}>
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
            marginBottom: 12,
          }}
        />
        {staffPermissions?.can_chat === false ? (
          <EmptyState title="Chat indisponível" detail="Seu papel nesta escola não tem acesso às mensagens." />
        ) : null}
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
        <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 28 }}>
          {visible.map((item) => (
            <Pressable
              key={`${item.guardian_id}:${item.student_id}`}
              onPress={() =>
                router.push({
                  pathname: '/staff/thread',
                  params: {
                    student_id: item.student_id,
                    guardian_id: item.guardian_id,
                    student_name: item.student_name,
                    guardian_name: item.guardian_name,
                  },
                })
              }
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
            <EmptyState title="Nenhuma conversa encontrada" detail="As conversas das famílias aparecem aqui." />
          ) : null}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
