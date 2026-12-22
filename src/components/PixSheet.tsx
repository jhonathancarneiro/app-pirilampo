import { useState } from 'react';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconBadge, PrimaryButton, SecondaryButton, StatusBadge } from '@/components/ui';
import type { BillingItem } from '@/lib/billing';
import { formatCurrency, formatDateBR } from '@/lib/format';
import { useAppTheme } from '@/theme/ThemeProvider';

export function PixSheet({
  item,
  visible,
  onClose,
}: {
  item: BillingItem | null;
  visible: boolean;
  onClose: () => void;
}) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState(false);

  if (!item) return null;

  const copyPix = async () => {
    if (!item.pixCopyPaste) return;
    await Clipboard.setStringAsync(item.pixCopyPaste, { android: { isSensitive: true } });
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const openAsaas = async () => {
    const url = item.invoiceUrl || item.bankSlipUrl;
    if (!url) return;
    await WebBrowser.openBrowserAsync(url);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable
          onPress={(event) => event.stopPropagation()}
          style={{
            backgroundColor: colors.surfaceElevated,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 24),
          }}
        >
          <View style={{ width: 38, height: 4, borderRadius: 99, backgroundColor: colors.mutedForeground, opacity: 0.4, alignSelf: 'center', marginBottom: 14 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <IconBadge name="finance" />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.foreground, fontSize: 17, fontWeight: '800' }}>Pagar com Pix ou Boleto</Text>
              <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{item.title}</Text>
            </View>
            <StatusBadge status={item.status} />
          </View>
          <Text style={{ color: colors.foreground, fontSize: 28, fontWeight: '800', textAlign: 'center', marginTop: 12, fontVariant: ['tabular-nums'] }}>
            {formatCurrency(item.amount)}
          </Text>
          <Text style={{ color: colors.mutedForeground, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
            Vencimento {formatDateBR(item.dueDate)} · QR Code sobre fundo branco
          </Text>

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
                source={{ uri: item.pixQrImage.startsWith('data:') ? item.pixQrImage : `data:image/png;base64,${item.pixQrImage}` }}
                style={{ width: 156, height: 156, backgroundColor: '#FFFFFF' }}
              />
            ) : item.pixCopyPaste ? (
              <QRCode value={item.pixCopyPaste} size={156} backgroundColor="#FFFFFF" color="#0F172A" />
            ) : (
              <Text style={{ color: '#475569', textAlign: 'center', fontSize: 12 }}>Pix ainda não gerado para esta cobrança.</Text>
            )}
          </View>

          {item.pixCopyPaste ? (
            <Text
              numberOfLines={1}
              style={{
                fontFamily: 'JetBrainsMono_400Regular',
                fontSize: 11,
                backgroundColor: colors.muted,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: 10,
                padding: 10,
                color: colors.mutedForeground,
                marginBottom: 12,
              }}
            >
              {item.pixCopyPaste}
            </Text>
          ) : null}

          {item.digitableLine ? (
            <Text style={{ color: colors.mutedForeground, fontSize: 12, marginBottom: 12 }}>
              Linha digitável: {item.digitableLine}
            </Text>
          ) : null}

          <PrimaryButton
            label={copied ? '✓ Código Pix copiado!' : 'Copiar código Pix'}
            onPress={copyPix}
            disabled={!item.pixCopyPaste}
          />
          <View style={{ height: 9 }} />
          <SecondaryButton label="Abrir boleto / link Asaas" onPress={openAsaas} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export async function copyPixCode(code: string | null | undefined): Promise<boolean> {
  if (!code) return false;
  await Clipboard.setStringAsync(code, { android: { isSensitive: true } });
  return true;
}
