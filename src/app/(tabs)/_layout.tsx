import { Tabs } from 'expo-router';
import { BookOpen, Home, MessageCircle, User, Wallet } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { useAppState } from '@/context/AppState';
import { useAppTheme } from '@/theme/ThemeProvider';

function TabIcon({
  focused,
  label,
  Icon,
  badge,
}: {
  focused: boolean;
  label: string;
  Icon: typeof Home;
  badge?: number;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ alignItems: 'center', minWidth: 64 }}>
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
        {badge && badge > 0 ? (
          <View
            style={{
              position: 'absolute',
              top: -4,
              right: 2,
              minWidth: 17,
              height: 17,
              borderRadius: 99,
              backgroundColor: colors.badgeUnreadBg,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 4,
            }}
          >
            <Text style={{ color: colors.badgeUnreadFg, fontSize: 10, fontWeight: '700' }}>{badge > 9 ? '9+' : badge}</Text>
          </View>
        ) : null}
      </View>
      <Text
        style={{
          marginTop: 3,
          fontSize: 10.5,
          fontWeight: focused ? '700' : '600',
          color: focused ? colors.tabActive : colors.tabInactive,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const { canFinance, unread } = useAppState();
  const messageBadge = (unread?.announcements ?? 0) + (unread?.circulars ?? 0) + (unread?.polls ?? 0) + (unread?.messages ?? 0);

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
        name="index"
        options={{
          title: 'Início',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Início" Icon={Home} />,
        }}
      />
      <Tabs.Screen
        name="agenda"
        options={{
          title: 'Agenda',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Agenda" Icon={BookOpen} />,
        }}
      />
      <Tabs.Screen
        name="mensagens"
        options={{
          title: 'Mensagens',
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} label="Mensagens" Icon={MessageCircle} badge={messageBadge} />
          ),
        }}
      />
      <Tabs.Screen
        name="financeiro"
        options={{
          title: 'Financeiro',
          href: canFinance ? undefined : null,
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Financeiro" Icon={Wallet} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ focused }) => <TabIcon focused={focused} label="Perfil" Icon={User} />,
        }}
      />
    </Tabs>
  );
}
