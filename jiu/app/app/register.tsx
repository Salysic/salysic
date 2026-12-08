import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Btn, Field, Screen, TopBar } from '../components/ui';
import { BrandMark } from '../components/BrandLogo';
import { useAuth } from '../lib/auth';
import { brand, colors } from '../theme';

export default function Register() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!name.trim()) return setError('请填写姓名');
    if (!/^1\d{10}$/.test(phone.trim())) return setError('请输入 11 位手机号');
    if (password.length < 6) return setError('密码至少 6 位');
    if (password !== confirm) return setError('两次输入的密码不一致');
    if (!agreed) return setError('请先阅读并同意用户协议');
    setLoading(true);
    setError('');
    try {
      await register({ name: name.trim(), phone: phone.trim(), password });
      router.replace('/');
    } catch (err: any) {
      setError(err?.message || '注册失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen bg="#FFFFFF" edges={['top']}>
      <TopBar title="创建账号" subtitle="加入社区急救互助网络" />
      <View style={s.brand}>
        <BrandMark size={72} />
        <AppText style={s.name}>{brand.name}</AppText>
        <AppText style={s.slogan}>{brand.slogan}</AppText>
      </View>

      <Field label="姓名" placeholder="用于呼救与救援对接" value={name} onChangeText={setName} />
      <Field
        label="手机号"
        placeholder="11 位手机号"
        keyboardType="phone-pad"
        maxLength={11}
        value={phone}
        onChangeText={setPhone}
      />
      <Field label="设置密码" placeholder="至少 6 位" secureTextEntry value={password} onChangeText={setPassword} />
      <Field label="确认密码" placeholder="再次输入密码" secureTextEntry value={confirm} onChangeText={setConfirm} />

      <Pressable onPress={() => setAgreed(!agreed)} style={s.agree}>
        <View style={[s.check, agreed && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
          {agreed && <Ionicons name="checkmark" size={12} color="#fff" />}
        </View>
        <AppText style={s.agreeText}>
          我已阅读并同意
          <Text onPress={() => router.push('/legal')} style={s.agreeLink}>
            《用户协议》
          </Text>
          与《隐私政策》，授权平台在紧急情况下使用我的位置与健康信息进行救援调度。
        </AppText>
      </Pressable>

      {!!error && <Text style={s.error}>{error}</Text>}
      <Btn label="注册并登录" onPress={submit} loading={loading} style={{ marginTop: 4 }} />

      <View style={s.linkRow}>
        <AppText style={{ color: colors.sub, fontSize: 12.5 }}>已有账号？</AppText>
        <Text onPress={() => router.replace('/login')} style={s.link}>
          去登录
        </Text>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  brand: { alignItems: 'center', marginTop: 6, marginBottom: 22 },
  name: { fontSize: 19, fontWeight: '900', marginTop: 12, letterSpacing: 2 },
  slogan: { fontSize: 10.5, color: colors.teal, letterSpacing: 2, fontWeight: '700', marginTop: 5 },
  agree: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginBottom: 14 },
  check: {
    width: 18,
    height: 18,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  agreeText: { flex: 1, fontSize: 11.5, color: colors.sub, lineHeight: 18 },
  agreeLink: { color: colors.primary, fontWeight: '700' },
  error: { color: colors.primary, fontSize: 12, marginBottom: 10 },
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 16, gap: 4 },
  link: { color: colors.primary, fontSize: 12.5, fontWeight: '800' },
});
