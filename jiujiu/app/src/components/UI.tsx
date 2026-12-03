import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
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
import { palette, radius, spacing, font, shadow } from '../theme';
import { BrandMark } from './Icons';

type Care = { care?: boolean };

function pad(n: number, care: boolean) {
  return care ? n * 1.18 : n;
}

export function Screen({ children, style, care = false, scroll = true }: { children: React.ReactNode; style?: ViewProps['style']; care?: boolean; scroll?: boolean }) {
  const insets = useSafeAreaInsets();
  const inner = (
    <View
      style={[
        {
          paddingTop: insets.top + spacing.lg,
          paddingBottom: insets.bottom + spacing.xxl,
          paddingHorizontal: pad(spacing.lg, care),
          flex: 1,
          width: '100%',
          maxWidth: Platform.OS === 'web' ? 560 : undefined,
          alignSelf: 'center',
          backgroundColor: palette.bg
        },
        style
      ]}
    >
      {children}
    </View>
  );
  return scroll ? (
    <ScrollView style={{ flex: 1, backgroundColor: palette.bg }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
      {inner}
    </ScrollView>
  ) : inner;
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewProps['style'] }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewProps['style'] }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, style]}>{children}</View>;
}

type TxtVariant = 'display' | 'h1' | 'h2' | 'body' | 'muted' | 'caption' | 'bold' | 'label';
export function Txt({ children, variant = 'body', color, style, care = false, numberOfLines, onPress }: {
  children: React.ReactNode; variant?: TxtVariant;
  color?: string; style?: any; care?: boolean; numberOfLines?: number; onPress?: () => void;
}) {
  const size =
    variant === 'display' ? pad(font.display, care)
      : variant === 'h1' ? pad(font.title, care)
        : variant === 'h2' ? pad(font.heading, care)
          : variant === 'caption' ? font.small
            : variant === 'label' ? font.tiny
              : variant === 'body' ? pad(font.body, care) : font.body;
  const color_ = color || (variant === 'muted' || variant === 'caption' || variant === 'label' ? palette.muted : palette.text);
  return (
    <Text
      numberOfLines={numberOfLines}
      onPress={onPress}
      style={[
        {
          fontSize: size,
          color: color_,
          fontWeight: variant === 'display' || variant === 'h1' || variant === 'h2' || variant === 'bold' ? '800' : '400',
          letterSpacing: variant === 'display' ? -1 : variant === 'h1' ? -0.6 : variant === 'h2' ? -0.2 : variant === 'label' ? 1.2 : 0,
          lineHeight: variant === 'display' ? size * 1.16 : variant === 'h1' ? size * 1.25 : undefined
        },
        style
      ]}
    >
      {children}
    </Text>
  );
}

export function Button({ title, onPress, variant = 'primary', loading, disabled, style, care = false }: {
  title: string; onPress?: () => void; variant?: 'primary' | 'danger' | 'ghost' | 'outline';
  loading?: boolean; disabled?: boolean; style?: any; care?: boolean;
}) {
  const bg = variant === 'primary' ? palette.primary : variant === 'danger' ? palette.danger : 'transparent';
  const border = variant === 'outline' ? palette.primary : 'transparent';
  const text = variant === 'primary' || variant === 'danger' ? '#fff' : variant === 'outline' ? palette.primary : palette.muted;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          borderColor: border,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          paddingVertical: pad(13, care),
          opacity: disabled ? 0.45 : pressed ? 0.86 : 1
        },
        style
      ]}
    >
      {loading ? <ActivityIndicator color={text} /> : <Text style={{ color: text, fontWeight: '700', fontSize: pad(font.body, care), textAlign: 'center', letterSpacing: 0.2 }}>{title}</Text>}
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
    muted: { bg: '#F0EDE4', fg: palette.muted }
  };
  const c = map[tone];
  return (
    <View style={{ backgroundColor: c.bg, paddingHorizontal: pad(10, care), paddingVertical: 3, borderRadius: radius.pill }}>
      <Text style={{ color: c.fg, fontSize: care ? font.small + 1 : font.small, fontWeight: '700', letterSpacing: 0.2 }}>{label}</Text>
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
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl * 1.2 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
        <BrandMark size={34} />
      </View>
      <Text style={{ marginTop: spacing.md, fontSize: font.heading, fontWeight: '700', color: palette.text }}>{title}</Text>
      {!!hint && <Text style={{ marginTop: spacing.xs, color: palette.muted, textAlign: 'center', paddingHorizontal: spacing.xl, lineHeight: 20 }}>{hint}</Text>}
    </View>
  );
}

type FieldProps = TextInputProps & { label?: string; secure?: boolean };
export function Field({ label, value, onChangeText, placeholder, secure, multiline, keyboardType }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: spacing.md }}>
      {!!label && (
        <Text style={{ marginBottom: 6, color: palette.muted, fontSize: font.tiny, fontWeight: '700', letterSpacing: 1.1 }}>
          {label}
        </Text>
      )}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        secureTextEntry={secure}
        multiline={multiline}
        keyboardType={keyboardType}
        placeholderTextColor="#A9B4AF"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, focused && { borderColor: palette.primary, backgroundColor: '#FFFFFF' }]}
      />
    </View>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: palette.line, marginVertical: spacing.sm }} />;
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: spacing.md,
        paddingVertical: 7,
        borderRadius: radius.pill,
        backgroundColor: active ? palette.primary : '#FFFFFF',
        borderWidth: 1,
        borderColor: active ? palette.primary : palette.border,
        marginRight: spacing.sm,
        marginBottom: spacing.sm
      }}
    >
      <Text style={{ color: active ? '#FFFFFF' : palette.text, fontWeight: '600', fontSize: font.small }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: palette.line,
    ...shadow.card
  },
  btn: { borderRadius: radius.pill, paddingHorizontal: spacing.lg, minHeight: 48, justifyContent: 'center' },
  input: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 13,
    backgroundColor: '#FBFAF5',
    fontSize: font.body,
    color: palette.ink
  }
});
