import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '../auth/AuthContext';
import { careScale, colors, fontSize, radius, spacing } from '../theme';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';
type PillTone = 'default' | 'green' | 'amber' | 'red' | 'blue' | 'muted';

type ScreenProps = {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void;
};

export function Screen({
  children,
  scroll = true,
  padded = true,
  contentStyle,
  refreshing,
  onRefresh,
}: ScreenProps) {
  const padding = padded ? { padding: spacing.lg } : undefined;
  if (!scroll) {
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <View style={[styles.flex, padding, contentStyle]}>{children}</View>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, padding, contentStyle]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={colors.muted}
              colors={[colors.red]}
              progressBackgroundColor={colors.card}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

type CardProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, style }: CardProps) {
  return <View style={[styles.card, style]}>{children}</View>;
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  size?: 'md' | 'sm';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

const buttonBackground: Record<ButtonVariant, string> = {
  primary: colors.red,
  secondary: colors.cardAlt,
  danger: colors.redSoft,
  ghost: 'transparent',
  success: colors.greenSoft,
};

const buttonBorder: Record<ButtonVariant, string> = {
  primary: colors.red,
  secondary: colors.border,
  danger: colors.redDark,
  ghost: 'transparent',
  success: colors.green,
};

const buttonTextColor: Record<ButtonVariant, string> = {
  primary: colors.white,
  secondary: colors.text,
  danger: '#FFB4AE',
  ghost: colors.text,
  success: colors.green,
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  size = 'md',
  style,
  accessibilityLabel,
  accessibilityHint,
}: ButtonProps) {
  const { care } = useAuth();
  const scale = careScale(care);
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive }}
      style={({ pressed }) => [
        styles.button,
        size === 'sm' ? styles.buttonSm : styles.buttonMd,
        {
          backgroundColor: buttonBackground[variant],
          borderColor: buttonBorder[variant],
          opacity: inactive ? 0.45 : pressed ? 0.82 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={buttonTextColor[variant]} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            {
              color: buttonTextColor[variant],
              fontSize: Math.round((size === 'sm' ? fontSize.small : fontSize.body) * scale),
            },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

type RowProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  gap?: number;
};

export function Row({ children, style, gap = spacing.sm }: RowProps) {
  return <View style={[styles.row, { gap }, style]}>{children}</View>;
}

export function Divider() {
  return <View style={styles.divider} />;
}

type SectionTitleProps = {
  title: string;
  right?: React.ReactNode;
};

export function SectionTitle({ title, right }: SectionTitleProps) {
  return (
    <Row style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {right}
    </Row>
  );
}

type PillProps = {
  label: string;
  tone?: PillTone;
};

const pillColors: Record<PillTone, { bg: string; fg: string }> = {
  default: { bg: colors.cardAlt, fg: colors.text },
  green: { bg: colors.greenSoft, fg: colors.green },
  amber: { bg: colors.amberSoft, fg: colors.amber },
  red: { bg: colors.redSoft, fg: '#FF8B82' },
  blue: { bg: colors.blueSoft, fg: colors.blue },
  muted: { bg: colors.cardAlt, fg: colors.muted },
};

export function Pill({ label, tone = 'default' }: PillProps) {
  const toneColor = pillColors[tone];
  return (
    <View style={[styles.pill, { backgroundColor: toneColor.bg }]}>
      <Text style={[styles.pillText, { color: toneColor.fg }]}>{label}</Text>
    </View>
  );
}

type FieldProps = TextInputProps & {
  label?: string;
  hint?: string;
};

export function Field({ label, hint, style, multiline, ...rest }: FieldProps) {
  return (
    <View style={styles.fieldWrap}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.faint}
        keyboardAppearance="dark"
        multiline={multiline}
        style={[styles.input, multiline ? styles.inputMultiline : null, style]}
        {...rest}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

type BatteryBarProps = {
  value: number;
  tone?: 'green' | 'amber' | 'red' | 'blue';
  showLabel?: boolean;
};

const barColors: Record<'green' | 'amber' | 'red' | 'blue', string> = {
  green: colors.green,
  amber: colors.amber,
  red: colors.red,
  blue: colors.blue,
};

export function BatteryBar({ value, tone = 'green', showLabel = true }: BatteryBarProps) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <Row style={styles.barRow}>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: barColors[tone] }]} />
      </View>
      {showLabel ? <Text style={styles.barLabel}>{Math.round(pct)}%</Text> : null}
    </Row>
  );
}

