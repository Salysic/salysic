import React, { useState } from 'react';
import { View } from 'react-native';
import { Link, router } from 'expo-router';
import { useAuth } from '../../auth/AuthContext';
import { api, showApiError, ApiError } from '../../api/client';
import { Screen, Card, Txt, Button, Field } from '../../components/UI';
import { palette, spacing } from '../../theme';

export default function Login() {
  const { login } = useAuth();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!account || !password) return;
    setLoading(true);
    try {
      await login(account, password);
      router.replace('/(tabs)');
    } catch (e) {
      showApiError(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: spacing.xxl, marginBottom: spacing.xl }}>
        <Txt variant="h1" style={{ color: palette.primary }}>＋ 救在身边</Txt>
        <Txt variant="muted" style={{ marginTop: spacing.sm }}>一键呼救 · 智能调度 · 邻里互助</Txt>
      </View>

      <Card>
        <Txt variant="h2">登录</Txt>
        <Txt variant="muted" style={{ marginBottom: spacing.md, marginTop: 2 }}>手机号或邮箱 + 密码</Txt>
        <Field label="账号" value={account} onChangeText={setAccount} placeholder="手机号 / 邮箱" autoCapitalize="none" keyboardType="default" />
        <Field label="密码" value={password} onChangeText={setPassword} placeholder="至少 8 位" secure />
        <Button title={loading ? '登录中…' : '登录'} onPress={submit} loading={loading} disabled={loading} style={{ marginTop: spacing.sm }} />
      </Card>

      <Link href="/(auth)/register" asChild>
        <Button title="没有账号？注册" variant="outline" />
      </Link>
      <Txt variant="caption" style={{ textAlign: 'center', marginTop: spacing.md }}>
        紧急情况请同时拨打 120。本平台不替代专业急救。
      </Txt>
    </Screen>
  );
}
