import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, AppText, Badge, Btn, Card, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime, statusTone } from '@/lib/format';
import { colors, shadow } from '@/theme';

type Detail = {
  id: string; publicNo: string; status: string; statusLabel: string; place: string;
  contact: { name: string; phone: string }; createdAt: string; dispatchedAt?: string; arrivedAt?: string; closedAt?: string;
  dispatch?: { status: string; etaMinutes?: number; vehicle?: { name: string; battery: number; supplies?: any }; volunteer?: { name: string; level: string } } | null;
  timeline: { seq: number; type: string; at: string; payload: any }[];
  responses: { name: string; kind: string; at: string }[];
  durationMinutes: number;
};

const EVENT_LABEL: Record<string, [string, string]> = {
  created: ['呼救已发出', 'call'],
  alerted: ['已通知附近救护员', 'people'],
  escalated: ['扩大通知范围至 500 米', 'radio'],
  dispatched: ['急救力量已派出', 'car'],
  accepted: ['救护员已接单', 'checkmark-circle'],
  arrived: ['救援人员已到达', 'location'],
  call: ['发起语音通话', 'call'],
  closed: ['事件已完成', 'flag'],
  cancelled: ['呼救已取消', 'close-circle']
};

const STAGES = [
  { key: 'created', label: '呼救' },
  { key: 'dispatched', label: '响应' },
  { key: 'arrived', label: '到达' },
  { key: 'closed', label: '完成' }
];

function stageIndex(status: string) {
  if (status === 'closed') return 3;
  if (status === 'arrived') return 2;
  if (['dispatched', 'enroute', 'accepted', 'alerting', 'alerted'].includes(status)) return 1;
  return 0;
}

