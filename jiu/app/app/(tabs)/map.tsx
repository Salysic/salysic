import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, AppText, Badge, Card, Empty, Loading } from '@/components/ui';
import { BrandLockup } from '@/components/BrandLogo';
import { api } from '@/lib/api';
import { getFix, distanceMeters, distanceText, Fix } from '@/lib/location';
import { relTime } from '@/lib/format';
import { colors, shadow } from '@/theme';

type Marker = {
  key: string; kind: 'aed' | 'vehicle' | 'incident' | 'volunteer';
  name: string; sub?: string; lat?: number; lng?: number; tone: any; raw: any;
};

const KIND_META: Record<string, { color: string; bg: string; icon: any; label: string }> = {
  aed: { color: '#C8102E', bg: '#FCEBEE', icon: 'medkit', label: 'AED' },
  vehicle: { color: '#2563EB', bg: '#EAF0FE', icon: 'car-sport', label: '急救车' },
  incident: { color: '#D97706', bg: '#FEF3E2', icon: 'alert', label: '呼救' },
  volunteer: { color: '#149C98', bg: '#E7F6F5', icon: 'people', label: '救护员' }
};

export default function MapScreen() {
  const router = useRouter();
  const [fix, setFix] = useState<Fix | null>(null);
  const [aeds, setAeds] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [volunteers, setVolunteers] = useState<any[]>([]);
  const [filter, setFilter] = useState<'all' | 'aed' | 'vehicle' | 'incident'>('all');
  const [selected, setSelected] = useState<Marker | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [f, a, v, inc, vol] = await Promise.all([
      getFix(),
      api<{ items: any[] }>('/aeds').catch(() => ({ items: [] })),
      api<{ items: any[] }>('/vehicles').catch(() => ({ items: [] })),
      api<{ items: any[] }>('/incidents/nearby').catch(() => ({ items: [] })),
      api<{ items: any[] }>('/volunteers').catch(() => ({ items: [] }))
    ]);
    setFix(f); setAeds(a.items || []); setVehicles(v.items || []); setIncidents(inc.items || []); setVolunteers(vol.items || []);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const markers = useMemo<Marker[]>(() => {
    const list: Marker[] = [];
    aeds.forEach((a) => list.push({ key: `aed-${a.id}`, kind: 'aed', name: a.name, sub: a.address || a.place, lat: a.location?.lat, lng: a.location?.lng, tone: 'red', raw: a }));
    vehicles.forEach((v) => list.push({ key: `veh-${v.id}`, kind: 'vehicle', name: v.name, sub: `${v.zone || v.place || ''} · 电量 ${v.battery}%`, lat: v.location?.lat, lng: v.location?.lng, tone: 'blue', raw: v }));
    incidents.forEach((i) => list.push({ key: `inc-${i.id}`, kind: 'incident', name: i.place || '附近呼救', sub: `${i.status} · ${distanceText(i.distanceMeters)}`, tone: 'amber', raw: i }));
    volunteers.forEach((v) => list.push({ key: `vol-${v.id}`, kind: 'volunteer', name: v.name || '救护员', sub: `${v.level || ''}${v.duty ? ' · 值守中' : ''}`, tone: 'teal', raw: v }));
    return list;
  }, [aeds, vehicles, incidents, volunteers]);

  const visible = markers.filter((m) => filter === 'all' || m.kind === filter);
  const plotted = visible.filter((m) => m.lat != null && m.lng != null);

  const positioned = plotted.map((m) => {
    const center = fix || { lat: 38.04276, lng: 114.51486 };
    const dx = (m.lng! - center.lng) * 111320 * Math.cos((center.lat * Math.PI) / 180);
    const dy = (center.lat - m.lat!) * 111000;
    const maxR = 125;
    let x = dx / 6;
    let y = dy / 6;
    const r = Math.sqrt(x * x + y * y);
    if (r > maxR) { x = (x / r) * maxR; y = (y / r) * maxR; }
    return { ...m, x, y };
  });

  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const counts = {
    aed: aeds.length, vehicle: vehicles.length, incident: incidents.length, volunteer: volunteers.filter((v) => v.duty).length
  };

  const recenter = async () => { const f = await getFix(); setFix(f); };

  return (
    <Screen
      edges={['top']}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
    >
      <View style={styles.header}>
        <BrandLockup compact />
        <Pressable style={styles.iconBtn} onPress={recenter}>
          <Ionicons name="locate" size={20} color={colors.ink} />
        </Pressable>
      </View>
      <View style={{ marginBottom: 12 }}>
        <Text style={styles.title}>守护地图</Text>
        <Text style={styles.sub}>AED、急救车与社区救护员实时分布</Text>
      </View>

      <View style={styles.chips}>
        {([['all', '全部', markers.length], ['aed', 'AED', counts.aed], ['vehicle', '急救车', counts.vehicle], ['incident', '呼救', counts.incident]] as any[]).map(([k, label, n]) => (
          <Pressable key={k} onPress={() => setFilter(k)} style={[styles.chip, filter === k && styles.chipOn]}>
            <Text style={[styles.chipText, filter === k && styles.chipTextOn]}>{label} {n}</Text>
          </Pressable>
        ))}
      </View>

      <LinearGradient colors={['#EAF7F6', '#F7FBFA', '#FFF4F5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.map}>
        {[1, 2, 3].map((i) => <View key={i} style={[styles.ring, { width: 100 + i * 78, height: 100 + i * 78, borderRadius: (100 + i * 78) / 2 }]} />)}
        <View style={styles.crossH} />
        <View style={styles.crossV} />

        <View style={styles.me}>
          <View style={styles.mePulse} />
          <View style={styles.meDot}><Ionicons name="navigate" size={12} color="#fff" /></View>
        </View>
        <Text style={styles.meLabel}>我的位置 · {fix?.source === 'gps' ? 'GPS' : '默认辖区'}</Text>

        {positioned.map((m) => {
          const meta = KIND_META[m.kind];
          return (
            <Pressable key={m.key} onPress={() => setSelected(m)} style={[styles.pin, { transform: [{ translateX: m.x }, { translateY: m.y }] }]}>
              <View style={[styles.pinBubble, { backgroundColor: meta.color }]}>
                <Ionicons name={meta.icon} size={14} color="#fff" />
              </View>
            </Pressable>
          );
        })}

        {visible.length === 0 && !loading && (
          <View style={styles.mapEmpty}>
            <Text style={{ fontSize: 12, color: colors.sub }}>本辖区暂无可显示的资源点位</Text>
          </View>
        )}
        <View style={styles.legend}>
          {Object.entries(KIND_META).slice(0, 3).map(([k, m]) => (
            <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: m.color }} />
              <Text style={{ fontSize: 8.5, color: colors.sub }}>{m.label}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      {!!selected && (
        <Card style={{ marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <View style={[styles.detailIcon, { backgroundColor: KIND_META[selected.kind].bg }]}>
              <Ionicons name={KIND_META[selected.kind].icon} size={22} color={KIND_META[selected.kind].color} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontSize: 15, fontWeight: '900' }}>{selected.name}</AppText>
              <AppText style={{ fontSize: 11, color: colors.sub, marginTop: 4 }}>
                {selected.sub}
                {selected.lat != null ? ` · ${distanceText(distanceMeters(fix || { lat: 38.04276, lng: 114.51486 }, { lat: selected.lat, lng: selected.lng! }))}` : ''}
              </AppText>
            </View>
            <Pressable onPress={() => setSelected(null)} hitSlop={10}><Ionicons name="close" size={18} color={colors.faint} /></Pressable>
          </View>
          {selected.kind === 'aed' && (
            <View style={{ flexDirection: 'row', gap: 9, marginTop: 12 }}>
              <Badge text={`电量 ${selected.raw.battery ?? '—'}%`} tone="teal" />
              <Badge text={selected.raw.status === 'available' ? '可用' : (selected.raw.status || '状态未知')} tone={selected.raw.status === 'available' ? 'green' : 'amber'} />
              {!!selected.raw.hours && <Badge text={selected.raw.hours} tone="gray" />}
            </View>
          )}
          {selected.kind === 'incident' && (
            <Pressable onPress={() => router.push(`/incident/${selected.raw.id}`)} style={styles.linkBtn}>
              <Text style={{ color: colors.primary, fontSize: 12.5, fontWeight: '800' }}>查看呼救详情</Text>
              <Ionicons name="chevron-forward" size={15} color={colors.primary} />
            </Pressable>
          )}
          {selected.kind === 'aed' && (
            <Pressable onPress={() => router.push('/aed')} style={styles.linkBtn}>
              <Text style={{ color: colors.primary, fontSize: 12.5, fontWeight: '800' }}>查看 AED 详情与巡检</Text>
              <Ionicons name="chevron-forward" size={15} color={colors.primary} />
            </Pressable>
          )}
        </Card>
      )}

      <View>
        <Text style={styles.sectionTitle}>附近资源</Text>
        {loading ? <Loading text="正在定位与加载资源" /> : visible.length === 0 ? (
          <Card><Empty icon="map-outline" title="暂无资源点位" desc="辖区内的 AED、车辆与救护员会实时显示在这里" /></Card>
        ) : visible.slice(0, 8).map((m) => {
          const meta = KIND_META[m.kind];
          return (
            <Pressable key={m.key} onPress={() => setSelected(m)} style={styles.resRow}>
              <View style={[styles.resIcon, { backgroundColor: meta.bg }]}><Ionicons name={meta.icon} size={18} color={meta.color} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, fontWeight: '800' }}>{m.name}</Text>
                <Text style={{ fontSize: 10.5, color: colors.faint, marginTop: 3 }}>{m.sub || meta.label}</Text>
              </View>
              {m.lat != null ? <Text style={{ fontSize: 10.5, color: colors.sub }}>{distanceText(distanceMeters(fix || { lat: 38.04276, lng: 114.51486 }, { lat: m.lat, lng: m.lng! }))}</Text> : <Badge text={meta.label} tone={m.tone} />}
            </Pressable>
          );
        })}
        {incidents.length > 0 && (
          <Card style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Ionicons name="alert-circle" size={19} color={colors.amber} />
            <Text style={{ flex: 1, fontSize: 12, color: colors.sub }}>附近有 {incidents.length} 起进行中的呼救，如具备救护能力可就近响应。</Text>
            <Pressable onPress={() => router.push('/volunteer')}><Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>前往</Text></Pressable>
          </Card>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4, paddingBottom: 10 },
  iconBtn: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow.card },
  title: { fontSize: 24, fontWeight: '900', letterSpacing: 1 },
  sub: { fontSize: 11.5, color: colors.faint, marginTop: 5 },
  chips: { flexDirection: 'row', gap: 7, marginBottom: 10 },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 11, color: colors.sub, fontWeight: '700' },
  chipTextOn: { color: '#fff' },
  map: { height: 330, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E1F0EE' },
  ring: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(20,156,152,0.13)' },
  crossH: { position: 'absolute', height: 1, left: 20, right: 20, backgroundColor: 'rgba(20,156,152,0.08)' },
  crossV: { position: 'absolute', width: 1, top: 20, bottom: 20, backgroundColor: 'rgba(20,156,152,0.08)' },
  me: { alignItems: 'center', justifyContent: 'center' },
  mePulse: { position: 'absolute', width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(200,16,46,0.12)' },
  meDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', ...shadow.card },
  meLabel: { position: 'absolute', bottom: 54, fontSize: 9, color: colors.primary, fontWeight: '700', backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  pin: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pinBubble: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: '#fff', ...shadow.card },
  mapEmpty: { position: 'absolute', bottom: 22, backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  legend: { position: 'absolute', left: 12, bottom: 12, flexDirection: 'row', gap: 10, backgroundColor: 'rgba(255,255,255,0.86)', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8 },
  detailIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  linkBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 11 },
  sectionTitle: { fontSize: 15.5, fontWeight: '900', marginTop: 20, marginBottom: 9 },
  resRow: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#fff', borderRadius: 14, padding: 11, marginBottom: 8, ...shadow.card },
  resIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }
});
