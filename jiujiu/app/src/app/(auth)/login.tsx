import React, { useState } from 'react';
import { View } from 'react-native';
import { Link, router } from 'expo-router';
import { useAuth } from '../../auth/AuthContext';
import { api, showApiError, ApiError } from '../../api/client';
import { Screen, Card, Txt, Button, Field } from '../../components/UI';
import { palette, spacing } from '../../theme';

export default function Login() {
  const { login } = useAuth();
  const [account, setAccount] = useState('13800000000');
  const [password, setPassword] = useState('Citizen12345');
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
        <Txt variant="h1" style={{ color: palette.primary }}>🚑 救在身边</Txt>
        <Txt variant="muted" style={{ marginTop: spacing.sm }}>一键呼救 · 智能调度 · 邻里互助</Txt>
      </View>

      <Card>
        <Txt variant="h2">登录</Txt>
        <Txt variant="muted" style={{ marginBottom: spacing.md, marginTop: 2 }}>手机号或邮箱 + 密码</Txt>
        <Field label="账号" value={account} onChangeText={setAccount} placeholder="手机号 / 邮箱" autoCapitalize="none" keyboardType="default" />
        <Field label="密码" value={password} onChangeText={setPassword} placeholder="至少 8 位" secure />
        <Button title={loading ? '登录中…' : '登录'} onPress={submit} loading={loading} disabled={loading} style={{ marginTop: spacing.sm }} />
      </Card>

      <Card>
        <Txt variant="body" style={{ marginBottom: spacing.sm }}>演示账号（点击自动填入）：</Txt>
        {[
          ['居民', '13800000000', 'Citizen12345'],
          ['志愿者', 'vol1@jiujiu.cn', 'Vol12345'],
          ['调度员', 'dispatch@jiujiu.cn', 'Dispatch12345'],
          ['管理员', 'admin@jiujiu.cn', 'Admin12345']
        ].map(([label, acc, pwd]) => (
          <Link key={label} href="#" onPress={() => { setAccount(acc); setPassword(pwd); }} asChild>
            <View style={{ flexDirection: 'row', paddingVertical: spacing.xs }}>
              <Txt variant="body" style={{ color: palette.primary, width: 70 }}>{label}</Txt>
              <Txt variant="muted">{acc} / {pwd}</Txt>
            </View>
          </Link>
        ))}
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