type StatTileProps = {
  label: string;
  value: string;
};

export function StatTile({ label, value }: StatTileProps) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function Loading({ label = '加载中' }: { label?: string }) {
  return (
    <View style={styles.centerBox}>
      <ActivityIndicator color={colors.red} />
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

type EmptyProps = {
  title: string;
  hint?: string;
};

export function Empty({ title, hint }: EmptyProps) {
  return (
    <View style={styles.emptyBox}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={styles.emptyHint}>{hint}</Text> : null}
    </View>
  );
}

type NoteProps = {
  children: React.ReactNode;
  tone?: 'muted' | 'amber' | 'red';
};

export function Note({ children, tone = 'muted' }: NoteProps) {
  const color =
    tone === 'amber' ? colors.amber : tone === 'red' ? '#FF8B82' : colors.muted;
  return (
    <View style={[styles.note, { borderLeftColor: color }]}>
      <Text style={[styles.noteText, { color }]}>{children}</Text>
    </View>
  );
}

type KeyValueProps = {
  label: string;
  value: string;
  valueStyle?: StyleProp<TextStyle>;
};

export function KeyValue({ label, value, valueStyle }: KeyValueProps) {
  return (
    <Row style={styles.kvRow}>
      <Text style={styles.kvLabel}>{label}</Text>
      <Text style={[styles.kvValue, valueStyle]} numberOfLines={3}>
        {value}
      </Text>
    </Row>
  );
}

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = '确认',
  cancelLabel = '取消',
  danger = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>{title}</Text>
          {message ? <Text style={styles.modalMessage}>{message}</Text> : null}
          <Row style={styles.modalActions} gap={spacing.md}>
            <Button
              title={cancelLabel}
              variant="secondary"
              onPress={onCancel}
              style={styles.flex}
            />
            <Button
              title={confirmLabel}
              variant={danger ? 'primary' : 'success'}
              onPress={onConfirm}
              style={styles.flex}
            />
          </Row>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { gap: spacing.md, paddingBottom: spacing.xxl },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  button: {
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonMd: { minHeight: 50, paddingHorizontal: spacing.lg },
  buttonSm: { minHeight: 38, paddingHorizontal: spacing.md },
  buttonText: { fontWeight: '600', textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  sectionTitleRow: { justifyContent: 'space-between', marginTop: spacing.sm },
  sectionTitle: { color: colors.text, fontSize: fontSize.h3, fontWeight: '700' },
  pill: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    alignSelf: 'flex-start',
  },
  pillText: { fontSize: fontSize.tiny, fontWeight: '700' },
  fieldWrap: { gap: spacing.xs },
  fieldLabel: { color: colors.muted, fontSize: fontSize.small },
  input: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    color: colors.text,
    fontSize: fontSize.body,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  inputMultiline: { minHeight: 90, textAlignVertical: 'top' },
  fieldHint: { color: colors.faint, fontSize: fontSize.tiny },
  barRow: { gap: spacing.sm },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.cardAlt,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: radius.pill },
  barLabel: { color: colors.muted, fontSize: fontSize.tiny, width: 42, textAlign: 'right' },
  stat: {
    flex: 1,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: spacing.xs,
  },
  statValue: { color: colors.text, fontSize: fontSize.h2, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: fontSize.tiny },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  loadingText: { color: colors.muted, fontSize: fontSize.small },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.sm,
  },
  emptyTitle: { color: colors.text, fontSize: fontSize.body, fontWeight: '600' },
  emptyHint: { color: colors.muted, fontSize: fontSize.small, textAlign: 'center' },
  note: {
    borderLeftWidth: 3,
    paddingLeft: spacing.md,
    paddingVertical: spacing.xs,
  },
  noteText: { fontSize: fontSize.small, lineHeight: 19 },
  kvRow: { justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.xs },
  kvLabel: { color: colors.muted, fontSize: fontSize.small },
  kvValue: { color: colors.text, fontSize: fontSize.small, flex: 1, textAlign: 'right' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalTitle: { color: colors.text, fontSize: fontSize.h3, fontWeight: '700' },
  modalMessage: { color: colors.muted, fontSize: fontSize.small, lineHeight: 20 },
  modalActions: { marginTop: spacing.md },
});
