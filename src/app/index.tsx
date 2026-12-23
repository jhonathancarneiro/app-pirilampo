import { Redirect } from 'expo-router';

import { useAppState } from '@/context/AppState';

export default function Index() {
  const { token, mode } = useAppState();
  if (!token) return <Redirect href="/login" />;
  return <Redirect href={mode === 'staff' ? '/(staff)/chat' : '/(tabs)'} />;
}
