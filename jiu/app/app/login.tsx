import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Screen, AppText, Field, Btn } from '@/components/ui';
import { BrandMark } from '@/components/BrandLogo';
import { useAuth } from '@/lib/auth';
import { colors } from '@/theme';

export default function Login() {
  const router = useRouter();
  const { login } = useAuth();
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    if (!account.trim() || !password) { setErr('请输入账号和密码'); return; }
    setBusy(true); setErr('');
    try {
      await login(account.trim(), password);
      router.replace('/');
    } catch (e: any) {
      setErr(e?.message || '登录失败');
    } finally { setBusy(false); }
  };

  return (
    <Screen bg="#FFFFFF" edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.hero}>
          <View style={styles.halo} />
          <BrandMark size={104} />
          <AppText style={styles.name}>智护方舟</AppText>
          <AppText style={styles.slogan}>青心守护 · SMART RESCUE</AppText>
          <AppText style={styles.tagline}>让每一次呼救，都有人回应</AppText>
        </View>

        <View style={styles.card}>
          <Field label="手机号 / 邮箱" placeholder="请输入登录账号" autoCapitalize="none" keyboardType="default"
            value={account} onChangeText={setAccount} />
          <View style={{ marginBottom: 14 }}>
            <AppText style={{ fontSize: 12, color: colors.sub, fontWeight: '700', marginBottom: 7 }}>密码</AppText>
            <View style={styles.passWrap}>
              <Field placeholder="请输入密码" secureTextEntry={!show} value={password} onChangeText={setPassword}
                style={{ borderWidth: 0, backgroundColor: 'transparent', paddingRight: 40, marginBottom: 0 }} />
              <Pressable onPress={() => setShow(!show)} style={styles.eye} hitSlop={8}>
                <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={19} color={colors.faint} />
              </Pressable>
            </View>
          </View>
          {!!err && <Text style={{ color: colors.primary, fontSize: 12, marginBottom: 10 }}>{err}</Text>}
          <Btn label="登 录" onPress={submit} loading={busy} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 16, gap: 4 }}>
            <AppText style={{ color: colors.sub, fontSize: 12.5 }}>还没有账号？</AppText>
            <Text onPress={() => router.push('/register')} style={{ color: colors.primary, fontSize: 12.5, fontWeight: '800' }}>立即注册</Text>
          </View>
        </View>

        <Pressable onPress={() => Alert.alert('紧急呼叫', '是否拨打 120？', [
          { text: '取消' }, { text: '拨打 120', style: 'destructive', onPress: () => router.push('/sos') }
        ])} style={styles.emergency}>
          <LinearGradient colors={['#FCEBEE', '#FFF6F7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.emergencyInner}>
            <Ionicons name="shield-checkmark" size={19} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <AppText style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>紧急情况？直接呼救</AppText>
              <AppText style={{ color: '#B45C68', fontSize: 11, marginTop: 2 }}>平台将通知附近救护员并联动 120</AppText>
            </View>
            <Ionicons name="chevron-forward" size={17} color={colors.primary} />
          </LinearGradient>
        </Pressable>

        <AppText style={styles.legal}>登录即代表同意《用户协议》与《隐私政策》{'\n'}平台仅提供急救信息辅助，紧急情况请第一时间拨打 120</AppText>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 34, paddingBottom: 26 },
  halo: { position: 'absolute', top: 10, width: 184, height: 184, borderRadius: 92, backgroundColor: '#FFF1F3' },
  name: { fontSize: 30, fontWeight: '900', letterSpacing: 5, marginTop: 14, color: colors.ink },
  slogan: { fontSize: 10, letterSpacing: 2.6, color: colors.teal, fontWeight: '800', marginTop: 6 },
  tagline: { fontSize: 12, color: colors.faint, marginTop: 10, letterSpacing: 0.6 },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 18, borderWidth: 1, borderColor: colors.line, marginTop: 4 },
  passWrap: { position: 'relative', borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: '#FAFBFC' },
  eye: { position: 'absolute', right: 12, top: 14 },
  emergency: { marginTop: 18 },
  emergencyInner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderRadius: 16 },
  legal: { textAlign: 'center', color: colors.faint, fontSize: 10, lineHeight: 17, marginTop: 24 }
});
