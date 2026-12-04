import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { BrandLockup } from '../../components/BrandLogo';
import { AppText, Badge, Btn, Card, Empty, IconBtn, Loading, Screen, type Tone } from '../../components/ui';
import { api } from '../../lib/api';
import { relTime } from '../../lib/format';
import { DEFAULT_FIX, distanceMeters, distanceText, getFix, type Fix } from '../../lib/location';
import { colors, radius, shadow } from '../../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Geo = { lat?: number | null; lng?: number | null };

type Driver = { name?: string | null; phone?: string | null };

type Vehicle = {
  id?: string | null;
  plate?: string | null;
  no?: string | null;
  name?: string | null;
  status?: string | null;
  statusLabel?: string | null;
  online?: boolean | null;
  driverName?: string | null;
  driver?: Driver | null;
  phone?: string | null;
  lat?: number | null;
  lng?: number | null;
  location?: Geo | null;
  etaMinutes?: number | null;
  updatedAt?: string | null;
  placeName?: string | null;
  zone?: string | null;
  place?: string | null;
  note?: string | null;
};

type Group = 'online' | 'busy' | 'offline' | 'unknown';

const BUSY_KEYS = ['busy', 'task', 'dispatch', 'enroute', 'en_route', 'working', 'serving', 'running', '任务', '出车', '调度', '行驶'];
const OFFLINE_KEYS = ['offline', 'off', 'disabled', 'maintenance', 'repair', '离线', '停用', '维护', '休'];
const ONLINE_KEYS = ['online', 'available', 'idle', 'free', 'standby', 'ready', '在线', '待命', '空闲', '可用'];

function groupOf(v: Vehicle): Group {
  if (v.online === false) return 'offline';
  const raw = (v.status || '').trim().toLowerCase();
  if (!raw) return 'unknown';
  if (BUSY_KEYS.some((k) => raw.includes(k))) return 'busy';
  if (OFFLINE_KEYS.some((k) => raw.includes(k))) return 'offline';
  if (ONLINE_KEYS.some((k) => raw.includes(k))) return 'online';
  return 'unknown';
}

function statusText(v: Vehicle): string {
  if (v.statusLabel) return v.statusLabel;
  const g = groupOf(v);
  if (g === 'online') return '在线待命';
  if (g === 'busy') return '任务中';
  if (g === 'offline') return '离线';
  return '状态未知';
}

function statusTone(g: Group): Tone {
  if (g === 'online') return 'green';
  if (g === 'busy') return 'amber';
  return 'gray';
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <AppText style={s.statNum}>{value}</AppText>
      <AppText style={s.statLabel}>{label}</AppText>
    </View>
  );
}

function Meta({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={s.meta}>
      <Ionicons name={icon} size={13} color={colors.faint} />
      <AppText style={s.metaText}>{text}</AppText>
    </View>
  );
}

