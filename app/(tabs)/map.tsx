import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { BrandLockup } from '../../components/BrandLogo';
import { AppText, Badge, Card, Empty, IconBtn, Loading, Screen, type Tone } from '../../components/ui';
import { api } from '../../lib/api';
import { DEFAULT_FIX, distanceMeters, distanceText, getFix, type Fix } from '../../lib/location';
import { colors, radius, shadow } from '../../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Geo = { lat?: number | null; lng?: number | null };

type Aed = {
  id?: string;
  name?: string;
  address?: string;
  place?: string;
  status?: string;
  battery?: number | null;
  hours?: string;
  location?: Geo | null;
  lat?: number | null;
  lng?: number | null;
};

type Vehicle = {
  id?: string;
  name?: string;
  plate?: string;
  no?: string;
  zone?: string;
  place?: string;
  battery?: number | null;
  location?: Geo | null;
  lat?: number | null;
  lng?: number | null;
};

type Incident = {
  id?: string;
  place?: string;
  status?: string;
  distanceMeters?: number | null;
  location?: Geo | null;
  lat?: number | null;
  lng?: number | null;
};

type Volunteer = {
  id?: string;
  name?: string;
  level?: string;
  duty?: boolean;
  location?: Geo | null;
  lat?: number | null;
  lng?: number | null;
};

type Kind = 'aed' | 'vehicle' | 'incident' | 'volunteer';
type Filter = 'all' | 'aed' | 'vehicle' | 'incident';

type Point = {
  key: string;
  kind: Kind;
  name: string;
  sub: string;
  lat?: number | null;
  lng?: number | null;
  tone: Tone;
  id?: string;
  battery?: number | null;
  status?: string;
  hours?: string;
};

const KINDS: Record<Kind, { color: string; bg: string; icon: IconName; label: string }> = {
  aed: { color: colors.primary, bg: colors.primarySoft, icon: 'medkit', label: 'AED' },
  vehicle: { color: colors.blue, bg: colors.blueSoft, icon: 'car-sport', label: '急救车' },
  incident: { color: colors.amber, bg: colors.amberSoft, icon: 'alert', label: '呼救' },
  volunteer: { color: colors.teal, bg: colors.tealSoft, icon: 'people', label: '救护员' },
};

const CHIPS: { key: Filter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'aed', label: 'AED' },
  { key: 'vehicle', label: '急救车' },
  { key: 'incident', label: '呼救' },
];

const LEGEND: Kind[] = ['aed', 'vehicle', 'incident'];

