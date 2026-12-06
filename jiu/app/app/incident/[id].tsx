import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText, Badge, Btn, Card, Confirm, Empty, Loading, Screen, Sheet, TopBar } from '../../components/ui';
import { api } from '../../lib/api';
import { dateTime, statusTone } from '../../lib/format';
import { colors, radius, shadow } from '../../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type TimelineItem = {
  seq?: number;
  type?: string;
  at?: string;
  payload?: { vehicle?: string; eta?: number };
};

type Dispatch = {
  status?: string;
  etaMinutes?: number | null;
  vehicle?: { name?: string; battery?: number | null; supplies?: Record<string, unknown> } | null;
  volunteer?: { name?: string } | null;
};

type Incident = {
  id?: string;
  publicNo?: string;
  status?: string;
  statusLabel?: string;
  place?: string;
  createdAt?: string;
  durationMinutes?: number | null;
  dispatch?: Dispatch | null;
  timeline?: TimelineItem[];
  responses?: unknown[];
  contact?: { name?: string; phone?: string };
};

type CallTarget = { userId?: string; phone?: string; name?: string; label?: string };

const TIMELINE: Record<string, [string, IconName]> = {
  created: ['呼救已发出', 'call'],
  alerted: ['已通知附近救护员', 'people'],
  escalated: ['扩大通知范围至 500 米', 'radio'],
  dispatched: ['急救力量已派出', 'car'],
  accepted: ['救护员已接单', 'checkmark-circle'],
  arrived: ['救援人员已到达', 'location'],
  call: ['发起语音通话', 'call'],
  closed: ['事件已完成', 'flag'],
  cancelled: ['呼救已取消', 'close-circle'],
};

const STEPS = [
  { key: 'created', label: '呼救' },
  { key: 'dispatched', label: '响应' },
  { key: 'arrived', label: '到达' },
  { key: 'closed', label: '完成' },
];

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

