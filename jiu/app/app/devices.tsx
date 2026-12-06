import React, { useCallback, useMemo, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Badge, Btn, Card, Confirm, Empty, Field, Loading, Screen, Segmented, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { dateTime, relTime } from '../lib/format';
import { colors } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Tab = 'mine' | 'shared';

type Linked = { kind?: string; name?: string; battery?: number | null };
type Device = {
  id: string;
  name: string;
  type?: string;
  typeLabel?: string;
  status?: string;
  statusLabel?: string;
  place?: string;
  battery?: number | null;
  lastSeenAt?: string | null;
  linked?: Linked | null;
};
type Telemetry = { hr?: number | null; spo2?: number | null; battery?: number | null };
type DeviceEvent = { id: string; createdAt?: string; message?: string; level?: string };
type DeviceDetail = { device?: Device; telemetry?: Telemetry[]; events?: DeviceEvent[] };

const errText = (err: unknown) => (err instanceof Error ? err.message : '');

const deviceIcon = (type?: string): IconName => (type === 'aed' ? 'medkit' : type === 'vehicle' ? 'car-sport' : 'watch');

export default function DevicesScreen() {
  const [tab, setTab] = useState<Tab>('mine');
  const [mine, setMine] = useState<Device[]>([]);
  const [shared, setShared] = useState<Device[]>([]);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [binding, setBinding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DeviceDetail | null>(null);
  const [busy, setBusy] = useState('');
  const [pending, setPending] = useState<Device | null>(null);
  const [unbinding, setUnbinding] = useState(false);

  const load = useCallback(async () => {
    const res = await api<{ mine: Device[]; shared: Device[] }>('/devices').catch(() => ({
      mine: [] as Device[],
      shared: [] as Device[],
    }));
    setMine(res.mine || []);
    setShared(res.shared || []);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const loadDetail = useCallback(async (id: string) => {
    try {
      setDetail(await api<DeviceDetail>(`/devices/${id}`));
    } catch {
      setDetail(null);
    }
  }, []);

  const toggle = async (device: Device) => {
    if (openId === device.id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(device.id);
    setDetail({ device });
    await loadDetail(device.id);
  };

  const bind = async () => {
    if (!code.trim()) return;
    setBinding(true);
    try {
      await api('/devices/bind', { method: 'POST', body: { code: code.trim() } });
      setCode('');
      await load();
      Alert.alert('绑定成功', '设备已绑定到当前账号。');
    } catch (err) {
      Alert.alert('绑定失败', errText(err));
    } finally {
      setBinding(false);
    }
  };

  const testAlert = async (device: Device) => {
    setBusy('test');
    try {
      await api(`/devices/${device.id}/test-alert`, { method: 'POST' });
      await loadDetail(device.id);
      Alert.alert('已触发测试告警', '平台已收到设备测试事件。');
    } catch (err) {
      Alert.alert('操作失败', errText(err));
    } finally {
      setBusy('');
    }
  };

  const unbind = async () => {
    if (!pending) return;
    setUnbinding(true);
    try {
      await api(`/devices/${pending.id}/unbind`, { method: 'POST' });
      setPending(null);
      setOpenId(null);
      setDetail(null);
      await load();
    } catch (err) {
      Alert.alert('解绑失败', errText(err));
    } finally {
      setUnbinding(false);
    }
  };

  const segItems = useMemo<{ label: string; value: Tab }[]>(
    () => [
      { label: `我的设备 ${mine.length}`, value: 'mine' },
      { label: `公共设备 ${shared.length}`, value: 'shared' },
    ],
    [mine.length, shared.length]
  );

  const list = tab === 'mine' ? mine : shared;

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
      }
    >
      <TopBar title="智能设备" subtitle="手环、AED 物联网与车载终端" />

      <Card style={{ marginBottom: 14 }}>
        <AppText style={s.cardTitle}>绑定新设备</AppText>
        <View style={s.bindRow}>
          <View style={{ flex: 1 }}>
            <Field
              placeholder="输入设备绑定码（6 位）"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              style={{ marginBottom: 0 }}
            />
          </View>
          <Btn label="绑定" onPress={bind} loading={binding} disabled={!code.trim()} style={{ width: 84 }} />
        </View>
        <AppText style={s.hint}>绑定码由设备管理员提供，可在设备背面或管理后台查看。</AppText>
      </Card>

      <View style={{ marginBottom: 13 }}>
        <Segmented<Tab> items={segItems} value={tab} onChange={setTab} />
      </View>

      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty
          icon="watch-outline"
          title={tab === 'mine' ? '还没有绑定设备' : '本辖区暂无公共设备'}
          desc={
            tab === 'mine'
              ? '绑定智能手环或 AED 监测设备，健康异常时可自动呼救'
              : '管理员接入设备后会显示在这里'
          }
        />
      ) : (
        list.map((device) => {
          const open = openId === device.id;
          const online = device.status === 'online';
          const latest = detail?.telemetry?.[0];
          const hr = latest?.hr;
          const spo2 = latest?.spo2;
          const battery = latest?.battery ?? device.battery;
          const linked = device.linked;
          const events = detail?.events || [];
          return (
            <Card key={device.id} onPress={() => toggle(device)} style={s.card}>
              <View style={s.head}>
                <View style={[s.icon, { backgroundColor: online ? colors.tealSoft : '#F3F4F6' }]}>
                  <Ionicons name={deviceIcon(device.type)} size={22} color={online ? colors.teal : colors.faint} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={s.titleRow}>
                    <AppText style={s.name} numberOfLines={1}>
                      {device.name}
                    </AppText>
                    <Badge
                      text={device.statusLabel || device.status || '未知'}
                      tone={online ? 'green' : device.status === 'alert' ? 'red' : 'gray'}
                    />
                  </View>
                  <AppText style={s.meta}>
                    {device.typeLabel || '设备'} · {device.place || '未分配'} · 电量 {device.battery ?? '—'}%
                  </AppText>
                  <AppText style={s.faint}>最近在线 {device.lastSeenAt ? relTime(device.lastSeenAt) : '—'}</AppText>
                </View>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={17} color={colors.faint} />
              </View>

              {open ? (
                <View style={s.detail}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Vital label="心率" value={hr != null ? `${hr}` : '—'} unit="bpm" />
                    <Vital label="血氧" value={spo2 != null ? `${spo2}` : '—'} unit="%" />
                    <Vital label="电量" value={battery != null ? `${battery}` : '—'} unit="%" />
                  </View>

                  {linked ? (
                    <View style={s.linked}>
                      <Ionicons name="link" size={14} color={colors.teal} />
                      <AppText style={s.linkedText}>
                        关联{linked.kind === 'aed' ? ' AED' : '车辆'}：{linked.name} · 电量 {linked.battery ?? '—'}%
                      </AppText>
                    </View>
                  ) : null}

                  {events.length > 0 ? (
                    <View style={{ marginTop: 10 }}>
                      <AppText style={s.subTitle}>设备事件</AppText>
                      {events.slice(0, 4).map((ev) => (
                        <AppText
                          key={ev.id}
                          style={[s.record, ev.level === 'critical' && { color: colors.primary }]}
                        >
                          · {dateTime(ev.createdAt)} {ev.message}
                        </AppText>
                      ))}
                    </View>
                  ) : null}

                  {tab === 'mine' ? (
                    <View style={s.actions}>
                      <Btn
                        small
                        label="测试告警"
                        variant="teal"
                        icon="notifications"
                        onPress={() => testAlert(device)}
                        loading={busy === 'test'}
                        style={{ flex: 1 }}
                      />
                      <Btn
                        small
                        label="解绑设备"
                        variant="ghost"
                        onPress={() => setPending(device)}
                        style={{ flex: 1 }}
                      />
                    </View>
                  ) : null}
                </View>
              ) : null}
            </Card>
          );
        })
      )}

      <Confirm
        visible={!!pending}
        title="解绑设备"
        message="解绑后设备将恢复为公共设备，确定继续？"
        confirmLabel="解绑"
        cancelLabel="取消"
        danger
        loading={unbinding}
        onConfirm={unbind}
        onCancel={() => setPending(null)}
      />
    </Screen>
  );
}

function Vital({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <View style={s.vital}>
      <AppText style={s.vitalValue}>
        {value}
        <AppText style={s.vitalUnit}> {unit}</AppText>
      </AppText>
      <AppText style={s.vitalLabel}>{label}</AppText>
    </View>
  );
}

const s = StyleSheet.create({
  cardTitle: { fontSize: 15.5, fontWeight: '800', marginBottom: 12 },
  bindRow: { flexDirection: 'row', gap: 9, alignItems: 'flex-end' },
  hint: { fontSize: 10, color: colors.faint, marginTop: 8 },
  card: { marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 14, fontWeight: '800', flex: 1 },
  meta: { fontSize: 10.5, color: colors.faint, marginTop: 4 },
  faint: { fontSize: 10, color: colors.faint, marginTop: 3 },
  detail: { marginTop: 13, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  vital: { flex: 1, backgroundColor: '#F8F9FA', borderRadius: 11, paddingVertical: 9, alignItems: 'center' },
  vitalValue: { fontSize: 18, fontWeight: '800', color: colors.ink },
  vitalUnit: { fontSize: 9, color: colors.faint },
  vitalLabel: { fontSize: 9.5, color: colors.faint, marginTop: 2 },
  linked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.tealSoft,
    borderRadius: 9,
    padding: 8,
    marginTop: 9,
  },
  linkedText: { fontSize: 11.5, color: colors.sub, flex: 1 },
  subTitle: { fontSize: 11, color: colors.faint, marginBottom: 4 },
  record: { fontSize: 10.5, color: colors.sub, marginBottom: 3 },
  actions: { flexDirection: 'row', gap: 9, marginTop: 12 },
});
