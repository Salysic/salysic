import React, { useState } from 'react';
import { View } from 'react-native';
import { Link, router } from 'expo-router';
import { useAuth } from '../../auth/AuthContext';
import { showApiError } from '../../api/client';
import { Screen, Card, Txt, Button, Field } from '../../components/UI';
import { palette, spacing } from '../../theme';

const PLACES = [
  { id: 'p-ty', name: '石家庄·塔元庄村' },
  { id: 'p-yg', name: '石家庄·阳光社区' },
  { id: 'p-jm', name: '石家庄·河北经贸大学' }
];

export default function Register() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [place, setPlace] = useState(PLACES[0].id);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!name || !password || (!phone && !email)) return;
    setLoading(true);
    try {
      await register({ phone: phone || undefined, email: email || undefined, password, name, place_id: place });
      router.replace('/legal');
    } catch (e) {
      showApiError(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Link href="/(auth)/login"><Txt style={{ color: palette.primary, marginBottom: spacing.lg }}>← 返回登录</Txt></Link>
      <Card>
        <Txt variant="h2">注册</Txt>
        <Txt variant="muted" style={{ marginTop: 2, marginBottom: spacing.md }}>注册即成为居民用户，可一键呼救。</Txt>
        <Field label="姓名" value={name} onChangeText={setName} placeholder="真实姓名" />
        <Field label="手机号" value={phone} onChangeText={setPhone} placeholder="选填" keyboardType="phone-pad" />
        <Field label="邮箱" value={email} onChangeText={setEmail} placeholder="选填" autoCapitalize="none" keyboardType="email-address" />
        <Field label="密码（至少 8 位）" value={password} onChangeText={setPassword} placeholder="至少 8 位" secure />
        <Txt variant="caption" style={{ marginBottom: spacing.xs, color: palette.muted }}>所属辖区</Txt>
        {PLACES.map((p) => (
          <Link key={p.id} href="#" onPress={() => setPlace(p.id)} asChild>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: palette.border }}>
              <Txt style={{ flex: 1 }}>{p.name}</Txt>
              <Txt style={{ color: place === p.id ? palette.primary : palette.muted }}>{place === p.id ? '✓ 已选' : '选择'}</Txt>
            </View>
          </Link>
        ))}
        <Button title={loading ? '注册中…' : '注册并登录'} onPress={submit} loading={loading} disabled={loading} style={{ marginTop: spacing.lg }} />
      </Card>
    </Screen>
  );
}
