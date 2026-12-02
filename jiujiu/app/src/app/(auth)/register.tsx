import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { errorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Button, Card, Field, Note, Screen } from '../../components/UI';
import { colors, fontSize, radius, spacing } from '../../theme';

const PLACES = [
  { id: 'p-ty', name: '塔元庄村' },
  { id: 'p-yg', name: '阳光社区' },
  { id: 'p-jm', name: '河北经贸大学' },
];

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [placeId, setPlaceId] = useState(PLACES[0].id);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) {
      Alert.alert('请检查输入', '请填写姓名');
      return;
    }
    if (!trimmedPhone && !trimmedEmail) {
      Alert.alert('请检查输入', '请填写手机号或邮箱');
      return;
    }
    if (trimmedPhone && !/^1\d{10}$/.test(trimmedPhone)) {
      Alert.alert('请检查输入', '请输入 11 位手机号');
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      Alert.alert('请检查输入', '请输入正确的邮箱地址');
      return;
    }
    if (password.length < 8) {
      Alert.alert('请检查输入', '密码至少 8 位');
      return;
    }

    setSubmitting(true);
    try {
      await signUp({
        name: trimmedName,
        password,
        place_id: placeId,
        ...(trimmedPhone ? { phone: trimmedPhone } : {}),
        ...(trimmedEmail ? { email: trimmedEmail } : {}),
      });
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert('注册失败', errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>创建账号</Text>
        <Text style={styles.subtitle}>注册后即可发起呼救、管理健康档案</Text>
      </View>

      <Card style={styles.formCard}>
        <Field label="姓名" value={name} onChangeText={setName} placeholder="请输入真实姓名" />
        <Field
          label="手机号"
          value={phone}
          onChangeText={setPhone}
          placeholder="选填，用于接收呼救通知"
          keyboardType="phone-pad"
          maxLength={11}
        />
        <Field
          label="邮箱"
          value={email}
          onChangeText={setEmail}
          placeholder="选填，手机号与邮箱至少填写一项"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <Field
          label="密码"
          value={password}
          onChangeText={setPassword}
          placeholder="至少 8 位"
          secureTextEntry
          hint="建议包含数字与字母组合"
        />

        <View style={styles.placeBlock}>
          <Text style={styles.fieldLabel}>所属辖区</Text>
          <View style={styles.chips}>
            {PLACES.map((place) => {
              const active = place.id === placeId;
              return (
                <Pressable
                  key={place.id}
                  onPress={() => setPlaceId(place.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {place.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Button
          title="注册并登录"
          onPress={submit}
          loading={submitting}
          disabled={submitting}
        />
        <Button title="已有账号，返回登录" variant="ghost" onPress={() => router.back()} />
      </Card>

      <Note>注册即表示你已阅读并同意用户协议与隐私授权，登录后可在协议页确认授权范围。</Note>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingTop: spacing.xl },
  header: { gap: spacing.sm },
  title: { color: colors.text, fontSize: fontSize.h1, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: fontSize.small },
  formCard: { gap: spacing.md },
  fieldLabel: { color: colors.muted, fontSize: fontSize.small },
  placeBlock: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardAlt,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipActive: { borderColor: colors.red, backgroundColor: colors.redSoft },
  chipText: { color: colors.muted, fontSize: fontSize.small },
  chipTextActive: { color: colors.white, fontWeight: '600' },
});
