import React from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, shadow } from '@/theme';

export function AppText({ children, style, numberOfLines, onPress }: {
  children?: React.ReactNode; style?: any; numberOfLines?: number; onPress?: () => void;
}) {
  return <Text numberOfLines={numberOfLines} onPress={onPress} style={[{ color: colors.ink, fontSize: 14 }, style]}>{children}</Text>;
}

export function Screen({ children, scroll = true, padded = true, bg = colors.bg, footer, edges = ['top'] as any, refreshControl }: {
  children: React.ReactNode; scroll?: boolean; padded?: boolean; bg?: string; footer?: React.ReactNode; edges?: any; refreshControl?: React.ReactElement;
}) {
  const body = (
    <View style={[padded && { paddingHorizontal: 18 }, { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }]}>{children}</View>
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
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{body}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function TopBar({ title, subtitle, back = true, right, light = false }: {
  title: string; subtitle?: string; back?: boolean; right?: React.ReactNode; light?: boolean;
}) {
  const router = useRouter();
  return (
    <View style={styles.topbar}>
      {back ? (
        <Pressable onPress={() => router.back()} hitSlop={10} style={[styles.backBtn, light && { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
          <Ionicons name="chevron-back" size={22} color={light ? '#fff' : colors.ink} />
        </Pressable>
      ) : <View style={{ width: 38 }} />}
      <View style={{ flex: 1, marginLeft: 8 }}>
        <AppText style={[styles.topTitle, light && { color: '#fff' }]}>{title}</AppText>
        {!!subtitle && <AppText style={[styles.topSub, light && { color: 'rgba(255,255,255,0.72)' }]}>{subtitle}</AppText>}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; onPress?: () => void }) {
  const inner = <View style={[styles.card, style]}>{children}</View>;
  if (!onPress) return inner;
  return <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}>{inner}</Pressable>;
}

export function Btn({ label, onPress, variant = 'primary', icon, loading, disabled, small, style }: {
  label: string; onPress?: () => void; variant?: 'primary' | 'teal' | 'soft' | 'ghost' | 'danger'; icon?: any;
  loading?: boolean; disabled?: boolean; small?: boolean; style?: ViewStyle;
}) {
  const bg = variant === 'primary' ? colors.primary : variant === 'teal' ? colors.teal : variant === 'danger' ? colors.redSoft : variant === 'soft' ? colors.primarySoft : '#fff';
  const fg = variant === 'primary' || variant === 'teal' ? '#fff' : variant === 'danger' ? colors.primary : colors.primary;
  return (
    <Pressable
      onPress={disabled || loading ? undefined : onPress}
      style={({ pressed }) => [{
        height: small ? 38 : 50, borderRadius: small ? 11 : 14, paddingHorizontal: small ? 14 : 18,
        alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7,
        backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.86 : 1,
        borderWidth: variant === 'ghost' ? 1 : 0, borderColor: colors.lineStrong
      }, style]}
    >
      {loading ? <ActivityIndicator color={fg} size="small" /> : (
        <>
          {!!icon && <Ionicons name={icon} size={small ? 15 : 18} color={fg} />}
          <Text style={{ color: fg, fontWeight: '800', fontSize: small ? 13 : 15.5 }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Badge({ text, tone = 'gray', style }: { text: string; tone?: 'red' | 'amber' | 'green' | 'teal' | 'gray' | 'blue'; style?: ViewStyle }) {
  const map: any = {
    red: [colors.primarySoft, colors.primary], amber: [colors.amberSoft, colors.amber],
    green: [colors.greenSoft, colors.green], teal: [colors.tealSoft, colors.tealDark],
    gray: ['#F1F3F5', colors.sub], blue: ['#EAF0FE', colors.blue]
  };
  const [bg, fg] = map[tone];
  return (
    <View style={[{ backgroundColor: bg, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3, alignSelf: 'flex-start' }, style]}>
      <Text style={{ color: fg, fontSize: 10.5, fontWeight: '800' }}>{text}</Text>
    </View>
  );
}

export function Field({ label, hint, style, ...props }: TextInputProps & { label?: string; hint?: string; style?: any }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {!!label && <AppText style={styles.fieldLabel}>{label}</AppText>}
      <TextInput
        placeholderTextColor={colors.faint}
        style={[styles.input, props.multiline && { height: 92, paddingTop: 12, textAlignVertical: 'top' }, style]}
        {...props}
      />
      {!!hint && <AppText style={{ color: colors.faint, fontSize: 11, marginTop: 5 }}>{hint}</AppText>}
    </View>
  );
}

export function Empty({ icon = 'file-tray-outline', title, desc, action }: { icon?: any; title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 42, paddingHorizontal: 24 }}>
      <View style={{ width: 58, height: 58, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
        <Ionicons name={icon} size={26} color={colors.faint} />
      </View>
      <AppText style={{ fontSize: 15, fontWeight: '800' }}>{title}</AppText>
      {!!desc && <AppText style={{ color: colors.sub, fontSize: 12.5, marginTop: 6, textAlign: 'center', lineHeight: 19 }}>{desc}</AppText>}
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

export function Section({ title, action, children, style }: { title: string; action?: React.ReactNode; children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ marginTop: 22 }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <AppText style={styles.sectionTitle}>{title}</AppText>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Row({ icon, title, desc, right, onPress, danger }: {
  icon?: any; title: string; desc?: string; right?: React.ReactNode; onPress?: () => void; danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && onPress && { backgroundColor: '#FAFBFC' }]}>
      {!!icon && (
        <View style={[styles.rowIcon, danger && { backgroundColor: colors.redSoft }]}>
          <Ionicons name={icon} size={18} color={danger ? colors.primary : colors.ink} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <AppText style={{ fontSize: 14, fontWeight: '700', color: danger ? colors.primary : colors.ink }}>{title}</AppText>
        {!!desc && <AppText style={{ fontSize: 11.5, color: colors.faint, marginTop: 3 }}>{desc}</AppText>}
      </View>
      {right || <Ionicons name="chevron-forward" size={17} color={colors.faint} />}
    </Pressable>
  );
}

export function Avatar({ name, size = 46 }: { name?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontSize: size * 0.4, fontWeight: '800' }}>{(name || '·').slice(0, 1)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  backBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow.card },
  topTitle: { fontSize: 19, fontWeight: '800', letterSpacing: 0.2 },
  topSub: { fontSize: 11.5, color: colors.faint, marginTop: 3 },
  card: { backgroundColor: '#fff', borderRadius: radius.lg, padding: 16, ...shadow.card },
  fieldLabel: { fontSize: 12, color: colors.sub, fontWeight: '700', marginBottom: 7 },
  input: {
    height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: '#FAFBFC',
    paddingHorizontal: 13, fontSize: 14.5, color: colors.ink
  },
  sectionTitle: { fontSize: 15.5, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14 },
  rowIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: '#F5F6F8', alignItems: 'center', justifyContent: 'center' }
});
