import { Redirect } from 'expo-router';

import { useAppState } from '@/context/AppState';

export default function Index() {
  const { token } = useAppState();
  return <Redirect href={token ? '/(tabs)' : '/login'} />;
}