export default function IncidentDetail() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const router = useRouter();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [targets, setTargets] = useState<any[] | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<Detail>(`/incidents/${id}`);
      setDetail(d);
      setError('');
    } catch (e: any) {
      setError(e?.message || '事件加载失败');
    }
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      setDetail((cur) => {
        if (cur && ['closed', 'cancelled'].includes(cur.status)) return cur;
        load();
        return cur;
      });
    }, 4000);
    return () => clearInterval(t);
  }, [load]);

  const cancel = () => {
    Alert.alert('取消呼救', '确定取消本次呼救？如情况紧急请直接拨打 120。', [
      { text: '不取消', style: 'cancel' },
      {
        text: '确认取消', style: 'destructive', onPress: async () => {
          setBusy(true);
          try { await api(`/incidents/${id}/cancel`, { method: 'POST' }); await load(); }
          catch (e: any) { Alert.alert('操作失败', e?.message || ''); }
          finally { setBusy(false); }
        }
      }
    ]);
  };

  const callTargets = async () => {
    try {
      const d = await api<{ items: any[] }>(`/incidents/${id}/call-targets`);
      if (!d.items?.length) { Alert.alert('暂无救援号码', '可先拨打 120 急救电话'); return; }
      setTargets(d.items);
    } catch (e: any) { Alert.alert('获取失败', e?.message || ''); }
  };

  const call = async (it: any) => {
    setTargets(null);
    try {
      const d = await api<{ telUrl: string }>(`/incidents/${id}/call`, { method: 'POST', body: { toUserId: it.userId, purpose: 'voice' } });
      Linking.openURL(d.telUrl).catch(() => { });
    } catch (e: any) { Alert.alert('呼叫失败', e?.message || ''); }
  };

  if (!detail) {
    return (
      <Screen>
        <TopBar title="呼救详情" />
        {error ? <Text style={{ color: colors.primary, textAlign: 'center', marginTop: 60 }}>{error}</Text> : <ActivityIndicator color={colors.primary} style={{ marginTop: 60 }} />}
      </Screen>
    );
  }

  const done = ['closed', 'cancelled'].includes(detail.status);
  const active = stageIndex(detail.status);
  const eta = detail.dispatch?.etaMinutes;

  return (
    <Screen>
      <TopBar title="呼救详情" subtitle={detail.publicNo} right={<Badge text={detail.statusLabel || detail.status} tone={statusTone(detail.status)} />} />

      {fresh === '1' && !done && (
        <View style={styles.success}>
          <Ionicons name="checkmark-circle" size={18} color={colors.green} />
          <Text style={{ color: '#15803D', fontSize: 12.5, fontWeight: '700', flex: 1 }}>呼救已发出，请保持电话畅通，救援力量正在响应</Text>
        </View>
      )}

      <LinearGradient colors={done ? ['#0F766E', '#115E59'] : ['#C8102E', '#960A22']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroLabel}>{detail.statusLabel || '呼救处理中'}</Text>
          <Text style={styles.heroNumber}>{detail.publicNo}</Text>
          <Text style={styles.heroPlace}><Ionicons name="location" size={11} color="rgba(255,255,255,0.8)" /> {detail.place}</Text>
        </View>
        <View style={styles.etaBox}>
          {eta != null && !done ? (
            <>
              <Text style={styles.etaValue}>{eta}</Text>
              <Text style={styles.etaLabel}>预计分钟</Text>
            </>
          ) : (
            <>
              <Text style={styles.etaValue}>{detail.durationMinutes}</Text>
              <Text style={styles.etaLabel}>已持续分钟</Text>
            </>
          )}
        </View>
      </LinearGradient>

      <Card style={{ marginTop: 14 }}>
        <View style={styles.stepper}>
          {STAGES.map((s, i) => {
            const on = i <= active;
            return (
              <View key={s.key} style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                  <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? 'transparent' : (i <= active ? colors.primary : colors.line) }} />
                  <View style={[styles.stepDot, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                    {on ? <Ionicons name="checkmark" size={11} color="#fff" /> : <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong }} />}
                  </View>
                  <View style={{ flex: 1, height: 3, backgroundColor: i === STAGES.length - 1 ? 'transparent' : (i < active ? colors.primary : colors.line) }} />
                </View>
                <Text style={[styles.stepLabel, on && { color: colors.primary, fontWeight: '800' }]}>{s.label}</Text>
              </View>
            );
          })}
        </View>
        <Text style={{ textAlign: 'center', color: colors.faint, fontSize: 10.5, marginTop: 10 }}>
          发起于 {dateTime(detail.createdAt)}
          {done ? ` · 用时 ${detail.durationMinutes} 分钟` : ' · 页面每 4 秒自动更新'}
        </Text>
      </Card>

      {!done && (
        <View style={styles.actionRow}>
          <Btn label="拨打 120" icon="call" onPress={() => Linking.openURL('tel:120').catch(() => { })} style={{ flex: 1 }} />
          <Btn label="联系救援" icon="people" variant="teal" onPress={callTargets} style={{ flex: 1 }} />
        </View>
      )}

      {detail.dispatch ? (
        <Card style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <View style={styles.carIcon}><Ionicons name="car-sport" size={24} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontSize: 15, fontWeight: '900' }}>{detail.dispatch.vehicle?.name || '急救车辆'}</AppText>
              <AppText style={{ fontSize: 11, color: colors.sub, marginTop: 4 }}>
                状态：{detail.dispatch.status === 'arrived' ? '已到达' : '赶往现场'}
                {detail.dispatch.volunteer ? ` · 救护员 ${detail.dispatch.volunteer.name}` : ''}
              </AppText>
            </View>
            {detail.dispatch.vehicle?.battery != null && <Badge text={`电量 ${detail.dispatch.vehicle.battery}%`} tone="teal" />}
          </View>
          {!!detail.dispatch.vehicle?.supplies && (
            <View style={styles.supplyRow}>
              {Object.entries(detail.dispatch.vehicle.supplies).slice(0, 4).map(([k, v]: any) => (
                <View key={k} style={styles.supply}><Text style={{ fontSize: 10, color: colors.sub }}>{k}</Text><Text style={{ fontSize: 11.5, fontWeight: '800', marginTop: 2 }}>{String(v)}</Text></View>
              ))}
            </View>
          )}
        </Card>
      ) : !done ? (
        <Card style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ActivityIndicator color={colors.primary} size="small" />
          <AppText style={{ flex: 1, fontSize: 12.5, color: colors.sub, lineHeight: 19 }}>
            正在向附近救护员与车辆扩大通知范围，请保持电话畅通。
          </AppText>
        </Card>
      ) : null}

      <Text style={styles.sectionTitle}>事件进展</Text>
      <Card style={{ paddingVertical: 6 }}>
        {detail.timeline.slice().reverse().map((ev, idx) => {
          const [label, icon] = EVENT_LABEL[ev.type] || ['事件更新', 'ellipse'];
          return (
            <View key={`${ev.seq}-${ev.type}`} style={styles.tlRow}>
              <View style={styles.tlIcon}><Ionicons name={icon as any} size={15} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <AppText style={{ fontSize: 13, fontWeight: idx === 0 ? '800' : '600' }}>{label}</AppText>
                {ev.type === 'dispatched' && ev.payload?.vehicle && (
                  <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 2 }}>{ev.payload.vehicle}{ev.payload.eta ? ` · 预计 ${ev.payload.eta} 分钟` : ''}</AppText>
                )}
              </View>
              <Text style={{ fontSize: 10, color: colors.faint }}>{dateTime(ev.at)}</Text>
            </View>
          );
        })}
        {detail.responses.length > 0 && (
          <View style={styles.tlRow}>
            <View style={styles.tlIcon}><Ionicons name="people" size={15} color={colors.teal} /></View>
            <View style={{ flex: 1 }}><AppText style={{ fontSize: 13, fontWeight: '600' }}>{detail.responses.length} 名救护员响应</AppText></View>
          </View>
        )}
      </Card>

      <Text style={styles.sectionTitle}>联系人</Text>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={styles.avatar}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 16 }}>{(detail.contact.name || '·').slice(0, 1)}</Text></View>
          <View style={{ flex: 1 }}>
            <AppText style={{ fontSize: 14, fontWeight: '800' }}>{detail.contact.name || '呼救联系人'}</AppText>
            <AppText style={{ fontSize: 11, color: colors.faint, marginTop: 3 }}>{detail.contact.phone || '未填写电话'}</AppText>
          </View>
          {!!detail.contact.phone && (
            <Pressable onPress={() => Linking.openURL(`tel:${detail.contact.phone}`).catch(() => { })} style={styles.callBtn}>
              <Ionicons name="call" size={16} color={colors.teal} />
            </Pressable>
          )}
        </View>
      </Card>

      {!done && (
        <Btn label={busy ? '处理中…' : '取消本次呼救'} variant="danger" onPress={cancel} disabled={busy} style={{ marginTop: 20 }} />
      )}
      <Btn label="返回首页" variant="ghost" onPress={() => router.replace('/(tabs)')} style={{ marginTop: 10 }} />

      {!!targets && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setTargets(null)}>
          <View style={styles.targetMask}>
            <Pressable style={{ flex: 1 }} onPress={() => setTargets(null)} />
            <View style={styles.targetSheet}>
              <Text style={{ fontSize: 16, fontWeight: '900', marginBottom: 10 }}>选择呼叫对象</Text>
              {targets.map((t) => (
                <Pressable key={`${t.userId || t.phone}-${t.label}`} onPress={() => call(t)} style={styles.targetRow}>
                  <View style={styles.targetAvatar}><Ionicons name="person" size={16} color={colors.teal} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: '800' }}>{t.name} <Text style={{ color: colors.faint, fontSize: 10.5, fontWeight: '500' }}>{t.label}</Text></Text>
                    <Text style={{ fontSize: 11, color: colors.faint, marginTop: 2 }}>{t.phone}</Text>
                  </View>
                  <Ionicons name="call" size={18} color={colors.primary} />
                </Pressable>
              ))}
              <Btn label="关闭" variant="ghost" onPress={() => setTargets(null)} style={{ marginTop: 10 }} />
            </View>
          </View>
        </Modal>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  success: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.greenSoft, borderRadius: 12, padding: 11, marginBottom: 12 },
  hero: { borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', ...shadow.float },
  heroLabel: { color: 'rgba(255,255,255,0.82)', fontSize: 11.5, fontWeight: '700' },
  heroNumber: { color: '#fff', fontSize: 23, fontWeight: '900', letterSpacing: 1, marginTop: 5 },
  heroPlace: { color: 'rgba(255,255,255,0.82)', fontSize: 11, marginTop: 7 },
  etaBox: { width: 80, height: 80, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  etaValue: { color: '#fff', fontSize: 30, fontWeight: '900', lineHeight: 34 },
  etaLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 9, marginTop: 2 },
  stepper: { flexDirection: 'row' },
  stepDot: { width: 21, height: 21, borderRadius: 11, borderWidth: 2, borderColor: colors.lineStrong, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  stepLabel: { fontSize: 10.5, color: colors.faint, marginTop: 6 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  carIcon: { width: 48, height: 48, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  supplyRow: { flexDirection: 'row', gap: 8, marginTop: 13, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 11 },
  supply: { flex: 1, backgroundColor: '#F8F9FA', borderRadius: 9, paddingVertical: 7, paddingHorizontal: 8 },
  sectionTitle: { fontSize: 15.5, fontWeight: '900', marginTop: 22, marginBottom: 9 },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  tlIcon: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  callBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' },
  targetMask: { flex: 1, backgroundColor: 'rgba(17,20,26,0.35)', justifyContent: 'flex-end' },
  targetSheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 28, width: '100%', maxWidth: 560, alignSelf: 'center' },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11 },
  targetAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' }
});
