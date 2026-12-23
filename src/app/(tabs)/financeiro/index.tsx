import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { PixSheet, copyPixCode } from '@/components/PixSheet';
import { Card, EmptyState, IconBadge, LoadingBlock, PrimaryButton, StatusBadge } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { useBillingPushRefresh } from '@/hooks/useBillingPushRefresh';
import { filterBilling, normalizeBilling, openBillingTotal, type BillingFilter, type BillingItem } from '@/lib/billing';
import { formatCurrency, formatDateBR } from '@/lib/format';
import { fetchBilling } from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function FinanceScreen() {
  const { colors } = useAppTheme();
  const { canFinance, activeChild, activeOrganization, contextEpoch } = useAppState();
  const studentId = activeChild?.student_id ?? null;
  const organizationId = activeOrganization?.id ?? null;
  const [items, setItems] = useState<BillingItem[]>([]);
  const [filter, setFilter] = useState<BillingFilter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<BillingItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
      setItems([]);
      setSelected(null);
    }
    try {
      if (!organizationId && !studentId) return;
      const normalized = normalizeBilling(await fetchBilling());
      setItems(
        studentId
          ? normalized.filter((item) => !item.studentId || item.studentId === studentId)
          : normalized,
      );
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : 'Não foi possível carregar o financeiro.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [organizationId, studentId]);

  useEffect(() => {
    if (!canFinance) return undefined;
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [canFinance, load, contextEpoch]);

  useBillingPushRefresh(() => load(true), canFinance);

  const visible = useMemo(() => filterBilling(items, filter), [items, filter]);
  const openCount = filterBilling(items, 'open').length;

  if (!canFinance) return <Redirect href="/" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={{ color: colors.mutedForeground, fontWeight: '600' }}>Total em aberto</Text>
          <Text style={{ color: colors.foreground, fontSize: 25, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            {formatCurrency(openBillingTotal(items))}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {([
            ['all', 'Todas'],
            ['open', `Em aberto (${openCount})`],
            ['paid', 'Pagas'],
          ] as const).map(([id, label]) => {
            const active = filter === id;
            return (
              <Pressable
                key={id}
                onPress={() => setFilter(id)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: active ? colors.primary : colors.card,
                  borderWidth: 1,
                  borderColor: active ? colors.primary : colors.border,
                }}
              >
                <Text style={{ color: active ? colors.primaryForeground : colors.mutedForeground, fontWeight: '600', fontSize: 12 }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
        {!loading && visible.length === 0 ? <EmptyState title="Nenhuma cobrança neste filtro" /> : null}
        {visible.map((item) => (
          <Pressable key={item.id} onPress={() => setSelected(item)}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: item.status === 'paid' ? 0 : 12 }}>
                <IconBadge name={item.status === 'overdue' ? 'occurrence' : item.status === 'paid' ? 'reportCard' : 'finance'} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.foreground, fontWeight: '700' }}>{item.title}</Text>
                  <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>
                    {item.kind === 'student_charge' ? 'Avulsa · ' : ''}
                    {item.status === 'paid' ? `Pago ${formatDateBR(item.paidAt)}` : `Vence ${formatDateBR(item.dueDate)}`}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ color: colors.foreground, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{formatCurrency(item.amount)}</Text>
                  <StatusBadge status={item.status} />
                </View>
              </View>
              {item.status !== 'paid' && item.status !== 'cancelled' ? (
                <PrimaryButton
                  label={copiedId === item.id ? '✓ Pix copiado!' : 'Copiar Pix'}
                  onPress={async () => {
                    const ok = await copyPixCode(item.pixCopyPaste);
                    if (ok) {
                      setCopiedId(item.id);
                      setTimeout(() => setCopiedId(null), 1600);
                    } else {
                      setSelected(item);
                    }
                  }}
                />
              ) : null}
            </Card>
          </Pressable>
        ))}
      </ScrollView>
      <PixSheet item={selected} visible={Boolean(selected)} onClose={() => setSelected(null)} />
    </SafeAreaView>
  );
}
