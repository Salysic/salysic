import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppText, Btn, Confirm, Field, Screen } from '../components/ui';
import { BrandMark } from '../components/BrandLogo';
import { useAuth } from '../lib/auth';
import { brand, colors, radius, shadow } from '../theme';

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [emergency, setEmergency] = useState(false);

  const submit = async () => {
    if (!account.trim() || !password) {
      setError('请输入账号和密码');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await login(account.trim(), password);
      router.replace('/');
    } catch (err: any) {
      setError(err?.message || '登录失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen bg="#FFFFFF" edges={['top']}>
      <View style={s.hero}>
        <View style={s.halo} />
        <BrandMark size={104} />
        <AppText style={s.name}>{brand.name}</AppText>
        <AppText style={s.slogan}>{brand.slogan}</AppText>
        <AppText style={s.tagline}>让每一次呼救，都有人回应</AppText>
      </View>

      <View style={s.card}>
        <Field
          label="手机号 / 邮箱"
          placeholder="请输入登录账号"
          autoCapitalize="none"
          value={account}
          onChangeText={setAccount}
        />
        <View style={{ marginBottom: 14 }}>
          <AppText style={s.label}>密码</AppText>
          <View style={s.passWrap}>
            <Field
              placeholder="请输入密码"
              secureTextEntry={!show}
              value={password}
              onChangeText={setPassword}
              style={s.passInput}
            />
            <Pressable onPress={() => setShow(!show)} style={s.eye} hitSlop={8}>
              <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={19} color={colors.faint} />
            </Pressable>
          </View>
        </View>
        {!!error && <Text style={s.error}>{error}</Text>}
        <Btn label="登 录" onPress={submit} loading={loading} />
        <View style={s.linkRow}>
          <AppText style={{ color: colors.sub, fontSize: 12.5 }}>还没有账号？</AppText>
          <Text onPress={() => router.push('/register')} style={s.link}>
            立即注册
          </Text>
        </View>
      </View>

      <Pressable onPress={() => setEmergency(true)} style={s.emergency}>
        <LinearGradient colors={['#FDECEF', '#FFF6F7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.emergencyInner}>
          <Ionicons name="shield-checkmark" size={19} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <AppText style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>紧急情况？直接呼救</AppText>
            <AppText style={{ color: '#B45C68', fontSize: 11, marginTop: 2 }}>
              平台将通知附近救护员并联动 120
            </AppText>
          </View>
          <Ionicons name="chevron-forward" size={17} color={colors.primary} />
        </LinearGradient>
      </Pressable>

      <Confirm
        visible={emergency}
        title="紧急呼叫"
        message="拨打 120 可直接接入急救中心。如需平台调度附近志愿者与 AED，请登录后长按首页急救按钮。"
        confirmLabel="拨打 120"
        cancelLabel="取消"
        onConfirm={() => {
          setEmergency(false);
          Linking.openURL('tel:120').catch(() => {});
        }}
        onCancel={() => setEmergency(false)}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 34, paddingBottom: 26 },
  halo: {
    position: 'absolute',
    top: 10,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: colors.primarySoft,
    opacity: 0.55,
  },
  name: { fontSize: 23, fontWeight: '900', marginTop: 16, letterSpacing: 3 },
  slogan: { fontSize: 10.5, color: colors.teal, letterSpacing: 2, fontWeight: '700', marginTop: 6 },
  tagline: { fontSize: 12.5, color: colors.sub, marginTop: 10 },
  card: {
    backgroundColor: '#fff',
    borderRadius: radius.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.line,
    ...shadow.soft,
  },
  label: { fontSize: 12, color: colors.sub, fontWeight: '700', marginBottom: 7 },
  passWrap: { position: 'relative', justifyContent: 'center' },
  passInput: { borderWidth: 0, backgroundColor: 'transparent', paddingRight: 40, marginBottom: 0 },
  eye: { position: 'absolute', right: 12, height: 48, justifyContent: 'center' },
  error: { color: colors.primary, fontSize: 12, marginBottom: 10 },
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 16, gap: 4 },
  link: { color: colors.primary, fontSize: 12.5, fontWeight: '800' },
  emergency: { marginTop: 18, borderRadius: radius.lg, overflow: 'hidden' },
  emergencyInner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
});
