import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import {
  AlertCircle,
  BarChart3,
  ClipboardCheck,
  Droplets,
  GraduationCap,
  Megaphone,
  MessageSquareHeart,
  MessagesSquare,
  MoonStar,
  QrCode,
  Sparkles,
  Utensils,
} from 'lucide-react-native';

import { useAppTheme } from '@/theme/ThemeProvider';
import type { IconBadgeKey, StatusKey } from '@/theme/tokens';

const BADGE_ICONS: Record<IconBadgeKey, typeof Utensils> = {
  feeding: Utensils,
  sleep: MoonStar,
  hygiene: Droplets,
  note: MessageSquareHeart,
  announcement: Megaphone,
  poll: BarChart3,
  chat: MessagesSquare,
  reportCard: GraduationCap,
  tasks: ClipboardCheck,
  occurrence: AlertCircle,
  praise: Sparkles,
  finance: QrCode,
};

export function AppText({
  children,
  variant = 'body',
  color,
  style,
}: {
  children: ReactNode;
  variant?: 'display' | 'titleLg' | 'titleMd' | 'titleSm' | 'body' | 'bodySm' | 'label' | 'caption' | 'kpi';
  color?: string;
  style?: object;
}) {
  const { colors, typography } = useAppTheme();
  const scale = typography.scale[variant];
  const family =
    scale.fontWeight === '700'
      ? typography.fontFamily.sansBold
      : scale.fontWeight === '600'
        ? typography.fontFamily.sansSemiBold
        : scale.fontWeight === '500'
          ? typography.fontFamily.sansMedium
          : typography.fontFamily.sansRegular;
  return (
    <Text
      style={[
        {
          color: color ?? colors.foreground,
          fontFamily: family,
          fontSize: scale.fontSize,
          lineHeight: scale.lineHeight,
          letterSpacing: scale.letterSpacing,
          fontVariant: variant === 'kpi' ? ['tabular-nums'] : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors, radii, spacing, elevation } = useAppTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radii.lg,
          padding: spacing.cardPadding,
          ...elevation.card,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function IconBadge({
  name,
  size = 'md',
}: {
  name: IconBadgeKey;
  size?: 'sm' | 'md' | 'lg';
}) {
  const { colors } = useAppTheme();
  const badge = colors.iconBadges[name];
  const dim = size === 'lg' ? 50 : size === 'sm' ? 36 : 40;
  const icon = size === 'lg' ? 22 : size === 'sm' ? 17 : 19;
  const Icon = BADGE_ICONS[name];
  return (
    <View
      style={{
        width: dim,
        height: dim,
        borderRadius: size === 'lg' ? 16 : 13,
        backgroundColor: badge.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon color={badge.fg} size={icon} strokeWidth={2.1} />
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const { colors, radii, touch } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => ({
        height: touch.buttonPrimaryHeight,
        borderRadius: radii.md,
        backgroundColor: pressed ? colors.primaryPressed : colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.55 : 1,
        paddingHorizontal: 16,
      })}
    >
      {loading ? (
        <ActivityIndicator color={colors.primaryForeground} />
      ) : (
        <Text style={{ color: colors.primaryForeground, fontWeight: '600', fontSize: 14 }}>{label}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors, radii } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        height: 42,
        borderRadius: radii.md,
        backgroundColor: colors.secondary,
        borderWidth: 1,
        borderColor: colors.border,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: colors.secondaryForeground, fontWeight: '600', fontSize: 13.5 }}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  ...props
}: TextInputProps & { label: string }) {
  const { colors, radii, touch } = useAppTheme();
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: colors.mutedForeground, fontSize: 12.5, fontWeight: '600', marginBottom: 6 }}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={colors.input}
        {...props}
        style={[
          {
            height: touch.inputHeight,
            borderWidth: 1.5,
            borderColor: colors.border,
            borderRadius: radii.md,
            backgroundColor: colors.card,
            paddingHorizontal: 14,
            color: colors.foreground,
            fontSize: 14,
          },
          props.style,
        ]}
      />
    </View>
  );
}

export function StatusBadge({ status }: { status: StatusKey }) {
  const { colors } = useAppTheme();
  const token = colors.status[status];
  return (
    <View style={{ backgroundColor: token.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ color: token.fg, fontSize: 11.5, fontWeight: '700' }}>{token.label}</Text>
    </View>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceSubtle, borderRadius: 13, padding: 3, gap: 2 }}>
      {options.map((option) => {
        const active = option.id === value;
        return (
          <Pressable
            key={option.id}
            onPress={() => onChange(option.id)}
            style={{
              flex: 1,
              height: 36,
              borderRadius: 10,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? colors.card : 'transparent',
            }}
          >
            <Text
              style={{
                color: active ? colors.primary : colors.mutedForeground,
                fontSize: 12,
                fontWeight: active ? '700' : '600',
              }}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ paddingVertical: 24, alignItems: 'center' }}>
      <Text style={{ color: colors.foreground, fontWeight: '700', fontSize: 15 }}>{title}</Text>
      {detail ? (
        <Text style={{ color: colors.mutedForeground, marginTop: 6, textAlign: 'center', fontSize: 13 }}>{detail}</Text>
      ) : null}
    </View>
  );
}

export function LoadingBlock() {
  const { colors } = useAppTheme();
  return (
    <View style={{ paddingVertical: 32, alignItems: 'center' }}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function ErrorText({ message }: { message: string }) {
  const { colors } = useAppTheme();
  return <Text style={{ color: colors.destructive, fontSize: 13, marginTop: 8 }}>{message}</Text>;
}

export const uiStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
