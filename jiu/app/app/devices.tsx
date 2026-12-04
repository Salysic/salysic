import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Screen, AppText, Badge, Btn, Card, Empty, Field, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, relTime } from '@/lib/format';
import { colors, shadow } from '@/theme';

export default function Devices() {
  const [tab, setTab] = useState<'mine' | 'shared'>('mine');
  const [mine, setMine] = useState<any[]>([]);
  const [shared, setShared] = useState<any[]>([]);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [bindBusy, setBindBusy] = useState(false);
  const [detail, setDetail] = useState<any>(null);
  const [detailBusy, setDetailBusy] = useState('');

  const load = useCallback(async () => {
    const d = await api<{ mine: any[]; shared: any[] }>('/devices').catch(() => ({ mine: [], shared: [] }));
    setMine(d.mine || []); setShared(d.shared || []); setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const bind = async () => {
    if (!code.trim()) return;
    setBindBusy(true);
    try {
      await api('/devices/bind', { method: 'POST', body: { code: code.trim() } });
      setCode('');
      await load();
      Alert.alert('绑定成功', '设备已绑定到当前账号。');
    } catch (e: any) { Alert.alert('绑定失败', e?.message || ''); }
    finally { setBindBusy(false); }
  };

  const open = async (d: any) => {
    if (detail?.device?.id === d.id) { setDetail(null); return; }
    setDetail({ device: d });
    try { setDetail(await api(`/devices/${d.id}`)); } catch (e) { /* ignore */ }
  };

  const test = async (d: any) => {
    setDetailBusy('test');
    try {
      await api(`/devices/${d.id}/test-alert`, { method: 'POST' });
      await open(d);
      Alert.alert('已触发测试告警', '平台已收到设备测试事件。');
    } catch (e: any) { Alert.alert('操作失败', e?.message || ''); }
    finally { setDetailBusy(''); }
  };

  const unbind = (d: any) => {
    Alert.alert('解绑设备', '解绑后设备将恢复为公共设备，确定继续？', [
      { text: '取消', style: 'cancel' },
      { text: '解绑', style: 'destructive', onPress: async () => {
        try { await api(`/devices/${d.id}/unbind`, { method: 'POST' }); setDetail(null); await load(); }
        catch (e: any) { Alert.alert('解绑失败', e?.message || ''); }
      } }
    ]);
  };

  const list = tab === 'mine' ? mine : shared;

  return (
    <Screen>
      <TopBar title="智能设备" subtitle="手环、AED 物联网与车载终端" />
      <Card style={{ marginBottom: 14 }}>
        <Text style={{ fontSize: 13.5, fontWeight: '900', marginBottom: 10 }}>绑定新设备</Text>
        <View style={{ flexDirection: 'row', gap: 9, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Field placeholder="输入设备绑定码（6 位）" value={code} onChangeText={setCode} keyboardType="number-pad" style={{ marginBottom: 0 }} />
          </View>
          <Btn label="绑定" onPress={bind} loading={bindBusy} disabled={!code.trim()} style={{ width: 84 }} />
        </View>
        <AppText style={{ fontSize: 10, color: colors.faint, marginTop: 8 }}>绑定码由设备管理员提供，可在设备背面或管理后台查看。</AppText>
      </Card>

      <View style={styles.segment}>
        {([['mine', `我的设备 ${mine.length}`], ['shared', `公共设备 ${shared.length}`]] as const).map(([k, l]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[styles.segItem, tab === k && styles.segOn]}>
            <Text style={[styles.segText, tab === k && { color: colors.primary, fontWeight: '800' }]}>{l}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? <Loading /> : list.length === 0 ? (
        <Empty icon="watch-outline" title={tab === 'mine' ? '还没有绑定设备' : '本辖区暂无公共设备'}
          desc={tab === 'mine' ? '绑定智能手环或 AED 监测设备，健康异常时可自动呼救' : '管理员接入设备后会显示在这里'} />
      ) : list.map((d) => {
        const on = detail?.device?.id === d.id;
        const latest = detail?.telemetry?.[0];
        return (
          <Pressable key={d.id} onPress={() => open(d)} style={{ marginBottom: 9 }}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={[styles.icon, { backgroundColor: d.status === 'online' ? colors.tealSoft : '#F3F4F6' }]}>
                  <Ionicons name={d.type === 'aed' ? 'medkit' : d.type === 'vehicle' ? 'car-sport' : 'watch'} size={22} color={d.status === 'online' ? colors.teal : colors.faint} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <AppText style={{ fontSize: 14, fontWeight: '900', flex: 1 }}>{d.name}</AppText>
                    <Badge text={d.statusLabel || d.status} tone={d.status === 'online' ? 'green' : d.status === 'alert' ? 'red' : 'gray'} />
                  </View>
                  <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 4 }}>{d.typeLabel} · {d.place || '未分配'} · 电量 {d.battery ?? '—'}%</AppText>
                  <AppText style={{ fontSize: 10, color: colors.faint, marginTop: 3 }}>最近在线 {d.lastSeenAt ? relTime(d.lastSeenAt) : '—'}</AppText>
                </View>
                <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={17} color={colors.faint} />
              </View>

              {on && (
                <View style={{ marginTop: 13, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Vital label="心率" value={latest?.hr != null ? `${latest.hr}` : '—'} unit="bpm" />
                    <Vital label="血氧" value={latest?.spo2 != null ? `${latest.spo2}` : '—'} unit="%" />
                    <Vital label="电量" value={`${latest?.battery ?? d.battery ?? '—'}`} unit="%" />
                  </View>
                  {!!d.linked && (
                    <View style={styles.linked}>
                      <Ionicons name="link" size={14} color={colors.teal} />
                      <Text style={{ fontSize: 11.5, color: colors.sub }}>关联{d.linked.kind === 'aed' ? ' AED' : '车辆'}：{d.linked.name} · 电量 {d.linked.battery}%</Text>
                    </View>
                  )}
                  {!!detail?.events?.length && (
                    <View style={{ marginTop: 10 }}>
                      <Text style={{ fontSize: 11, color: colors.faint, marginBottom: 4 }}>设备事件</Text>
                      {detail.events.slice(0, 4).map((e: any) => (
                        <Text key={e.id} style={{ fontSize: 10.5, color: e.level === 'critical' ? colors.primary : colors.sub, marginBottom: 3 }}>
                          · {dateTime(e.createdAt)} {e.message}
                        </Text>
                      ))}
                    </View>
                  )}
                  {tab === 'mine' && (
                    <View style={{ flexDirection: 'row', gap: 9, marginTop: 12 }}>
                      <Btn small label="测试告警" variant="teal" icon="notifications" onPress={() => test(d)} loading={detailBusy === 'test'} style={{ flex: 1 }} />
                      <Btn small label="解绑设备" variant="ghost" onPress={() => unbind(d)} style={{ flex: 1 }} />
                    </View>
                  )}
                </View>
              )}
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}

function Vital({ label, value, unit }: any) {
  return (
    <View style={styles.vital}>
      <Text style={{ fontSize: 18, fontWeight: '900', color: colors.ink }}>{value}<Text style={{ fontSize: 9, color: colors.faint }}> {unit}</Text></Text>
      <Text style={{ fontSize: 9.5, color: colors.faint, marginTop: 2 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 13, padding: 4, marginBottom: 13 },
  segItem: { flex: 1, height: 35, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  segOn: { backgroundColor: colors.primarySoft },
  segText: { fontSize: 12, color: colors.sub, fontWeight: '700' },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  vital: { flex: 1, backgroundColor: '#F8F9FA', borderRadius: 11, paddingVertical: 9, alignItems: 'center' },
  linked: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.tealSoft, borderRadius: 9, padding: 8, marginTop: 9 }
});
