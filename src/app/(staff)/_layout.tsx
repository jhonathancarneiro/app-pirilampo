import { Tabs, useRouter, useSegments } from 'expo-router';
import { AlertCircle, ClipboardCheck, Megaphone, MessagesSquare, NotebookPen } from 'lucide-react-native';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { useAppState } from '@/context/AppState';
import {
  firstAllowedStaffTab,
  isStaffTabName,
  staffTabHref,
  staffTabVisibility,
} from '@/lib/staff-tabs';
import { useAppTheme } from '@/theme/ThemeProvider';

function TabIcon({
  focused,
  label,
  Icon,
}: {
  focused: boolean;
  label: string;
  Icon: typeof MessagesSquare;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ alignItems: 'center', minWidth: 58 }}>
      <View
        style={{
          width: 44,
          height: 28,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: focused ? colors.tabActivePill : 'transparent',
        }}
      >
        <Icon color={focused ? colors.tabActive : colors.tabInactive} size={19} strokeWidth={focused ? 2.3 : 1.8} />
      </View>
      <Text
        style={{
          marginTop: 3,
          fontSize: 10,
          fontWeight: focused ? '700' : '600',
          color: focused ? colors.tabActive : colors.tabInactive,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export default function StaffTabsLayout() {
  const { colors } = useAppTheme();
  const { staffPermissions, staffAccessBlock } = useAppState();
  const visibility = staffTabVisibility(staffPermissions);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (staffAccessBlock) {
      router.replace('/staff/blocked');
      return;
    }
    const current = segments[segments.length - 1];
    if (!isStaffTabName(current)) return;
    if (visibility[current]) return;
    router.replace(staffTabHref(firstAllowedStaffTab(staffPermissions)));
  }, [router, segments, staffPermissions, staffAccessBlock, visibility]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.tabBarBorder,
          height: 72,
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          href: visibility.chat ? undefined : null,
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Chat" Icon={MessagesSquare} />,
        }}
      />
      <Tabs.Screen
        name="agenda"
        options={{
          title: 'Agenda',
          href: visibility.agenda ? undefined : null,
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Agenda" Icon={NotebookPen} />,
        }}
      />
      <Tabs.Screen
        name="chamada"
        options={{
          title: 'Chamada',
          href: visibility.chamada ? undefined : null,
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Chamada" Icon={ClipboardCheck} />,
        }}
      />
      <Tabs.Screen
        name="ocorrencias"
        options={{
          title: 'Ocorrências',
          href: visibility.ocorrencias ? undefined : null,
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Ocorrências" Icon={AlertCircle} />,
        }}
      />
      <Tabs.Screen
        name="comunicados"
        options={{
          title: 'Comunicados',
          href: visibility.comunicados ? undefined : null,
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Avisos" Icon={Megaphone} />,
        }}
      />
    </Tabs>
  );
}
