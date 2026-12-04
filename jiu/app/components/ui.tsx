import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type RefreshControlProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { colors, radius, shadow } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function AppText({
  children,
  style,
  numberOfLines,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  onPress?: () => void;
}) {
  return (
    <Text numberOfLines={numberOfLines} onPress={onPress} style={[{ color: colors.ink, fontSize: 14 }, style]}>
      {children}
    </Text>
  );
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  bg = colors.bg,
  footer,
  edges = ['top'],
  refreshControl,
  contentStyle,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  bg?: string;
  footer?: React.ReactNode;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  refreshControl?: React.ReactElement<RefreshControlProps>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const inner = (
    <View style={[padded && { paddingHorizontal: 18 }, { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }, contentStyle]}>
      {children}
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={edges}>
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 104, paddingTop: 6 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          {inner}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{inner}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function TopBar({
  title,
  subtitle,
  back = true,
  right,
  light = false,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  right?: React.ReactNode;
  light?: boolean;
}) {
  const router = useRouter();
  return (
    <View style={s.topbar}>
      {back ? (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          hitSlop={10}
          style={[s.backBtn, light && { backgroundColor: 'rgba(255,255,255,0.18)' }]}
        >
          <Ionicons name="chevron-back" size={22} color={light ? '#fff' : colors.ink} />
        </Pressable>
      ) : (
        <View style={{ width: 38 }} />
      )}
      <View style={{ flex: 1, marginLeft: 8 }}>
        <AppText style={[s.topTitle, light && { color: '#fff' }]}>{title}</AppText>
        {!!subtitle && <AppText style={[s.topSub, light && { color: 'rgba(255,255,255,0.72)' }]}>{subtitle}</AppText>}
      </View>
      {right}
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  padded?: boolean;
}) {
  const body = <View style={[s.card, padded && { padding: 16 }, style]}>{children}</View>;
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

export type BtnVariant = 'primary' | 'teal' | 'danger' | 'soft' | 'ghost' | 'dark';

export function Btn({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  small,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: BtnVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const solid =
    variant === 'teal'
      ? colors.teal
      : variant === 'danger'
        ? colors.redSoft
        : variant === 'soft'
          ? colors.primarySoft
          : variant === 'dark'
            ? colors.ink
            : '#fff';
  const fg = variant === 'primary' || variant === 'teal' || variant === 'dark' ? '#fff' : colors.primary;
  const height = small ? 38 : 46;
  const box: StyleProp<ViewStyle> = [
    {
      height,
      borderRadius: small ? 11 : 14,
      paddingHorizontal: small ? 14 : 18,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 7,
      backgroundColor: solid,
      opacity: disabled ? 0.45 : 1,
      borderWidth: variant === 'ghost' ? 1 : 0,
      borderColor: colors.line,
    },
    style,
  ];
  const content = loading ? (
    <ActivityIndicator color={fg} size="small" />
  ) : (
    <>
      {!!icon && <Ionicons name={icon} size={small ? 15 : 18} color={fg} />}
      <Text style={{ color: fg, fontWeight: '800', fontSize: small ? 13 : 15.5 }}>{label}</Text>
    </>
  );
  return (
    <Pressable onPress={disabled || loading ? undefined : onPress} style={({ pressed }) => [box, pressed && { opacity: 0.88 }]}>
      {variant === 'primary' ? (
        <LinearGradient
          colors={['#FF6A5C', '#E0241D']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFillObject, { borderRadius: small ? 11 : 14 }]}
        />
      ) : null}
      {content}
    </Pressable>
  );
}

export type Tone = 'red' | 'amber' | 'green' | 'teal' | 'gray' | 'blue' | 'violet';

const TONES: Record<Tone, [string, string]> = {
  red: [colors.primarySoft, colors.primary],
  amber: [colors.amberSoft, colors.amber],
  green: [colors.greenSoft, colors.green],
  teal: [colors.tealSoft, colors.tealDark],
  gray: ['#F1F3F5', colors.sub],
  blue: [colors.blueSoft, colors.blue],
  violet: [colors.violetSoft, colors.violet],
};

export function Badge({ text, tone = 'gray', style }: { text: string; tone?: Tone; style?: StyleProp<ViewStyle> }) {
  const [bg, fg] = TONES[tone] || TONES.gray;
  return (
    <View style={[{ backgroundColor: bg, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3, alignSelf: 'flex-start' }, style]}>
      <Text style={{ color: fg, fontSize: 10.5, fontWeight: '800' }}>{text}</Text>
    </View>
  );
}

export function Field({
  label,
  hint,
  style,
  ...props
}: { label?: string; hint?: string; style?: StyleProp<TextStyle> } & TextInputProps) {
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <AppText style={s.fieldLabel}>{label}</AppText>}
      <TextInput
        placeholderTextColor={colors.faint}
        style={[
          s.input,
          props.multiline && { height: 92, paddingTop: 12, textAlignVertical: 'top' },
          style,
        ]}
        {...props}
      />
      {!!hint && <AppText style={{ color: colors.faint, fontSize: 11, marginTop: 5 }}>{hint}</AppText>}
    </View>
  );
}

export function Empty({
  icon = 'file-tray-outline',
  title,
  desc,
  action,
}: {
  icon?: IconName;
  title: string;
  desc?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 42, paddingHorizontal: 24 }}>
      <View style={s.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.faint} />
      </View>
      <AppText style={{ fontSize: 15, fontWeight: '800' }}>{title}</AppText>
      {!!desc && (
        <AppText style={{ color: colors.sub, fontSize: 12.5, marginTop: 6, textAlign: 'center', lineHeight: 19 }}>
          {desc}
        </AppText>
      )}
      {!!action && <View style={{ marginTop: 16 }}>{action}</View>}
    </View>
  );
}

