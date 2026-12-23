import { Redirect } from 'expo-router';

import { useAppState } from '@/context/AppState';
import { firstAllowedStaffTab, staffTabHref } from '@/lib/staff-tabs';

export default function Index() {
  const { token, mode, staffPermissions, staffAccessBlock } = useAppState();
  if (!token) return <Redirect href="/login" />;
  if (mode === 'staff' && staffAccessBlock) return <Redirect href="/staff/blocked" />;
  return <Redirect href={mode === 'staff' ? staffTabHref(firstAllowedStaffTab(staffPermissions)) : '/(tabs)'} />;
}
