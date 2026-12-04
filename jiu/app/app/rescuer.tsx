import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Screen, AppText, Badge, Btn, Card, Field, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { dateOnly } from '@/lib/format';
import { colors } from '@/theme';

const CERT_TYPES = ['红十字救护员证', 'AHA 急救证书', '医师执业证', '护士执业证'];

export default function Rescuer() {
  const [application, setApplication] = useState<any>(null);
  const [places, setPlaces] = useState<any[]>([]);
  const [form, setForm] = useState({ realName: '', phone: '', placeId: '', certType: CERT_TYPES[0], certNo: '', certIssuer: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [a, p] = await Promise.all([
      api<{ application: any }>('/rescuer/application').catch(() => ({ application: null })),
      api<{ items: any[] }>('/places').catch(() => ({ items: [] }))
    ]);
    setApplication(a.application || null);
    setPlaces(p.items || []);
    if (p.items?.length) setForm((f) => ({ ...f, placeId: f.placeId || p.items[0].id }));
    setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const submit = async () => {
    if (!form.realName || !form.phone || !form.certNo || !form.placeId) { Alert.alert('请填写完整', '姓名、电话、证书编号与辖区为必填项'); return; }
    setBusy(true);
    try {
      await api('/rescuer/application', { method: 'POST', body: form });
      Alert.alert('提交成功', '资质认证已提交，管理员审核后会通知您。');
      await load();
    } catch (e: any) { Alert.alert('提交失败', e?.message || ''); }
    finally { setBusy(false); }
  };

  if (loading) return <Screen><TopBar title="救护员认证" /><Loading /></Screen>;

  if (application) {
    const tone = application.status === 'approved' ? 'green' : application.status === 'rejected' ? 'red' : 'amber';
    return (
      <Screen>
        <TopBar title="救护员认证" subtitle="资质审核状态" />
        <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
          <View style={[styles.statusIcon, { backgroundColor: tone === 'green' ? colors.greenSoft : tone === 'red' ? colors.primarySoft : colors.amberSoft }]}>
            <Ionicons name={application.status === 'approved' ? 'shield-checkmark' : application.status === 'rejected' ? 'close-circle' : 'time'} size={36}
              color={tone === 'green' ? colors.green : tone === 'red' ? colors.primary : colors.amber} />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '900', marginTop: 12 }}>
            {application.status === 'approved' ? '认证已通过' : application.status === 'rejected' ? '认证未通过' : '审核中'}
          </Text>
          <Text style={{ fontSize: 11.5, color: colors.sub, marginTop: 6, textAlign: 'center', paddingHorizontal: 20 }}>
            {application.status === 'pending' ? '管理员正在核对您的资质材料，请耐心等待。' : (application.reviewNote || '如有疑问请联系辖区管理员。')}
          </Text>
        </Card>
        <Card style={{ marginTop: 12 }}>
          <Info label="真实姓名" value={application.realName} />
          <Info label="证书类型" value={application.certType || '—'} />
          <Info label="证书编号" value={application.certNo} />
          <Info label="发证机构" value={application.certIssuer || '—'} />
          <Info label="所属辖区" value={application.place || '—'} />
          <Info label="提交时间" value={dateOnly(application.createdAt)} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar title="救护员认证" subtitle="提交真实资质，获得救援派单资格" />
      <View style={styles.tip}>
        <Ionicons name="information-circle" size={16} color={colors.teal} />
        <Text style={{ flex: 1, fontSize: 11, color: colors.sub, lineHeight: 17 }}>平台会保护您的证件信息，仅用于资质审核与救援调度。</Text>
      </View>
      <Card>
        <Field label="真实姓名" placeholder="与证件一致" value={form.realName} onChangeText={(v) => setForm({ ...form, realName: v })} />
        <Field label="联系电话" placeholder="用于任务通知" keyboardType="phone-pad" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} />
        <Text style={{ fontSize: 12, color: colors.sub, fontWeight: '700', marginBottom: 7 }}>所属辖区</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {places.map((p) => (
            <Pressable key={p.id} onPress={() => setForm({ ...form, placeId: p.id })} style={[styles.chip, form.placeId === p.id && styles.chipOn]}>
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: form.placeId === p.id ? '#fff' : colors.ink }}>{p.name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ fontSize: 12, color: colors.sub, fontWeight: '700', marginBottom: 7 }}>证书类型</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {CERT_TYPES.map((t) => (
            <Pressable key={t} onPress={() => setForm({ ...form, certType: t })} style={[styles.chip, form.certType === t && styles.chipOn]}>
              <Text style={{ fontSize: 11.5, fontWeight: '700', color: form.certType === t ? '#fff' : colors.ink }}>{t}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="证书编号" placeholder="请输入证书编号" value={form.certNo} onChangeText={(v) => setForm({ ...form, certNo: v })} />
        <Field label="发证机构" placeholder="如：中国红十字会" value={form.certIssuer} onChangeText={(v) => setForm({ ...form, certIssuer: v })} />
        <Btn label={busy ? '提交中…' : '提交资质认证'} onPress={submit} loading={busy} />
      </Card>
    </Screen>
  );
}

function Info({ label, value }: any) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
      <Text style={{ fontSize: 12, color: colors.faint }}>{label}</Text>
      <Text style={{ fontSize: 12, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  statusIcon: { width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center' },
  tip: { flexDirection: 'row', gap: 7, backgroundColor: colors.tealSoft, borderRadius: 12, padding: 11, marginBottom: 14 },
  chip: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff' },
  chipOn: { backgroundColor: colors.teal, borderColor: colors.teal }
});
