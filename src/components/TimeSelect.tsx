import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { formatTimeHHMM, timeToMinutes } from '@/lib/team-access';
import { useAppTheme } from '@/theme/ThemeProvider';

const HOURS = Array.from({ length: 24 }, (_, index) => index);
const MINUTES = Array.from({ length: 60 }, (_, index) => index);

export function TimeSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  const minutes = timeToMinutes(value) ?? 7 * 60;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={{
          minWidth: 86,
          height: 40,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.card,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 10,
        }}
      >
        <Text style={{ color: colors.mutedForeground, fontSize: 10, fontWeight: '700' }}>{label}</Text>
        <Text style={{ color: colors.foreground, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{value}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' }}
          onPress={() => setOpen(false)}
        >
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={{
              backgroundColor: colors.surfaceElevated,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              padding: 18,
              maxHeight: '70%',
            }}
          >
            <Text style={{ color: colors.foreground, fontWeight: '800', fontSize: 16, marginBottom: 12 }}>
              {label} · HH:MM
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <ScrollView style={{ flex: 1, maxHeight: 280 }}>
                {HOURS.map((item) => {
                  const selected = item === hour;
                  return (
                    <Pressable
                      key={`h-${item}`}
                      onPress={() => onChange(formatTimeHHMM(item, minute))}
                      style={{
                        paddingVertical: 8,
                        borderRadius: 10,
                        backgroundColor: selected ? colors.primarySoft : 'transparent',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: selected ? colors.primary : colors.foreground, fontWeight: '700' }}>
                        {String(item).padStart(2, '0')} h
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <ScrollView style={{ flex: 1, maxHeight: 280 }}>
                {MINUTES.map((item) => {
                  const selected = item === minute;
                  return (
                    <Pressable
                      key={`m-${item}`}
                      onPress={() => onChange(formatTimeHHMM(hour, item))}
                      style={{
                        paddingVertical: 8,
                        borderRadius: 10,
                        backgroundColor: selected ? colors.primarySoft : 'transparent',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: selected ? colors.primary : colors.foreground, fontWeight: '700' }}>
                        {String(item).padStart(2, '0')} min
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
            <Pressable onPress={() => setOpen(false)} style={{ marginTop: 12, alignItems: 'center' }}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Concluir</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
