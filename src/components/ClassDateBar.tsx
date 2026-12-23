import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import type { StaffClass } from '@/services/api';
import { useAppTheme } from '@/theme/ThemeProvider';

export function ClassDateBar({
  classes,
  classId,
  onClassChange,
  date,
  onDateChange,
}: {
  classes: StaffClass[];
  classId: string | null;
  onClassChange: (id: string) => void;
  date: string;
  onDateChange: (value: string) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ gap: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {classes.map((item) => {
          const active = item.id === classId;
          return (
            <Pressable
              key={item.id}
              onPress={() => onClassChange(item.id)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: active ? colors.primary : colors.card,
                borderWidth: 1,
                borderColor: active ? colors.primary : colors.border,
              }}
            >
              <Text style={{ color: active ? colors.primaryForeground : colors.foreground, fontWeight: '700', fontSize: 12.5 }}>
                {item.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <TextInput
        value={date}
        onChangeText={onDateChange}
        placeholder="AAAA-MM-DD"
        placeholderTextColor={colors.input}
        style={{
          height: 44,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 14,
          paddingHorizontal: 12,
          color: colors.foreground,
          backgroundColor: colors.card,
        }}
      />
    </View>
  );
}
