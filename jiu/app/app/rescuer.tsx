import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { AppText, Btn, Card, Field, Loading, Screen, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { dateOnly } from '../lib/format';
import { colors, radius } from '../theme';

const CERT_TYPES = ['红十字救护员证', 'AHA 急救证书', '医师执业证', '护士执业证'];

type Place = { id: string; name: string };

type Application = {
  status?: string;
  realName?: string;
  certType?: string;
  certNo?: string;
  certIssuer?: string;
  place?: string;
  createdAt?: string;
  reviewNote?: string;
};

type Form = {
  realName: string;
  phone: string;
  placeId: string;
  certType: string;
  certNo: string;
  certIssuer: string;
};

function errMsg(e: unknown) {
  return e instanceof Error && e.message ? e.message : '提交失败，请稍后重试';
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.infoRow}>
      <AppText style={s.infoLabel}>{label}</AppText>
      <AppText style={s.infoValue}>{value}</AppText>
    </View>
  );
}

export default function RescuerScreen() {
  const [application, setApplication] = useState<Application | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [form, setForm] = useState<Form>({
    realName: '',
    phone: '',
    placeId: '',
    certType: CERT_TYPES[0],
    certNo: '',
    certIssuer: '',
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const [app, placeList] = await Promise.all([
      api<{ application?: Application | null }>('/rescuer/application').catch((): { application: null } => ({ application: null })),
      api<{ items?: Place[] }>('/places').catch((): { items: Place[] } => ({ items: [] })),
    ]);
    setApplication(app.application || null);
    setPlaces(placeList.items || []);
    setForm((prev) => ({ ...prev, placeId: prev.placeId || placeList.items?.[0]?.id || '' }));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const submit = async () => {
    if (!form.realName || !form.phone || !form.certNo || !form.placeId) {
      Alert.alert('请填写完整', '姓名、电话、证书编号与辖区为必填项');
      return;
    }
    setSubmitting(true);
    try {
      await api<unknown>('/rescuer/application', { method: 'POST', body: form });
      Alert.alert('提交成功', '资质认证已提交，管理员审核后会通知您。');
      await load();
    } catch (e) {
      Alert.alert('提交失败', errMsg(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <TopBar title="救护员认证" />
        <Loading />
      </Screen>
    );
  }

  if (application) {
    const approved = application.status === 'approved';
    const rejected = application.status === 'rejected';
    const iconBg = approved ? colors.greenSoft : rejected ? colors.primarySoft : colors.amberSoft;
    const iconColor = approved ? colors.green : rejected ? colors.primary : colors.amber;
    return (
      <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
        <TopBar title="救护员认证" subtitle="资质审核状态" />
        <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
          <View style={[s.statusIcon, { backgroundColor: iconBg }]}>
            <Ionicons
              name={approved ? 'shield-checkmark' : rejected ? 'close-circle' : 'time'}
              size={36}
              color={iconColor}
            />
          </View>
          <AppText style={s.statusTitle}>{approved ? '认证已通过' : rejected ? '认证未通过' : '审核中'}</AppText>
          <AppText style={s.statusDesc}>
            {application.status === 'pending'
              ? '管理员正在核对您的资质材料，请耐心等待。'
              : application.reviewNote || '如有疑问请联系辖区管理员。'}
          </AppText>
        </Card>

        <Card style={{ marginTop: 12 }}>
          <InfoRow label="真实姓名" value={application.realName || '—'} />
          <InfoRow label="证书类型" value={application.certType || '—'} />
          <InfoRow label="证书编号" value={application.certNo || '—'} />
          <InfoRow label="发证机构" value={application.certIssuer || '—'} />
          <InfoRow label="所属辖区" value={application.place || '—'} />
          <InfoRow label="提交时间" value={dateOnly(application.createdAt)} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar title="救护员认证" subtitle="提交真实资质，获得救援派单资格" />

      <View style={s.tip}>
        <Ionicons name="information-circle" size={16} color={colors.teal} />
        <AppText style={s.tipText}>平台会保护您的证件信息，仅用于资质审核与救援调度。</AppText>
      </View>

      <Card>
        <Field
          label="真实姓名"
          placeholder="与证件一致"
          value={form.realName}
          onChangeText={(v) => setForm((prev) => ({ ...prev, realName: v }))}
        />
        <Field
          label="联系电话"
          placeholder="用于任务通知"
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={(v) => setForm((prev) => ({ ...prev, phone: v }))}
        />

        <AppText style={s.groupLabel}>所属辖区</AppText>
        {places.length === 0 ? (
          <AppText style={s.emptyPlaces}>暂无可选辖区，请稍后重试</AppText>
        ) : (
          <View style={s.chipRow}>
            {places.map((place) => (
              <Pressable
                key={place.id}
                onPress={() => setForm((prev) => ({ ...prev, placeId: place.id }))}
                style={[s.chip, form.placeId === place.id && s.chipOn]}
              >
                <AppText style={[s.chipText, form.placeId === place.id && { color: '#fff' }]}>{place.name}</AppText>
              </Pressable>
            ))}
          </View>
        )}

        <AppText style={s.groupLabel}>证书类型</AppText>
        <View style={s.chipRow}>
          {CERT_TYPES.map((cert) => (
            <Pressable
              key={cert}
              onPress={() => setForm((prev) => ({ ...prev, certType: cert }))}
              style={[s.chip, form.certType === cert && s.chipOn]}
            >
              <AppText style={[s.chipText, form.certType === cert && { color: '#fff' }]}>{cert}</AppText>
            </Pressable>
          ))}
        </View>

        <Field
          label="证书编号"
          placeholder="请输入证书编号"
          value={form.certNo}
          onChangeText={(v) => setForm((prev) => ({ ...prev, certNo: v }))}
        />
        <Field
          label="发证机构"
          placeholder="如：中国红十字会"
          value={form.certIssuer}
          onChangeText={(v) => setForm((prev) => ({ ...prev, certIssuer: v }))}
        />

        <Btn label={submitting ? '提交中…' : '提交资质认证'} icon="shield-checkmark" loading={submitting} onPress={submit} />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  statusIcon: { width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center' },
  statusTitle: { fontSize: 18, fontWeight: '900', marginTop: 12 },
  statusDesc: { fontSize: 11.5, color: colors.sub, marginTop: 6, textAlign: 'center', paddingHorizontal: 20, lineHeight: 18 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7 },
  infoLabel: { fontSize: 12, color: colors.faint },
  infoValue: { fontSize: 12, fontWeight: '600' },
  tip: {
    flexDirection: 'row',
    gap: 7,
    backgroundColor: colors.tealSoft,
    borderRadius: radius.md,
    padding: 11,
    marginBottom: 14,
  },
  tipText: { flex: 1, fontSize: 11, color: colors.sub, lineHeight: 17 },
  groupLabel: { fontSize: 12, color: colors.sub, fontWeight: '700', marginBottom: 7 },
  emptyPlaces: { fontSize: 12, color: colors.faint, marginBottom: 14 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: colors.teal, borderColor: colors.teal },
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.ink },
});
