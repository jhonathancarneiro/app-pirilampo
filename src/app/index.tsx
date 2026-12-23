import { Redirect } from 'expo-router';

import { useAppState } from '@/context/AppState';
import { firstAllowedStaffTab, staffTabHref } from '@/lib/staff-tabs';

export default function Index() {
  const { token, mode, staffPermissions } = useAppState();
  if (!token) return <Redirect href="/login" />;
  return <Redirect href={mode === 'staff' ? staffTabHref(firstAllowedStaffTab(staffPermissions)) : '/(tabs)'} />;
}
