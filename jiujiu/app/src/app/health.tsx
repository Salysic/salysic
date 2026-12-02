import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import { ApiError, api, errorMessage, type HealthProfile } from '../api/client';
import {
  Button,
  Card,
  Empty,
  Field,
  Loading,
  Note,
  Screen,
} from '../components/UI';
import { colors, fontSize, spacing } from '../theme';

type HealthForm = Pick<
  HealthProfile,
  'name' | 'age' | 'blood' | 'allergy' | 'history' | 'meds'
>;

const EMPTY_FORM: HealthForm = {
  name: '',
  age: '',
  blood: '',
  allergy: '',
  history: '',
  meds: '',
};

export default function HealthScreen() {
  const [profile, setProfile] = useState<HealthProfile | null>(null);
  const [form, setForm] = useState<HealthForm>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.health();
      setProfile(data);
      setForm({
        name: data.name ?? '',
        age: data.age ?? '',
        blood: data.blood ?? '',
        allergy: data.allergy ?? '',
        history: data.history ?? '',
        meds: data.meds ?? '',
      });
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const update = (key: keyof HealthForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const save = async () => {
    if (!profile) return;
    setSaving(true);
    try {
      const result = await api.updateHealth(form, profile.version);
      setProfile({ ...profile, ...form, version: result.version });
      Alert.alert('已保存', '健康档案已更新。');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONFLICT_VERSION') {
        await load();
        Alert.alert(
          '版本冲突',
          '健康档案已在其他设备更新，已为你加载最新内容，请重新编辑后保存。',
        );
      } else {
        Alert.alert('保存失败', errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在加载健康档案" />
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen>
        <Empty title="无法加载健康档案" hint={error ?? '请稍后重试'} />
        <Button title="重新加载" variant="secondary" onPress={() => void load()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Note>健康档案仅在呼救时供急救人员查看，请填写真实信息。</Note>

      <Card style={styles.card}>
        <Field label="姓名" value={form.name} onChangeText={(value) => update('name', value)} />
        <Field label="年龄" value={form.age} onChangeText={(value) => update('age', value)} />
        <Field
          label="血型"
          value={form.blood}
          onChangeText={(value) => update('blood', value)}
          placeholder="例如 O 型 Rh 阳性"
        />
        <Field
          label="过敏史"
          value={form.allergy}
          onChangeText={(value) => update('allergy', value)}
          placeholder="药物或食物过敏"
        />
        <Field
          label="既往病史"
          value={form.history}
          onChangeText={(value) => update('history', value)}
          placeholder="高血压、糖尿病、心脏病等"
        />
        <Field
          label="长期用药"
          value={form.meds}
          onChangeText={(value) => update('meds', value)}
          placeholder="药品名称与剂量"
          multiline
        />
        <Text style={styles.version}>当前版本 v{profile.version}</Text>
      </Card>

      <Button title="保存档案" onPress={() => void save()} loading={saving} disabled={saving} />
      <Text style={styles.hint}>保存时会校验版本，避免覆盖其他设备上的更新。</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  version: { color: colors.faint, fontSize: fontSize.tiny },
  hint: { color: colors.faint, fontSize: fontSize.tiny, textAlign: 'center' },
});