function errText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function IncidentScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const id = pick(params.id);
  const fresh = pick(params.fresh);

  const [data, setData] = useState<Incident | null>(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [targets, setTargets] = useState<CallTarget[] | null>(null);
  const [targetsLoading, setTargetsLoading] = useState(false);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const statusRef = useRef('');

  const load = useCallback(async () => {
    if (!id) {
      setErr('缺少事件编号');
      return;
    }
    try {
      const next = await api<Incident>(`/incidents/${id}`);
      setData(next);
      setErr('');
      statusRef.current = next.status || '';
    } catch (e) {
      setErr(errText(e, '事件加载失败'));
    }
  }, [id]);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (!['closed', 'cancelled'].includes(statusRef.current)) load();
    }, 4000);
    return () => clearInterval(timer);
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const loadTargets = async () => {
    setTargetsLoading(true);
    try {
      const res = await api<{ items?: CallTarget[] }>(`/incidents/${id}/call-targets`);
      if (!res.items || res.items.length === 0) {
        setNotice({ title: '暂无救援号码', message: '可先拨打 120 急救电话' });
        return;
      }
      setTargets(res.items);
    } catch (e) {
      setNotice({ title: '获取失败', message: errText(e, '请稍后重试') });
    } finally {
      setTargetsLoading(false);
    }
  };

  const call = async (target: CallTarget) => {
    setTargets(null);
    try {
      const res = await api<{ telUrl: string }>(`/incidents/${id}/call`, {
        method: 'POST',
        body: { toUserId: target.userId, purpose: 'voice' },
      });
      Linking.openURL(res.telUrl).catch(() => {});
    } catch (e) {
      setNotice({ title: '呼叫失败', message: errText(e, '请稍后重试') });
    }
  };

  const cancel = async () => {
    setCancelling(true);
    try {
      await api<unknown>(`/incidents/${id}/cancel`, { method: 'POST' });
      setShowCancel(false);
      await load();
    } catch (e) {
      setShowCancel(false);
      setNotice({ title: '操作失败', message: errText(e, '请稍后重试') });
    } finally {
      setCancelling(false);
    }
  };

  if (!data) {
    return (
      <Screen>
        <TopBar title="呼救详情" />
        {err ? (
          <Empty
            icon="warning-outline"
            title="事件加载失败"
            desc={err}
            action={<Btn label="重新加载" variant="soft" small onPress={load} />}
          />
        ) : (
          <Loading text="正在同步事件状态" />
        )}
      </Screen>
    );
  }

  const status = data.status || '';
  const done = ['closed', 'cancelled'].includes(status);
  const step =
    status === 'closed'
      ? 3
      : status === 'arrived'
        ? 2
        : ['dispatched', 'enroute', 'accepted', 'alerting', 'alerted'].includes(status)
          ? 1
          : 0;
  const eta = data.dispatch?.etaMinutes;
  const timeline = (data.timeline || []).slice().reverse();
  const responses = data.responses || [];
  const vehicle = data.dispatch?.vehicle;
  const supplies = vehicle?.supplies;
  const fallbackItem: [string, IconName] = ['事件更新', 'ellipse'];

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar
        title="呼救详情"
        subtitle={data.publicNo}
        right={<Badge text={data.statusLabel || status || '处理中'} tone={statusTone(status)} />}
      />

      {fresh === '1' && !done ? (
        <View style={s.success}>
          <Ionicons name="checkmark-circle" size={18} color={colors.green} />
          <AppText style={{ color: colors.green, fontSize: 12.5, fontWeight: '700', flex: 1 }}>
            呼救已发出，请保持电话畅通，救援力量正在响应
          </AppText>
        </View>
      ) : null}

      <LinearGradient
        colors={done ? [colors.teal, colors.tealDark] : [colors.primary, colors.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.hero}
      >
        <View style={{ flex: 1 }}>
          <Text style={s.heroLabel}>{data.statusLabel || '呼救处理中'}</Text>
          <Text style={s.heroNumber}>{data.publicNo}</Text>
          <View style={s.heroPlace}>
            <Ionicons name="location" size={11} color="rgba(255,255,255,0.8)" />
            <Text style={s.heroPlaceText}>{data.place || '位置待确认'}</Text>
          </View>
        </View>
        <View style={s.etaBox}>
          {eta == null || done ? (
            <>
              <Text style={s.etaValue}>{data.durationMinutes ?? 0}</Text>
              <Text style={s.etaLabel}>已持续分钟</Text>
            </>
          ) : (
            <>
              <Text style={s.etaValue}>{eta}</Text>
              <Text style={s.etaLabel}>预计分钟</Text>
            </>
          )}
        </View>
      </LinearGradient>

      <Card style={{ marginTop: 14 }}>
        <View style={s.stepper}>
          {STEPS.map((it, i) => {
            const on = i <= step;
            return (
              <View key={it.key} style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                  <View
                    style={{
                      flex: 1,
                      height: 3,
                      backgroundColor: i === 0 ? 'transparent' : i <= step ? colors.primary : colors.line,
                    }}
                  />
                  <View style={[s.stepDot, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                    {on ? (
                      <Ionicons name="checkmark" size={11} color="#fff" />
                    ) : (
                      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong }} />
                    )}
                  </View>
                  <View
                    style={{
                      flex: 1,
                      height: 3,
                      backgroundColor: i === STEPS.length - 1 ? 'transparent' : i < step ? colors.primary : colors.line,
                    }}
                  />
                </View>
                <AppText style={[s.stepLabel, on && { color: colors.primary, fontWeight: '800' }]}>{it.label}</AppText>
              </View>
            );
          })}
        </View>
        <AppText style={{ textAlign: 'center', color: colors.faint, fontSize: 10.5, marginTop: 10 }}>
          发起于 {dateTime(data.createdAt)}
          {done ? ` · 用时 ${data.durationMinutes ?? 0} 分钟` : ' · 页面每 4 秒自动更新'}
        </AppText>
      </Card>

      {!done ? (
        <View style={s.actionRow}>
          <Btn
            label="拨打 120"
            icon="call"
            onPress={() => Linking.openURL('tel:120').catch(() => {})}
            style={{ flex: 1 }}
          />
          <Btn
            label="联系救援"
            icon="people"
            variant="teal"
            loading={targetsLoading}
            onPress={loadTargets}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}

      {data.dispatch ? (
        <Card style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <View style={s.carIcon}>
              <Ionicons name="car-sport" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontSize: 15, fontWeight: '800' }}>{vehicle?.name || '急救车辆'}</AppText>
              <AppText style={{ fontSize: 11, color: colors.sub, marginTop: 4 }}>
                状态：{data.dispatch.status === 'arrived' ? '已到达' : '赶往现场'}
                {data.dispatch.volunteer ? ` · 救护员 ${data.dispatch.volunteer.name}` : ''}
              </AppText>
            </View>
            {vehicle?.battery != null ? <Badge text={`电量 ${vehicle.battery}%`} tone="teal" /> : null}
          </View>
          {supplies ? (
            <View style={s.supplyRow}>
              {Object.entries(supplies)
                .slice(0, 4)
                .map(([k, v]) => (
                  <View key={k} style={s.supply}>
                    <AppText style={{ fontSize: 10, color: colors.sub }}>{k}</AppText>
                    <AppText style={{ fontSize: 11.5, fontWeight: '800', marginTop: 2 }}>{String(v)}</AppText>
                  </View>
                ))}
            </View>
          ) : null}
        </Card>
      ) : done ? null : (
        <Card style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <ActivityIndicator color={colors.primary} size="small" />
          <AppText style={{ flex: 1, fontSize: 12.5, color: colors.sub, lineHeight: 19 }}>
            正在向附近救护员与车辆扩大通知范围，请保持电话畅通。
          </AppText>
        </Card>
      )}

      <AppText style={s.sectionTitle}>事件进展</AppText>
      <Card style={{ paddingVertical: 6 }}>
        {timeline.length === 0 ? (
          <AppText style={{ fontSize: 12, color: colors.faint, paddingVertical: 12, textAlign: 'center' }}>
            暂无进展记录
          </AppText>
        ) : (
          timeline.map((it, i) => {
            const [label, icon] = TIMELINE[it.type || ''] || fallbackItem;
            return (
              <View key={`${it.seq ?? i}-${it.type ?? i}`} style={s.tlRow}>
                <View style={s.tlIcon}>
                  <Ionicons name={icon} size={15} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontSize: 13, fontWeight: i === 0 ? '800' : '600' }}>{label}</AppText>
                  {it.type === 'dispatched' && it.payload?.vehicle ? (
                    <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 2 }}>
                      {it.payload.vehicle}
                      {it.payload.eta ? ` · 预计 ${it.payload.eta} 分钟` : ''}
                    </AppText>
                  ) : null}
                </View>
                <AppText style={{ fontSize: 10, color: colors.faint }}>{dateTime(it.at)}</AppText>
              </View>
            );
          })
        )}
        {responses.length > 0 ? (
          <View style={s.tlRow}>
            <View style={[s.tlIcon, { backgroundColor: colors.tealSoft }]}>
              <Ionicons name="people" size={15} color={colors.teal} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontSize: 13, fontWeight: '600' }}>{responses.length} 名救护员响应</AppText>
            </View>
          </View>
        ) : null}
      </Card>

      <AppText style={s.sectionTitle}>联系人</AppText>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={s.avatar}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>
              {(data.contact?.name || '·').slice(0, 1)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <AppText style={{ fontSize: 14, fontWeight: '800' }}>{data.contact?.name || '呼救联系人'}</AppText>
            <AppText style={{ fontSize: 11, color: colors.faint, marginTop: 3 }}>
              {data.contact?.phone || '未填写电话'}
            </AppText>
          </View>
          {data.contact?.phone ? (
            <Pressable
              onPress={() => Linking.openURL(`tel:${data.contact?.phone}`).catch(() => {})}
              style={s.callBtn}
            >
              <Ionicons name="call" size={16} color={colors.teal} />
            </Pressable>
          ) : null}
        </View>
      </Card>

      {!done ? (
        <Btn
          label={cancelling ? '处理中…' : '取消本次呼救'}
          variant="danger"
          disabled={cancelling}
          onPress={() => setShowCancel(true)}
          style={{ marginTop: 20 }}
        />
      ) : null}
      <Btn label="返回首页" variant="ghost" onPress={() => router.replace('/(tabs)')} style={{ marginTop: 10 }} />

      <Sheet
        visible={!!targets}
        onClose={() => setTargets(null)}
        title="选择呼叫对象"
        footer={<Btn label="关闭" variant="ghost" onPress={() => setTargets(null)} style={{ marginTop: 10 }} />}
      >
        {(targets || []).map((t, i) => (
          <Pressable key={`${t.userId || t.phone || i}-${t.label || i}`} onPress={() => call(t)} style={s.targetRow}>
            <View style={s.targetAvatar}>
              <Ionicons name="person" size={16} color={colors.teal} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontSize: 13.5, fontWeight: '800' }}>
                {t.name}{' '}
                <AppText style={{ color: colors.faint, fontSize: 10.5, fontWeight: '500' }}>{t.label}</AppText>
              </AppText>
              <AppText style={{ fontSize: 11, color: colors.faint, marginTop: 2 }}>{t.phone}</AppText>
            </View>
            <Ionicons name="call" size={18} color={colors.primary} />
          </Pressable>
        ))}
      </Sheet>

      <Confirm
        visible={showCancel}
        title="取消呼救"
        message="确定取消本次呼救？如情况紧急请直接拨打 120。"
        confirmLabel="确认取消"
        cancelLabel="不取消"
        danger
        loading={cancelling}
        onConfirm={cancel}
        onCancel={() => setShowCancel(false)}
      />

      <Confirm
        visible={!!notice}
        title={notice?.title || ''}
        message={notice?.message}
        confirmLabel="拨打 120"
        cancelLabel="知道了"
        onConfirm={() => {
          setNotice(null);
          Linking.openURL('tel:120').catch(() => {});
        }}
        onCancel={() => setNotice(null)}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  success: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.greenSoft,
    borderRadius: radius.md,
    padding: 11,
    marginBottom: 12,
  },
  hero: {
    borderRadius: radius.xl,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    ...shadow.float,
  },
  heroLabel: { color: 'rgba(255,255,255,0.82)', fontSize: 11.5, fontWeight: '700' },
  heroNumber: { color: '#fff', fontSize: 23, fontWeight: '800', letterSpacing: 1, marginTop: 5 },
  heroPlace: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 7 },
  heroPlaceText: { color: 'rgba(255,255,255,0.82)', fontSize: 11 },
  etaBox: {
    width: 80,
    height: 80,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaValue: { color: '#fff', fontSize: 30, fontWeight: '800', lineHeight: 34 },
  etaLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 9, marginTop: 2 },
  stepper: { flexDirection: 'row' },
  stepDot: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.lineStrong,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { fontSize: 10.5, color: colors.faint, marginTop: 6 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  carIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supplyRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 13,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 11,
  },
  supply: { flex: 1, backgroundColor: '#F8F9FA', borderRadius: radius.sm, paddingVertical: 7, paddingHorizontal: 8 },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', marginTop: 22, marginBottom: 9 },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  tlIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11 },
  targetAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