export default function AmbulanceTab() {
  const [fix, setFix] = useState<Fix | null>(null);
  const [items, setItems] = useState<Vehicle[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    let message = '';
    const [me, res] = await Promise.all([
      getFix(),
      api<{ items?: Vehicle[] }>('/vehicles').catch((err: unknown) => {
        message = err instanceof Error ? err.message : '车辆数据加载失败';
        return { items: [] as Vehicle[] };
      }),
    ]);
    setFix(me);
    setItems(Array.isArray(res.items) ? res.items : []);
    setError(message);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const me = fix || DEFAULT_FIX;

  const stats = useMemo(() => {
    let online = 0;
    let busy = 0;
    items.forEach((v) => {
      const g = groupOf(v);
      if (g === 'online') online += 1;
      else if (g === 'busy') busy += 1;
    });
    return { online, busy, total: items.length };
  }, [items]);

  const call = useCallback((phone: string) => {
    const tel = phone.trim();
    if (!tel) {
      Alert.alert('无法拨号', '该车辆暂未登记司机电话');
      return;
    }
    Linking.openURL(`tel:${tel}`).catch(() => Alert.alert('无法拨号', '当前设备不支持直接拨号'));
  }, []);

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={colors.primary}
        />
      }
    >
      <View style={s.header}>
        <BrandLockup compact />
        <IconBtn icon="refresh" size={40} onPress={load} style={shadow.soft} />
      </View>

      <View style={{ marginBottom: 12 }}>
        <AppText style={s.title}>急救车</AppText>
        <AppText style={s.sub}>辖区急救车实时状态 · 一键联系司机</AppText>
      </View>

      <LinearGradient colors={[colors.heroTop, colors.heroBottom]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <View style={s.heroOrb} />
        <View style={{ flex: 1 }}>
          <AppText style={s.heroKicker}>SMART RESCUE · 急救车</AppText>
          <AppText style={s.heroTitle}>车辆调度概览</AppText>
          <View style={s.heroStats}>
            <Stat value={stats.online} label="在线" />
            <View style={s.heroDivider} />
            <Stat value={stats.busy} label="任务中" />
            <View style={s.heroDivider} />
            <Stat value={stats.total} label="总数" />
          </View>
        </View>
        <View style={s.heroIcon}>
          <Ionicons name="car-sport" size={30} color="rgba(255,255,255,0.92)" />
        </View>
      </LinearGradient>

      <View style={s.sectionRow}>
        <AppText style={s.sectionTitle}>车辆状态</AppText>
        <AppText style={{ fontSize: 10.5, color: colors.faint }}>下拉可刷新</AppText>
      </View>

      {!!error && (
        <Card style={{ marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
          <Ionicons name="alert-circle" size={18} color={colors.amber} />
          <AppText style={{ flex: 1, fontSize: 12, color: colors.sub }}>{error}</AppText>
          <Pressable onPress={load}>
            <AppText style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>重试</AppText>
          </Pressable>
        </Card>
      )}

      {loading ? (
        <Loading text="正在加载车辆状态" />
      ) : items.length === 0 ? (
        <Card>
          <Empty
            icon="car-outline"
            title="暂无急救车"
            desc="辖区内的急救车接入后会实时显示在这里"
            action={<Btn small label="重新加载" variant="soft" icon="refresh" onPress={load} />}
          />
        </Card>
      ) : (
        items.map((v, n) => {
          const g = groupOf(v);
          const title = v.plate || v.no || v.name || '急救车';
          const driver = v.driverName || v.driver?.name || '司机待分配';
          const phone = (v.driver?.phone || v.phone || '').trim();
          const place = v.placeName || v.zone || v.place || '';
          const lat = v.location?.lat ?? v.lat;
          const lng = v.location?.lng ?? v.lng;
          const distance = lat != null && lng != null ? distanceText(distanceMeters(me, { lat, lng })) : '距离未知';
          const eta = v.etaMinutes != null ? `预计 ${v.etaMinutes} 分钟到达` : '预计到达未知';
          const updated = relTime(v.updatedAt);
          return (
            <Card key={v.id ?? n} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={s.vIcon}>
                  <Ionicons name="car-sport" size={20} color={colors.blue} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <AppText style={{ fontSize: 14.5, fontWeight: '800', flex: 1 }} numberOfLines={1}>
                      {title}
                    </AppText>
                    <Badge text={statusText(v)} tone={statusTone(g)} />
                  </View>
                  <AppText style={{ fontSize: 11, color: colors.faint, marginTop: 5 }} numberOfLines={1}>
                    {[driver, phone].filter(Boolean).join(' · ')}
                  </AppText>
                </View>
              </View>

              <View style={s.metaRow}>
                <Meta icon="location-outline" text={place || '位置未知'} />
                <Meta icon="navigate-outline" text={distance} />
                <Meta icon="time-outline" text={eta} />
              </View>

              {!!v.note && (
                <AppText style={s.note} numberOfLines={2}>
                  {v.note}
                </AppText>
              )}

              <View style={s.foot}>
                <AppText style={{ fontSize: 10.5, color: colors.faint }}>{updated ? `更新于 ${updated}` : '更新于 —'}</AppText>
                <Btn
                  small
                  icon="call"
                  label={phone ? '呼叫司机' : '暂无电话'}
                  variant={phone ? 'primary' : 'ghost'}
                  disabled={!phone}
                  onPress={() => call(phone)}
                />
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    paddingBottom: 10,
  },
  title: { fontSize: 19, fontWeight: '800', letterSpacing: 0.2 },
  sub: { fontSize: 11.5, color: colors.faint, marginTop: 3 },
  hero: {
    borderRadius: radius.xl,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    ...shadow.card,
  },
  heroOrb: {
    position: 'absolute',
    right: -26,
    top: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  heroKicker: { color: 'rgba(255,255,255,0.72)', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginTop: 6 },
  heroStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: radius.md,
    paddingVertical: 10,
  },
  heroDivider: { width: 1, height: 22, backgroundColor: 'rgba(255,255,255,0.16)' },
  heroIcon: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  statNum: { color: '#fff', fontSize: 19, fontWeight: '800' },
  statLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 10, marginTop: 3 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 9,
  },
  sectionTitle: { fontSize: 15.5, fontWeight: '800' },
  vIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 11.5, color: colors.sub },
  note: { fontSize: 12, color: colors.sub, marginTop: 10, lineHeight: 18 },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
});
