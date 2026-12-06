import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Btn, Card, Field, Loading, Screen, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { dateOnly } from '../lib/format';
import { colors, radius } from '../theme';

type HealthForm = { name: string; age: string; blood: string; allergy: string; history: string; meds: string };
type HealthMeta = { version: number; updatedAt: string | null };

const EMPTY: HealthForm = { name: '', age: '', blood: '', allergy: '', history: '', meds: '' };

const errText = (err: unknown) => (err instanceof Error ? err.message : '');

export default function HealthScreen() {
  const [form, setForm] = useState<HealthForm>(EMPTY);
  const [meta, setMeta] = useState<HealthMeta>({ version: 0, updatedAt: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<Partial<HealthForm> & { version?: number; updatedAt?: string | null }>('/health');
      setForm({
        name: data.name || '',
        age: data.age || '',
        blood: data.blood || '',
        allergy: data.allergy || '',
        history: data.history || '',
        meds: data.meds || '',
      });
      setMeta({ version: data.version || 0, updatedAt: data.updatedAt || null });
    } catch {
      setForm(EMPTY);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await api<{ version?: number }>('/health', { method: 'PUT', body: form });
      setMeta({ version: res.version || meta.version + 1, updatedAt: new Date().toISOString() });
      Alert.alert('已保存', '健康档案已更新，紧急情况下可授权救援人员查看。');
    } catch (err) {
      Alert.alert('保存失败', errText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <TopBar title="健康档案" subtitle={loading ? undefined : '紧急情况下可授权救援人员查看'} />
      {loading ? (
        <Loading />
      ) : (
        <>
          <View style={s.tip}>
            <Ionicons name="lock-closed" size={15} color={colors.primary} />
            <AppText style={s.tipText}>
              健康信息仅用于急救调度，默认不公开；呼救时可授权现场救援人员查看。
            </AppText>
          </View>

          <Card>
            <AppText style={s.cardTitle}>基本信息</AppText>
            <Field
              label="姓名"
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
              placeholder="真实姓名"
            />
            <Field
              label="年龄"
              value={form.age}
              onChangeText={(v) => setForm({ ...form, age: v })}
              placeholder="如 32"
              keyboardType="number-pad"
            />
            <Field
              label="血型"
              value={form.blood}
              onChangeText={(v) => setForm({ ...form, blood: v })}
              placeholder="如 A 型 / Rh 阴性"
            />
            <Field
              label="过敏史"
              value={form.allergy}
              onChangeText={(v) => setForm({ ...form, allergy: v })}
              placeholder="药物、食物等过敏原"
              multiline
            />
            <Field
              label="既往病史"
              value={form.history}
              onChangeText={(v) => setForm({ ...form, history: v })}
              placeholder="如高血压、糖尿病、心脏病"
              multiline
            />
            <Field
              label="长期用药"
              value={form.meds}
              onChangeText={(v) => setForm({ ...form, meds: v })}
              placeholder="药物名称与剂量"
              multiline
            />
            <Btn label={saving ? '保存中…' : '保存健康档案'} onPress={save} loading={saving} />
            <AppText style={s.version}>
              版本 {meta.version} · 更新于 {meta.updatedAt ? dateOnly(meta.updatedAt) : '尚未填写'}
            </AppText>
          </Card>
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  tip: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: 11,
    marginBottom: 14,
  },
  tipText: { flex: 1, fontSize: 11, color: '#9B3546', lineHeight: 17 },
  cardTitle: { fontSize: 15.5, fontWeight: '800', marginBottom: 12 },
  version: { textAlign: 'center', fontSize: 10, color: colors.faint, marginTop: 10 },
});
