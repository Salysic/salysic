import React, { useEffect, useState } from 'react';
import { Alert, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, AppText, Btn, Card, Field, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { dateOnly } from '@/lib/format';
import { colors } from '@/theme';

export default function Health() {
  const [form, setForm] = useState({ name: '', age: '', blood: '', allergy: '', history: '', meds: '' });
  const [meta, setMeta] = useState<{ version: number; updatedAt: string | null }>({ version: 0, updatedAt: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<any>('/health').then((d) => {
      setForm({ name: d.name || '', age: d.age || '', blood: d.blood || '', allergy: d.allergy || '', history: d.history || '', meds: d.meds || '' });
      setMeta({ version: d.version || 0, updatedAt: d.updatedAt });
    }).finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const d = await api<any>('/health', { method: 'PUT', body: form });
      setMeta({ version: d.version || meta.version + 1, updatedAt: new Date().toISOString() });
      Alert.alert('已保存', '健康档案已更新，紧急情况下可授权救援人员查看。');
    } catch (e: any) { Alert.alert('保存失败', e?.message || ''); }
    finally { setSaving(false); }
  };

  if (loading) return <Screen><TopBar title="健康档案" /><Loading /></Screen>;

  return (
    <Screen>
      <TopBar title="健康档案" subtitle="紧急情况下可授权救援人员查看" />
      <View style={{ flexDirection: 'row', gap: 8, backgroundColor: colors.primarySoft, borderRadius: 12, padding: 11, marginBottom: 14 }}>
        <Ionicons name="lock-closed" size={15} color={colors.primary} />
        <Text style={{ flex: 1, fontSize: 11, color: '#9B3546', lineHeight: 17 }}>健康信息仅用于急救调度，默认不公开；呼救时可授权现场救援人员查看。</Text>
      </View>
      <Card>
        <Field label="姓名" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="真实姓名" />
        <Field label="年龄" value={form.age} onChangeText={(v) => setForm({ ...form, age: v })} placeholder="如 32" keyboardType="number-pad" />
        <Field label="血型" value={form.blood} onChangeText={(v) => setForm({ ...form, blood: v })} placeholder="如 A 型 / Rh 阴性" />
        <Field label="过敏史" value={form.allergy} onChangeText={(v) => setForm({ ...form, allergy: v })} placeholder="药物、食物等过敏原" multiline />
        <Field label="既往病史" value={form.history} onChangeText={(v) => setForm({ ...form, history: v })} placeholder="如高血压、糖尿病、心脏病" multiline />
        <Field label="长期用药" value={form.meds} onChangeText={(v) => setForm({ ...form, meds: v })} placeholder="药物名称与剂量" multiline />
        <Btn label={saving ? '保存中…' : '保存健康档案'} onPress={save} loading={saving} />
        <AppText style={{ textAlign: 'center', fontSize: 10, color: colors.faint, marginTop: 10 }}>
          版本 {meta.version} · 更新于 {meta.updatedAt ? dateOnly(meta.updatedAt) : '尚未填写'}
        </AppText>
      </Card>
    </Screen>
  );
}
