import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Link, router } from 'expo-router';
import { useAuth } from '../../auth/AuthContext';
import { api, showApiError, ApiError } from '../../api/client';
import { Screen, Card, Txt, Button, Field } from '../../components/UI';
import { BrandMark, Icon } from '../../components/Icons';
import { palette, spacing, shadow } from '../../theme';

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
      <View style={styles.hero}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <BrandMark size={40} />
          <View style={{ marginLeft: spacing.sm }}>
            <Txt style={{ color: '#F5F2EA', fontSize: 16, fontWeight: '800', letterSpacing: 0.5 }}>救在身边</Txt>
            <Txt style={{ color: '#8FB0A7', fontSize: 10, letterSpacing: 1.4, marginTop: 1 }}>NEIGHBORHOOD RESCUE</Txt>
          </View>
        </View>

        <Txt style={{ color: '#F5F2EA', fontSize: 30, lineHeight: 40, fontWeight: '800', letterSpacing: -0.8, marginTop: spacing.xl }}>
          每一次呼救，{'\n'}都有人回应。
        </Txt>
        <Txt style={{ color: '#A9BDB7', fontSize: 13, lineHeight: 21, marginTop: spacing.sm }}>
          一键呼救 · 500 米救护员响应 · 智能派车
        </Txt>

        <View style={{ marginTop: spacing.md, marginLeft: -4 }}>
          <Icon name="pulse" size={150} color="rgba(228,87,46,0.92)" strokeWidth={1.5} />
        </View>

        <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: spacing.lg }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#5BD6A8', marginRight: 6 }} />
            <Txt style={{ color: '#8FB0A7', fontSize: 11 }}>急救网络在线</Txt>
          </View>
          <Txt style={{ color: '#8FB0A7', fontSize: 11 }}>15s 无人响应自动扩大范围</Txt>
        </View>
      </View>

      <Card style={{ marginTop: spacing.lg, ...shadow.float }}>
        <Txt variant="h2">登录</Txt>
        <Txt variant="caption" style={{ marginBottom: spacing.lg, marginTop: 2 }}>使用手机号或邮箱进入你的急救网络</Txt>
        <Field label="账号" value={account} onChangeText={setAccount} placeholder="手机号 / 邮箱" autoCapitalize="none" keyboardType="default" />
        <Field label="密码" value={password} onChangeText={setPassword} placeholder="至少 8 位" secure />
        <Button title={loading ? '登录中…' : '登录'} onPress={submit} loading={loading} disabled={loading} style={{ marginTop: spacing.sm }} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: spacing.lg }}>
          <Txt variant="caption" style={{ color: palette.muted }}>还没有账号？</Txt>
          <Link href="/(auth)/register" asChild>
            <Pressable>
              <Txt variant="caption" style={{ color: palette.primary, fontWeight: '800' }}>立即注册</Txt>
            </Pressable>
          </Link>
        </View>
      </Card>

      <Txt variant="caption" style={{ textAlign: 'center', marginTop: spacing.md, color: palette.muted, lineHeight: 18 }}>
        紧急情况请同时拨打 120。{'\n'}本平台提供呼救与调度协助，不替代专业急救。
      </Txt>
    </Screen>
  );
}

const styles = {
  hero: {
    backgroundColor: palette.night,
    borderRadius: 30,
    padding: spacing.xl,
    overflow: 'hidden' as const,
    ...shadow.float
  }
};
