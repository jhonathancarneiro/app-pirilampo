import { useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Bell, ChevronDown } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppState } from '@/context/AppState';
import { initials } from '@/lib/format';
import { staffRoleLabel } from '@/lib/staff-permissions';
import { useAppTheme } from '@/theme/ThemeProvider';

const PASTELS = ['#DBEAFE', '#FCE7F3', '#DCFCE7', '#E0E7FF', '#FFEDD5'];

function pastelFor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash + id.charCodeAt(i) * (i + 1)) % PASTELS.length;
  return PASTELS[hash] ?? PASTELS[0]!;
}

export function ChildAvatar({
  name,
  photoUrl,
  schoolLabel,
  size = 44,
}: {
  name: string | null | undefined;
  photoUrl?: string | null;
  schoolLabel?: string | null;
  size?: number;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ width: size, height: size }}>
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} style={{ width: size, height: size, borderRadius: 15 }} />
      ) : (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: 15,
            backgroundColor: pastelFor(name ?? 'aluno'),
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#0F172A', fontWeight: '700', fontSize: size > 46 ? 16 : 14 }}>{initials(name)}</Text>
        </View>
      )}
      {schoolLabel ? (
        <View
          style={{
            position: 'absolute',
            right: -3,
            bottom: -2,
            minWidth: 19,
            height: 19,
            borderRadius: 6,
            backgroundColor: colors.primary,
            borderWidth: 2,
            borderColor: colors.background,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 2,
          }}
        >
          <Text style={{ color: colors.primaryForeground, fontSize: 8.5, fontWeight: '800' }}>{schoolLabel}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function ChildHeader({ showBell = true }: { showBell?: boolean }) {
  const { colors } = useAppTheme();
  const router = useRouter();
  const {
    mode,
    activeChild,
    activeOrganization,
    organizations,
    children,
    selectChild,
    selectOrganization,
    selectMode,
    canSwitchProfile,
    unread,
    mobileMe,
    staffMembership,
  } = useAppState();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();

  const schoolInitials = useMemo(() => {
    const source = activeOrganization?.slug || activeOrganization?.name || 'E';
    return initials(source).slice(0, 2);
  }, [activeOrganization]);

  const grouped = useMemo(() => {
    return organizations.map((org) => ({
      org,
      kids: children.filter((child) => child.organization_id === org.id),
    }));
  }, [organizations, children]);

  const title = mode === 'staff'
    ? activeOrganization?.name ?? 'Escolher escola'
    : activeChild?.name ?? 'Escolher filho';
  const subtitle = mode === 'staff'
    ? [staffRoleLabel(staffMembership?.role), 'Modo Equipe'].filter(Boolean).join(' · ')
    : [activeChild?.grade, activeOrganization?.name].filter(Boolean).join(' · ');

  return (
    <>
      <View
        style={{
          paddingHorizontal: 18,
          paddingTop: 6,
          paddingBottom: 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <Pressable
          onPress={() => setOpen(true)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}
        >
          <ChildAvatar
            name={mode === 'staff' ? activeOrganization?.name : activeChild?.name}
            photoUrl={mode === 'staff' ? activeOrganization?.logo_url : activeChild?.photo_url}
            schoolLabel={schoolInitials}
          />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ color: colors.foreground, fontSize: 15.5, fontWeight: '700' }} numberOfLines={1}>
                {title}
              </Text>
              <ChevronDown color={colors.foreground} size={15} />
            </View>
            <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 1 }} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
        </Pressable>
        {mode === 'staff' ? (
          <Pressable
            onPress={() => router.push('/perfil')}
            style={{
              width: 40,
              height: 40,
              borderRadius: 13,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: colors.foreground, fontWeight: '800' }}>
              {initials(mobileMe?.user.name || mobileMe?.user.email || 'EQ')}
            </Text>
          </Pressable>
        ) : showBell ? (
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 13,
              backgroundColor: colors.card,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Bell color={colors.foreground} size={18} />
            {(unread?.total ?? 0) > 0 ? (
              <View
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 9,
                  width: 8,
                  height: 8,
                  borderRadius: 99,
                  backgroundColor: colors.primary,
                }}
              />
            ) : null}
          </View>
        ) : null}
      </View>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' }} onPress={() => setOpen(false)}>
          <Pressable
            onPress={(event) => event.stopPropagation()}
            style={{
              backgroundColor: colors.surfaceElevated,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: Math.max(insets.bottom, 20),
              maxHeight: '80%',
            }}
          >
            <View
              style={{
                width: 38,
                height: 4,
                borderRadius: 99,
                backgroundColor: colors.mutedForeground,
                opacity: 0.4,
                alignSelf: 'center',
                marginBottom: 14,
              }}
            />
            <Text style={{ color: colors.foreground, fontSize: 18, fontWeight: '800' }}>
              {mode === 'staff' ? 'Escola e perfil' : 'Escolher filho ou escola'}
            </Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 13, marginTop: 3, marginBottom: 16 }}>
              Troque com 1 toque sem precisar sair da conta.
            </Text>
            <ScrollView>
              {canSwitchProfile ? (
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                  {([
                    ['parent', 'Modo Pais'],
                    ['staff', 'Modo Equipe'],
                  ] as const).map(([id, label]) => {
                    const selected = mode === id;
                    return (
                      <Pressable
                        key={id}
                        onPress={async () => {
                          await selectMode(id);
                          setOpen(false);
                        }}
                        style={{
                          flex: 1,
                          height: 44,
                          borderRadius: 14,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: selected ? colors.primary : colors.card,
                          borderWidth: 1,
                          borderColor: selected ? colors.primary : colors.border,
                        }}
                      >
                        <Text style={{ color: selected ? colors.primaryForeground : colors.foreground, fontWeight: '700' }}>
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {mode === 'staff'
                ? organizations.map((org) => {
                    const selected = org.id === activeOrganization?.id;
                    return (
                      <Pressable
                        key={org.id}
                        onPress={async () => {
                          await selectOrganization(org.id);
                          setOpen(false);
                        }}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 12,
                          padding: 12,
                          borderRadius: 15,
                          borderWidth: 1.5,
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected ? colors.primarySoft : colors.card,
                          marginBottom: 9,
                        }}
                      >
                        <ChildAvatar name={org.name} photoUrl={org.logo_url} size={42} />
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.foreground, fontWeight: selected ? '700' : '600', fontSize: 14.5 }}>
                            {org.name}
                          </Text>
                          <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{org.slug ?? 'Escola'}</Text>
                        </View>
                      </Pressable>
                    );
                  })
                : grouped.map(({ org, kids }) => (
                    <View key={org.id} style={{ marginBottom: 8 }}>
                      <Text
                        style={{
                          color: colors.mutedForeground,
                          fontSize: 11,
                          fontWeight: '700',
                          letterSpacing: 0.8,
                          textTransform: 'uppercase',
                          marginBottom: 8,
                        }}
                      >
                        {org.name}
                        {org.slug ? ` · ${org.slug}` : ''}
                      </Text>
                      {kids.map((child) => {
                        const selected =
                          child.student_id === activeChild?.student_id && child.organization_id === activeOrganization?.id;
                        return (
                          <Pressable
                            key={`${child.organization_id}:${child.student_id}`}
                            onPress={async () => {
                              await selectChild(child.organization_id, child.student_id);
                              setOpen(false);
                            }}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 12,
                              padding: 12,
                              borderRadius: 15,
                              borderWidth: 1.5,
                              borderColor: selected ? colors.primary : colors.border,
                              backgroundColor: selected ? colors.primarySoft : colors.card,
                              marginBottom: 9,
                            }}
                          >
                            <ChildAvatar name={child.name} photoUrl={child.photo_url} size={42} />
                            <View style={{ flex: 1 }}>
                              <Text style={{ color: colors.foreground, fontWeight: selected ? '700' : '600', fontSize: 14.5 }}>
                                {child.name ?? 'Aluno'}
                              </Text>
                              <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>{child.grade ?? 'Turma'}</Text>
                            </View>
                            {selected ? (
                              <View style={{ backgroundColor: colors.iconBadges.announcement.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                                <Text style={{ color: colors.iconBadges.announcement.fg, fontWeight: '700', fontSize: 11.5 }}>Ativo</Text>
                              </View>
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
