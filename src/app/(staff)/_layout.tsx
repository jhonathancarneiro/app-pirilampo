import { Tabs } from 'expo-router';
import { AlertCircle, ClipboardCheck, Megaphone, MessagesSquare, NotebookPen } from 'lucide-react-native';
import { Text, View } from 'react-native';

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
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Chat" Icon={MessagesSquare} />,
        }}
      />
      <Tabs.Screen
        name="agenda"
        options={{
          title: 'Agenda',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Agenda" Icon={NotebookPen} />,
        }}
      />
      <Tabs.Screen
        name="chamada"
        options={{
          title: 'Chamada',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Chamada" Icon={ClipboardCheck} />,
        }}
      />
      <Tabs.Screen
        name="ocorrencias"
        options={{
          title: 'Ocorrências',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Ocorrências" Icon={AlertCircle} />,
        }}
      />
      <Tabs.Screen
        name="comunicados"
        options={{
          title: 'Comunicados',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Avisos" Icon={Megaphone} />,
        }}
      />
    </Tabs>
  );
}