export function Loading({ text = '加载中' }: { text?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60 }}>
      <ActivityIndicator color={colors.primary} />
      <AppText style={{ color: colors.faint, fontSize: 12, marginTop: 10 }}>{text}</AppText>
    </View>
  );
}

export function Section({
  title,
  action,
  children,
  style,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ marginTop: 22 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <AppText style={s.sectionTitle}>{title}</AppText>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Row({
  icon,
  title,
  desc,
  right,
  onPress,
  danger,
}: {
  icon?: IconName;
  title: string;
  desc?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && onPress ? { backgroundColor: '#FAFBFC' } : null]}
    >
      {!!icon && (
        <View style={[s.rowIcon, danger && { backgroundColor: colors.redSoft }]}>
          <Ionicons name={icon} size={18} color={danger ? colors.primary : colors.ink} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <AppText style={{ fontSize: 14, fontWeight: '700', color: danger ? colors.primary : colors.ink }}>
          {title}
        </AppText>
        {!!desc && <AppText style={{ fontSize: 11.5, color: colors.faint, marginTop: 3 }}>{desc}</AppText>}
      </View>
      {right || <Ionicons name="chevron-forward" size={17} color={colors.faint} />}
    </Pressable>
  );
}

export function Avatar({ name, size = 46, tone = colors.primary }: { name?: string; size?: number; tone?: string }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: tone,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#fff', fontSize: 0.4 * size, fontWeight: '800' }}>{(name || '·').slice(0, 1)}</Text>
    </View>
  );
}

export function IconBtn({
  icon,
  onPress,
  size = 38,
  color = colors.ink,
  bg = '#fff',
  style,
}: {
  icon: IconName;
  onPress?: () => void;
  size?: number;
  color?: string;
  bg?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={size * 0.48} color={color} />
    </Pressable>
  );
}

export function Pill({
  icon,
  label,
  onPress,
  tone = 'gray',
  style,
}: {
  icon?: IconName;
  label: string;
  onPress?: () => void;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
}) {
  const [bg, fg] = TONES[tone] || TONES.gray;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          backgroundColor: bg,
          borderRadius: radius.pill,
          paddingHorizontal: 11,
          paddingVertical: 6,
          opacity: pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {!!icon && <Ionicons name={icon} size={13} color={fg} />}
      <Text style={{ color: fg, fontSize: 11.5, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={s.segWrap}>
      {items.map((it) => {
        const active = it.value === value;
        return (
          <Pressable key={it.value} onPress={() => onChange(it.value)} style={[s.segItem, active && s.segActive]}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? colors.primary : colors.sub }}>
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: colors.line }, style]} />;
}

export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={s.mask} onPress={onClose} />
      <View style={s.sheetWrap} pointerEvents="box-none">
        <View style={s.sheet}>
          <View style={s.handle} />
          {!!title && (
            <View style={s.sheetHead}>
              <AppText style={{ fontSize: 19, fontWeight: '800' }}>{title}</AppText>
              <IconBtn icon="close" size={32} bg="#F3F4F7" color={colors.sub} onPress={onClose} />
            </View>
          )}
          <ScrollView
            style={{ maxHeight: 460 }}
            contentContainerStyle={{ paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer}
        </View>
      </View>
    </Modal>
  );
}

export function Confirm({
  visible,
  title,
  message,
  confirmLabel = '确认',
  cancelLabel = '取消',
  danger,
  loading,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={[s.mask, { alignItems: 'center', justifyContent: 'center', padding: 28 }]}>
        <View style={s.dialog}>
          <AppText style={{ fontSize: 17, fontWeight: '800', textAlign: 'center' }}>{title}</AppText>
          {!!message && (
            <AppText style={{ color: colors.sub, fontSize: 12.5, lineHeight: 19, textAlign: 'center', marginTop: 8 }}>
              {message}
            </AppText>
          )}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <Btn label={cancelLabel} variant="ghost" onPress={onCancel} style={{ flex: 1 }} />
            <Btn label={confirmLabel} variant={danger ? 'primary' : 'primary'} loading={loading} onPress={onConfirm} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  topbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.soft,
  },
  topTitle: { fontSize: 19, fontWeight: '800', letterSpacing: 0.2 },
  topSub: { fontSize: 11.5, color: colors.faint, marginTop: 3 },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, ...shadow.card },
  fieldLabel: { fontSize: 12, color: colors.sub, fontWeight: '700', marginBottom: 7 },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FAFBFC',
    paddingHorizontal: 13,
    fontSize: 14.5,
    color: colors.ink,
  },
  sectionTitle: { fontSize: 15.5, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#F5F6F8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    ...shadow.soft,
  },
  segWrap: {
    flexDirection: 'row',
    backgroundColor: '#F1F3F5',
    borderRadius: 12,
    padding: 3,
    gap: 3,
  },
  segItem: { flex: 1, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segActive: { backgroundColor: '#fff', ...shadow.soft },
  mask: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.mask },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 26,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  handle: { width: 38, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong, alignSelf: 'center', marginBottom: 10 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  dialog: { width: '100%', maxWidth: 340, backgroundColor: '#fff', borderRadius: radius.xl, padding: 20, ...shadow.card },
});