export default function MapTab() {
  const router = useRouter();
  const [fix, setFix] = useState<Fix | null>(null);
  const [aeds, setAeds] = useState<Aed[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [sel, setSel] = useState<Point | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [me, a, v, i, o] = await Promise.all([
      getFix(),
      api<{ items?: Aed[] }>('/aeds').catch(() => ({ items: [] as Aed[] })),
      api<{ items?: Vehicle[] }>('/vehicles').catch(() => ({ items: [] as Vehicle[] })),
      api<{ items?: Incident[] }>('/incidents/nearby').catch(() => ({ items: [] as Incident[] })),
      api<{ items?: Volunteer[] }>('/volunteers').catch(() => ({ items: [] as Volunteer[] })),
    ]);
    setFix(me);
    setAeds(a.items || []);
    setVehicles(v.items || []);
    setIncidents(i.items || []);
    setVolunteers(o.items || []);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const relocate = useCallback(async () => {
    const me = await getFix();
    setFix(me);
  }, []);

  const points = useMemo<Point[]>(() => {
    const list: Point[] = [];
    aeds.forEach((t, n) =>
      list.push({
        key: `aed-${t.id ?? n}`,
        kind: 'aed',
        name: t.name || 'AED',
        sub: t.address || t.place || '',
        lat: t.location?.lat ?? t.lat,
        lng: t.location?.lng ?? t.lng,
        tone: 'red',
        id: t.id,
        battery: t.battery,
        status: t.status,
        hours: t.hours,
      })
    );
    vehicles.forEach((t, n) =>
      list.push({
        key: `veh-${t.id ?? n}`,
        kind: 'vehicle',
        name: t.name || t.plate || t.no || '急救车',
        sub: [t.zone || t.place || '', t.battery != null ? `电量 ${t.battery}%` : ''].filter(Boolean).join(' · '),
        lat: t.location?.lat ?? t.lat,
        lng: t.location?.lng ?? t.lng,
        tone: 'blue',
        id: t.id,
      })
    );
    incidents.forEach((t, n) =>
      list.push({
        key: `inc-${t.id ?? n}`,
        kind: 'incident',
        name: t.place || '附近呼救',
        sub: [t.status || '进行中', distanceText(t.distanceMeters)].join(' · '),
        lat: t.location?.lat ?? t.lat,
        lng: t.location?.lng ?? t.lng,
        tone: 'amber',
        id: t.id,
      })
    );
    volunteers.forEach((t, n) =>
      list.push({
        key: `vol-${t.id ?? n}`,
        kind: 'volunteer',
        name: t.name || '救护员',
        sub: `${t.level || ''}${t.duty ? ' · 值守中' : ''}`,
        lat: t.location?.lat ?? t.lat,
        lng: t.location?.lng ?? t.lng,
        tone: 'teal',
        id: t.id,
      })
    );
    return list;
  }, [aeds, vehicles, incidents, volunteers]);

  const filtered = useMemo(() => points.filter((p) => filter === 'all' || p.kind === filter), [points, filter]);

  const me = fix || DEFAULT_FIX;

  const pins = useMemo(() => {
    const out: (Point & { x: number; y: number })[] = [];
    filtered.forEach((p) => {
      const { lat, lng } = p;
      if (lat == null || lng == null) return;
      let x = (111320 * (lng - me.lng) * Math.cos((me.lat * Math.PI) / 180)) / 6;
      let y = (111000 * (me.lat - lat)) / 6;
      const r = Math.sqrt(x * x + y * y);
      if (r > 125) {
        x = (x / r) * 125;
        y = (y / r) * 125;
      }
      out.push({ ...p, x, y });
    });
    return out;
  }, [filtered, me]);

  const dist = (p: Point) =>
    p.lat != null && p.lng != null ? distanceText(distanceMeters(me, { lat: p.lat, lng: p.lng })) : null;

  const countOf = (k: Filter) => (k === 'all' ? points.length : points.filter((p) => p.kind === k).length);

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
        <IconBtn icon="locate" size={40} onPress={relocate} style={shadow.soft} />
      </View>

      <View style={{ marginBottom: 12 }}>
        <AppText style={s.title}>守护地图</AppText>
        <AppText style={s.sub}>AED、急救车与社区救护员实时分布</AppText>
      </View>

      <View style={s.chips}>
        {CHIPS.map((c) => {
          const on = filter === c.key;
          return (
            <Pressable key={c.key} onPress={() => setFilter(c.key)} style={[s.chip, on && s.chipOn]}>
              <AppText style={[s.chipText, on && s.chipTextOn]}>
                {c.label} {countOf(c.key)}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <LinearGradient
        colors={[colors.tealSoft, colors.white, colors.primarySoft]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.map}
      >
        {[1, 2, 3].map((n) => (
          <View
            key={n}
            style={[s.ring, { width: 100 + 78 * n, height: 100 + 78 * n, borderRadius: (100 + 78 * n) / 2 }]}
          />
        ))}
        <View style={s.crossH} />
        <View style={s.crossV} />
        <View style={s.me}>
          <View style={s.mePulse} />
          <View style={s.meDot}>
            <Ionicons name="navigate" size={12} color="#fff" />
          </View>
        </View>
        <AppText style={s.meLabel}>我的位置 · {fix?.source === 'gps' ? 'GPS' : '默认辖区'}</AppText>
        {pins.map((p) => {
          const k = KINDS[p.kind];
          return (
            <Pressable
              key={p.key}
              onPress={() => setSel(p)}
              style={[s.pin, { transform: [{ translateX: p.x }, { translateY: p.y }] }]}
            >
              <View style={[s.pinBubble, { backgroundColor: k.color }]}>
                <Ionicons name={k.icon} size={14} color="#fff" />
              </View>
            </Pressable>
          );
        })}
        {filtered.length === 0 && !loading ? (
          <View style={s.mapEmpty}>
            <AppText style={{ fontSize: 12, color: colors.sub }}>本辖区暂无可显示的资源点位</AppText>
          </View>
        ) : null}
        <View style={s.legend}>
          {LEGEND.map((kind) => (
            <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: KINDS[kind].color }} />
              <AppText style={{ fontSize: 8.5, color: colors.sub }}>{KINDS[kind].label}</AppText>
            </View>
          ))}
        </View>
      </LinearGradient>

      {!!sel && (
        <Card style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <View style={[s.detailIcon, { backgroundColor: KINDS[sel.kind].bg }]}>
              <Ionicons name={KINDS[sel.kind].icon} size={22} color={KINDS[sel.kind].color} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontSize: 15, fontWeight: '800' }}>{sel.name}</AppText>
              <AppText style={{ fontSize: 11, color: colors.sub, marginTop: 4 }}>
                {[sel.sub, dist(sel)].filter(Boolean).join(' · ')}
              </AppText>
            </View>
            <Pressable onPress={() => setSel(null)} hitSlop={10}>
              <Ionicons name="close" size={18} color={colors.faint} />
            </Pressable>
          </View>

          {sel.kind === 'aed' && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 12 }}>
              <Badge text={`电量 ${sel.battery ?? '—'}%`} tone="teal" />
              <Badge
                text={sel.status === 'available' ? '可用' : sel.status || '状态未知'}
                tone={sel.status === 'available' ? 'green' : 'amber'}
              />
              {!!sel.hours && <Badge text={sel.hours} tone="gray" />}
            </View>
          )}

          {sel.kind === 'incident' && !!sel.id && (
            <Pressable onPress={() => router.push(`/incident/${sel.id}`)} style={s.linkBtn}>
              <AppText style={s.linkText}>查看呼救详情</AppText>
              <Ionicons name="chevron-forward" size={15} color={colors.primary} />
            </Pressable>
          )}

          {sel.kind === 'aed' && (
            <Pressable onPress={() => router.push('/aed')} style={s.linkBtn}>
              <AppText style={s.linkText}>查看 AED 详情与巡检</AppText>
              <Ionicons name="chevron-forward" size={15} color={colors.primary} />
            </Pressable>
          )}
        </Card>
      )}

      <View>
        <AppText style={s.sectionTitle}>附近资源</AppText>
        {loading ? (
          <Loading text="正在定位与加载资源" />
        ) : filtered.length === 0 ? (
          <Card>
            <Empty icon="map-outline" title="暂无资源点位" desc="辖区内的 AED、车辆与救护员会实时显示在这里" />
          </Card>
        ) : (
          filtered.slice(0, 8).map((p) => {
            const k = KINDS[p.kind];
            const d = dist(p);
            return (
              <Pressable key={p.key} onPress={() => setSel(p)} style={s.resRow}>
                <View style={[s.resIcon, { backgroundColor: k.bg }]}>
                  <Ionicons name={k.icon} size={18} color={k.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontSize: 13.5, fontWeight: '800' }} numberOfLines={1}>
                    {p.name}
                  </AppText>
                  <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 3 }} numberOfLines={1}>
                    {p.sub || k.label}
                  </AppText>
                </View>
                {d ? (
                  <AppText style={{ fontSize: 10.5, color: colors.sub }}>{d}</AppText>
                ) : (
                  <Badge text={k.label} tone={p.tone} />
                )}
              </Pressable>
            );
          })
        )}

        {incidents.length > 0 && (
          <Card style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Ionicons name="alert-circle" size={19} color={colors.amber} />
            <AppText style={{ flex: 1, fontSize: 12, color: colors.sub }}>
              附近有 {incidents.length} 起进行中的呼救，如具备救护能力可就近响应。
            </AppText>
            <Pressable onPress={() => router.push('/volunteer')}>
              <AppText style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>前往</AppText>
            </Pressable>
          </Card>
        )}
      </View>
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
  chips: { flexDirection: 'row', gap: 7, marginBottom: 10 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.md,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.line,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 11, color: colors.sub, fontWeight: '700' },
  chipTextOn: { color: '#fff' },
  map: {
    height: 330,
    borderRadius: radius.xl,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  ring: { position: 'absolute', borderWidth: 1, borderColor: colors.teal, opacity: 0.16 },
  crossH: { position: 'absolute', height: 1, left: 20, right: 20, backgroundColor: colors.teal, opacity: 0.12 },
  crossV: { position: 'absolute', width: 1, top: 20, bottom: 20, backgroundColor: colors.teal, opacity: 0.12 },
  me: { alignItems: 'center', justifyContent: 'center' },
  mePulse: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    opacity: 0.12,
  },
  meDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#fff',
    ...shadow.card,
  },
  meLabel: {
    position: 'absolute',
    bottom: 54,
    fontSize: 9,
    color: colors.primary,
    fontWeight: '700',
    backgroundColor: 'rgba(255,255,255,0.8)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pin: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pinBubble: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#fff',
    ...shadow.card,
  },
  mapEmpty: {
    position: 'absolute',
    bottom: 22,
    backgroundColor: 'rgba(255,255,255,0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  legend: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.86)',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  detailIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 11,
  },
  linkText: { color: colors.primary, fontSize: 12.5, fontWeight: '800' },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', marginTop: 20, marginBottom: 9 },
  resRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: 11,
    marginBottom: 8,
    ...shadow.card,
  },
  resIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
