import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewProps
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, radius, spacing, font } from '../theme';

type Care = { care?: boolean };

function pad(n: number, care: boolean) {
  return care ? n * 1.18 : n;
}

export function Screen({ children, style, care = false, scroll = true }: { children: React.ReactNode; style?: ViewProps['style']; care?: boolean; scroll?: boolean }) {
  const insets = useSafeAreaInsets();
  const inner = (
    <View style={[{ paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xxl, paddingHorizontal: pad(spacing.lg, care), flex: 1, backgroundColor: palette.bg }, style]}>
      {children}
    </View>
  );
  return scroll ? <ScrollView style={{ flex: 1, backgroundColor: palette.bg }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">{inner}</ScrollView> : inner;
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewProps['style'] }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewProps['style'] }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, style]}>{children}</View>;
}

export function Txt({ children, variant = 'body', color, style, care = false, numberOfLines, onPress }: {
  children: React.ReactNode; variant?: 'h1' | 'h2' | 'body' | 'muted' | 'caption' | 'bold';
  color?: string; style?: any; care?: boolean; numberOfLines?: number; onPress?: () => void;
}) {
  const size = variant === 'h1' ? pad(font.title, care) : variant === 'h2' ? pad(font.heading, care) : variant === 'caption' ? font.small : variant === 'body' ? pad(font.body, care) : font.body;
  const color_ = color || (variant === 'muted' ? palette.muted : variant === 'caption' ? palette.muted : palette.text);
  return <Text numberOfLines={numberOfLines} onPress={onPress} style={[{ fontSize: size, color: color_, fontWeight: variant === 'h1' || variant === 'h2' || variant === 'bold' ? '700' : '400' }, style]}>{children}</Text>;
}

export function Button({ title, onPress, variant = 'primary', loading, disabled, style, care = false }: {
  title: string; onPress?: () => void; variant?: 'primary' | 'danger' | 'ghost' | 'outline';
  loading?: boolean; disabled?: boolean; style?: any; care?: boolean;
}) {
  const bg = variant === 'primary' ? palette.primary : variant === 'danger' ? palette.danger : 'transparent';
  const border = variant === 'outline' ? palette.primary : 'transparent';
  const text = variant === 'primary' || variant === 'danger' ? '#fff' : variant === 'outline' ? palette.primary : palette.muted;
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} style={({ pressed }) => [styles.btn, { backgroundColor: bg, borderColor: border, borderWidth: variant === 'outline' ? 1.5 : 0, paddingVertical: pad(spacing.md, care), opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}>
      {loading ? <ActivityIndicator color={text} /> : <Text style={{ color: text, fontWeight: '700', fontSize: pad(font.body, care), textAlign: 'center' }}>{title}</Text>}
    </Pressable>
  );
}

export function Badge({ label, tone = 'default', care = false }: { label: string; tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'muted'; care?: boolean }) {
  const map: Record<string, { bg: string; fg: string }> = {
    default: { bg: palette.primarySoft, fg: palette.primary },
    primary: { bg: palette.primarySoft, fg: palette.primary },
    success: { bg: palette.successSoft, fg: palette.success },
    warning: { bg: palette.warningSoft, fg: palette.warning },
    danger: { bg: palette.dangerSoft, fg: palette.danger },
    muted: { bg: '#F1F3F5', fg: palette.muted }
  };
  const c = map[tone];
  return (
    <View style={{ backgroundColor: c.bg, paddingHorizontal: pad(spacing.sm, care), paddingVertical: 2, borderRadius: radius.pill }}>
      <Text style={{ color: c.fg, fontSize: care ? font.small + 1 : font.small, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl }}>
      <ActivityIndicator size="large" color={palette.primary} />
      {!!label && <Text style={{ marginTop: spacing.md, color: palette.muted }}>{label}</Text>}
    </View>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl * 1.5 }}>
      <Text style={{ fontSize: 40 }}>🩹</Text>
      <Text style={{ marginTop: spacing.md, fontSize: font.heading, fontWeight: '700', color: palette.text }}>{title}</Text>
      {!!hint && <Text style={{ marginTop: spacing.xs, color: palette.muted, textAlign: 'center', paddingHorizontal: spacing.xl }}>{hint}</Text>}
    </View>
  );
}

type FieldProps = TextInputProps & { label?: string; secure?: boolean };
export function Field({ label, value, onChangeText, placeholder, secure, multiline, keyboardType }: FieldProps) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      {!!label && <Text style={{ marginBottom: spacing.xs, color: palette.muted, fontSize: font.small }}>{label}</Text>}
      <TextInput
        value={value} onChangeText={onChangeText} placeholder={placeholder}
        secureTextEntry={secure} multiline={multiline} keyboardType={keyboardType}
        placeholderTextColor="#B0B7C3"
        style={styles.input}
      />
    </View>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: palette.border, marginVertical: spacing.sm }} />;
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: active ? palette.primary : '#fff', borderWidth: 1, borderColor: active ? palette.primary : palette.border, marginRight: spacing.sm, marginBottom: spacing.sm }}>
      <Text style={{ color: active ? '#fff' : palette.text, fontWeight: '600', fontSize: font.small }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.card, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md, shadowColor: '#0B1B3A', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  btn: { borderRadius: radius.md, paddingHorizontal: spacing.lg, minHeight: 44, justifyContent: 'center' },
  input: { borderWidth: 1, borderColor: palette.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md, backgroundColor: '#fff', fontSize: font.body, color: palette.ink }
});
