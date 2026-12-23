import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { copyPixCode } from '@/components/PixSheet';
import { Card, EmptyState, IconBadge, LoadingBlock, PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import { useBillingPushRefresh } from '@/hooks/useBillingPushRefresh';
import { findBillingCharge, normalizeBilling, type BillingItem } from '@/lib/billing';
import { formatCurrency, formatDateBR } from '@/lib/format';
import { fetchBilling } from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

function firstParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default function ChargeDetailScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { canFinance, activeChild, activeOrganization, contextEpoch } = useAppState();
  const params = useLocalSearchParams<{ chargeId?: string | string[]; charge_kind?: string | string[] }>();
  const chargeId = firstParam(params.chargeId);
  const chargeKindParam = firstParam(params.charge_kind);
  const chargeKind =
    chargeKindParam === 'monthly_fee' || chargeKindParam === 'student_charge' ? chargeKindParam : null;
  const studentId = activeChild?.student_id ?? null;
  const organizationId = activeOrganization?.id ?? null;
  const [item, setItem] = useState<BillingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      if (!organizationId && !studentId) return;
      const normalized = normalizeBilling(await fetchBilling());
      const scoped = studentId
        ? normalized.filter((row) => !row.studentId || row.studentId === studentId)
        : normalized;
      setItem(findBillingCharge(scoped, chargeId, chargeKind) ?? findBillingCharge(normalized, chargeId, chargeKind));
    } catch (err) {
      if (!silent) {
        setItem(null);
        setError(err instanceof Error ? err.message : 'Não foi possível carregar a cobrança.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [organizationId, studentId, chargeId, chargeKind]);

  useEffect(() => {
    if (!canFinance) return undefined;
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [canFinance, load, contextEpoch]);

  useBillingPushRefresh(() => load(true), canFinance);

  if (!canFinance) return <Redirect href="/" />;

  const copyPix = async () => {
    const ok = await copyPixCode(item?.pixCopyPaste);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const openSlip = async () => {
    const url = item?.invoiceUrl || item?.bankSlipUrl;
    if (!url) return;
    await WebBrowser.openBrowserAsync(url);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 14 }}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/financeiro'))}>
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13.5 }}>‹ Voltar às cobranças</Text>
        </Pressable>
        {loading ? <LoadingBlock /> : null}
        {error ? <Text style={{ color: colors.destructive }}>{error}</Text> : null}
        {!loading && !item ? (
          <EmptyState
            title="Cobrança não encontrada"
            detail="Ela pode ter sido paga ou não estar disponível para este aluno."
          />
        ) : null}
        {item ? (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
              <IconBadge name="finance" />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.foreground, fontSize: 17, fontWeight: '800' }}>{item.title}</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>
                  {item.kind === 'student_charge' ? 'Cobrança avulsa' : 'Mensalidade'}
                  {item.subtitle && item.kind === 'monthly_fee' ? ` · ${item.subtitle}` : ''}
                </Text>
              </View>
              <StatusBadge status={item.status} />
            </View>
            <Text
              style={{
                color: colors.foreground,
                fontSize: 28,
                fontWeight: '800',
                textAlign: 'center',
                marginTop: 12,
                fontVariant: ['tabular-nums'],
              }}
            >
              {formatCurrency(item.amount)}
            </Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
              {item.status === 'paid' ? `Pago ${formatDateBR(item.paidAt)}` : `Vencimento ${formatDateBR(item.dueDate)}`}
            </Text>

            {item.status !== 'paid' && item.status !== 'cancelled' ? (
              <>
                <View
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderWidth: 1,
                    borderRadius: 16,
                    padding: 14,
                    alignSelf: 'center',
                    marginVertical: 12,
                    width: 188,
                    height: 188,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {item.pixQrImage ? (
                    <Image
                      source={{
                        uri: item.pixQrImage.startsWith('data:')
                          ? item.pixQrImage
                          : `data:image/png;base64,${item.pixQrImage}`,
                      }}
                      style={{ width: 156, height: 156, backgroundColor: '#FFFFFF' }}
                    />
                  ) : item.pixCopyPaste ? (
                    <QRCode value={item.pixCopyPaste} size={156} backgroundColor="#FFFFFF" color="#0F172A" />
                  ) : (
                    <Text style={{ color: '#475569', textAlign: 'center', fontSize: 12 }}>
                      Pix ainda não gerado para esta cobrança.
                    </Text>
                  )}
                </View>
                {item.digitableLine ? (
                  <Text style={{ color: colors.mutedForeground, fontSize: 12, marginBottom: 12 }}>
                    Linha digitável: {item.digitableLine}
                  </Text>
                ) : null}
                <PrimaryButton
                  label={copied ? '✓ Código Pix copiado!' : 'Copiar código Pix'}
                  onPress={() => void copyPix()}
                  disabled={!item.pixCopyPaste}
                />
                <View style={{ height: 9 }} />
                <SecondaryButton label="Abrir boleto / link Asaas" onPress={() => void openSlip()} />
              </>
            ) : null}
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
