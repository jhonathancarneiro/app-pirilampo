import { Stack } from 'expo-router';

import { useAppTheme } from '@/theme/ThemeProvider';

export default function FinanceLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[chargeId]" />
    </Stack>
  );
}
