import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChildHeader } from '@/components/ChildHeader';
import { Card, IconBadge, PrimaryButton, SecondaryButton } from '@/components/ui';
import { useAppState } from '@/context/AppState';
import {
  ACCESS_DISABLED_MESSAGE,
  OUTSIDE_ACCESS_TITLE,
  formatAccessWindowLabel,
  formatNextAccessLabel,
} from '@/lib/staff-access';
import { useAppTheme } from '@/theme/ThemeProvider';

export default function StaffAccessBlockedScreen() {
  const { colors } = useAppTheme();
  const {
    staffAccessBlock,
    canSwitchProfile,
    selectMode,
    retryStaffAccess,
  } = useAppState();
  const [retrying, setRetrying] = useState(false);
  const disabled = staffAccessBlock?.kind === 'disabled';
  const nextLabel = formatNextAccessLabel(staffAccessBlock?.next_window_start);
  const windows = staffAccessBlock?.windows ?? [];

  const retry = async () => {
    setRetrying(true);
    try {
      await retryStaffAccess();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ChildHeader showBell={false} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 28, gap: 16 }}>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <IconBadge name={disabled ? 'occurrence' : 'chat'} />
            <Text style={{ flex: 1, color: colors.foreground, fontSize: 20, fontWeight: '800' }}>
              {disabled ? ACCESS_DISABLED_MESSAGE : OUTSIDE_ACCESS_TITLE}
            </Text>
          </View>
          {disabled ? (
            <Text style={{ color: colors.mutedForeground, lineHeight: 20 }}>
              O Modo Equipe fica fechado até a direção reativar o seu acesso.
            </Text>
          ) : (
            <>
              <Text style={{ color: colors.foreground, fontWeight: '700', lineHeight: 22 }}>
                {nextLabel ?? 'Aguarde a liberação do próximo horário pela escola.'}
              </Text>
              <Text style={{ color: colors.mutedForeground, lineHeight: 20 }}>
                O horário é conferido pelo servidor da escola. O relógio do celular não libera o acesso.
              </Text>
            </>
          )}
        </Card>

        {!disabled ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: colors.foreground, fontWeight: '800' }}>Suas faixas de acesso</Text>
            {windows.length === 0 ? (
              <Text style={{ color: colors.mutedForeground }}>
                Nenhuma faixa foi informada para o seu perfil nesta escola.
              </Text>
            ) : (
              windows.map((window) => (
                <Text
                  key={`${window.weekday}:${window.start}:${window.end}`}
                  style={{ color: colors.foreground, fontWeight: '600' }}
                >
                  {formatAccessWindowLabel(window)}
                </Text>
              ))
            )}
          </Card>
        ) : null}

        <PrimaryButton label="Tentar novamente" onPress={() => void retry()} loading={retrying} />
        {canSwitchProfile ? (
          <SecondaryButton label="Ir para o Modo Pais" onPress={() => void selectMode('parent')} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
