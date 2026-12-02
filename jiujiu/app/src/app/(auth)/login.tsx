import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { errorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Button, Card, Field, Note, Screen } from '../../components/UI';
import { colors, fontSize, spacing } from '../../theme';

function validate(account: string, password: string): string | null {
  const value = account.trim();
  if (!value) return '请输入手机号或邮箱';
  const phoneOk = /^1\d{10}$/.test(value);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (!phoneOk && !emailOk) return '请输入正确的手机号或邮箱';
  if (password.length < 8) return '密码至少 8 位';
  return null;
}

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    const message = validate(account, password);
    if (message) {
      Alert.alert('请检查输入', message);
      return;
    }
    setSubmitting(true);
    try {
      await signIn(account, password);
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert('登录失败', errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.brandBlock}>
        <View style={styles.mark}>
          <Text style={styles.markText}>救</Text>
        </View>
        <Text style={styles.title}>救在身边</Text>
        <Text style={styles.subtitle}>邻里急救互助 · 一键呼叫响应</Text>
      </View>

      <Card style={styles.formCard}>
        <Field
          label="手机号或邮箱"
          value={account}
          onChangeText={setAccount}
          placeholder="请输入手机号或邮箱"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="username"
        />
        <Field
          label="密码"
          value={password}
          onChangeText={setPassword}
          placeholder="请输入密码"
          secureTextEntry
          textContentType="password"
        />
        <Button
          title="登录"
          onPress={submit}
          loading={submitting}
          disabled={submitting}
          accessibilityHint="使用手机号或邮箱登录"
        />
        <Button
          title="没有账号？立即注册"
          variant="ghost"
          onPress={() => router.push('/(auth)/register')}
        />
      </Card>

      <Note>
        演示账号：市民 13800000000 / Citizen12345；志愿者 vol1@jiujiu.cn / Vol12345
      </Note>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', gap: spacing.lg },
  brandBlock: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  mark: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { color: colors.white, fontSize: 30, fontWeight: '800' },
  title: { color: colors.text, fontSize: fontSize.h1, fontWeight: '800' },
  subtitle: { color: colors.muted, fontSize: fontSize.small },
  formCard: { gap: spacing.md },
});
