import React, { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { api, showApiError, ApiError, HealthProfile } from '../api/client';
import { Screen, Card, Txt, Button, Field, Spinner } from '../components/UI';
import { palette, spacing } from '../theme';
import { formatDateTime } from '../format';

const BLOOD_TYPES = ['A', 'B', 'AB', 'O', '不详'];

export default function Health() {
  const { care } = useAuth();
  const [orig, setOrig] = useState<HealthProfile | null>(null);
  const [form, setForm] = useState<HealthProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.healthGet();
      setOrig(d);
      setForm(d);
    } catch (e) {
      showApiError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k: keyof HealthProfile, v: string) => {
    setForm((f) => (f ? { ...f, [k]: v } : f));
  };

  const save = async () => {
    if (!form || !orig) return;
    setSaving(true);
    try {
      const r = await api.healthPut(
        { name: form.name, age: form.age, blood: form.blood, allergy: form.allergy, history: form.history, meds: form.meds },
        orig.version
      );
      setOrig({ ...form, version: r.version, updatedAt: new Date().toISOString() });
      Alert.alert('已保存', '健康档案已更新（版本 ' + r.version + '）');
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CONFLICT_VERSION') {
        Alert.alert('冲突', '档案已在其他设备更新，正在刷新，请重新编辑。');
        await load();
      } else {
        showApiError(e);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading || !form) {
    return (
      <Screen care={care}>
        <Spinner label="加载健康档案…" />
      </Screen>
    );
  }

  return (
    <Screen care={care}>
      <Card>
        <Txt variant="h2">健康档案</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          紧急情况下将展示给救援人员 · 当前版本 {orig?.version}
          {orig?.updatedAt ? ` · 更新于 ${formatDateTime(orig.updatedAt)}` : ''}
        </Txt>
      </Card>

      <Card>
        <Field label="姓名" value={form.name} onChangeText={(v) => set('name', v)} placeholder="真实姓名" />
        <Field label="年龄" value={form.age} onChangeText={(v) => set('age', v)} placeholder="年龄" keyboardType="number-pad" />
        <Txt variant="caption" style={{ color: palette.muted, marginBottom: spacing.xs }}>
          血型
        </Txt>
        <Field label="血型" value={form.blood} onChangeText={(v) => set('blood', v)} placeholder="A / B / AB / O / 不详" />
        <Field label="过敏史" value={form.allergy} onChangeText={(v) => set('allergy', v)} placeholder="如：青霉素、花生" multiline />
        <Field label="既往病史" value={form.history} onChangeText={(v) => set('history', v)} placeholder="如：高血压、糖尿病" multiline />
        <Field label="长期用药" value={form.meds} onChangeText={(v) => set('meds', v)} placeholder="如：阿司匹林 100mg/日" multiline />
        <Button title={saving ? '保存中…' : '保存档案'} onPress={save} loading={saving} style={{ marginTop: spacing.md }} />
      </Card>

      <Txt variant="caption" style={{ textAlign: 'center', marginTop: spacing.md, color: palette.muted }}>
        采用乐观锁（版本号），多端同时编辑会提示刷新。
      </Txt>
    </Screen>
  );
}
