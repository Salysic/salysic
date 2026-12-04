import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, AppText, Field, Btn, TopBar } from '@/components/ui';
import { BrandMark } from '@/components/BrandLogo';
import { useAuth } from '@/lib/auth';
import { colors } from '@/theme';

export default function Register() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agree, setAgree] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    if (!name.trim()) return setErr('请填写姓名');
    if (!/^1\d{10}$/.test(phone.trim())) return setErr('请输入 11 位手机号');
    if (password.length < 6) return setErr('密码至少 6 位');
    if (password !== confirm) return setErr('两次输入的密码不一致');
    if (!agree) return setErr('请先阅读并同意用户协议');
    setBusy(true); setErr('');
    try {
      await register({ name: name.trim(), phone: phone.trim(), password });
      router.replace('/');
    } catch (e: any) {
      setErr(e?.message || '注册失败');
    } finally { setBusy(false); }
  };

  return (
    <Screen bg="#fff">
      <TopBar title="创建账号" subtitle="加入社区急救互助网络" />
      <View style={{ alignItems: 'center', marginTop: 6, marginBottom: 22 }}>
        <BrandMark size={72} />
        <AppText style={{ fontSize: 19, fontWeight: '900', marginTop: 12, letterSpacing: 2 }}>智护方舟</AppText>
        <AppText style={{ fontSize: 10.5, color: colors.teal, letterSpacing: 2, fontWeight: '700', marginTop: 5 }}>青心守护 · SMART RESCUE</AppText>
      </View>
      <Field label="姓名" placeholder="用于呼救与救援对接" value={name} onChangeText={setName} />
      <Field label="手机号" placeholder="11 位手机号" keyboardType="phone-pad" maxLength={11} value={phone} onChangeText={setPhone} />
      <Field label="设置密码" placeholder="至少 6 位" secureTextEntry value={password} onChangeText={setPassword} />
      <Field label="确认密码" placeholder="再次输入密码" secureTextEntry value={confirm} onChangeText={setConfirm} />
      <Pressable onPress={() => setAgree(!agree)} style={styles.agree}>
        <View style={[styles.check, agree && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
          {agree && <Ionicons name="checkmark" size={12} color="#fff" />}
        </View>
        <AppText style={{ flex: 1, fontSize: 11.5, color: colors.sub, lineHeight: 18 }}>
          我已阅读并同意《用户协议》与《隐私政策》，授权平台在紧急情况下使用我的位置与健康信息进行救援调度。
        </AppText>
      </Pressable>
      {!!err && <Text style={{ color: colors.primary, fontSize: 12, marginBottom: 10 }}>{err}</Text>}
      <Btn label="注册并登录" onPress={submit} loading={busy} style={{ marginTop: 4 }} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 16, gap: 4 }}>
        <AppText style={{ color: colors.sub, fontSize: 12.5 }}>已有账号？</AppText>
        <Text onPress={() => router.back()} style={{ color: colors.primary, fontSize: 12.5, fontWeight: '800' }}>返回登录</Text>
      </View>
      <AppText style={{ fontSize: 10.5, color: colors.faint, textAlign: 'center', marginTop: 24, lineHeight: 17 }}>
        注册后可在「我的」中完善健康档案与紧急联系人{'\n'}紧急情况请第一时间拨打 120
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  agree: { flexDirection: 'row', gap: 9, alignItems: 'flex-start', marginBottom: 16, paddingRight: 6 },
  check: { width: 19, height: 19, borderRadius: 6, borderWidth: 1.5, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center', marginTop: 1 }
});
