import React, { useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, Dimensions, Linking } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { useAuth } from '../../auth/AuthContext';
import { api, Vehicle, Aed } from '../../api/client';
import { Screen, Card, Row, Txt, Badge, Spinner, EmptyState } from '../../components/UI';
import { Icon } from '../../components/Icons';
import { palette, spacing } from '../../theme';
import { statusLabel } from '../../format';

const { width } = Dimensions.get('window');
const MAP_H = 300;
const PAD = 24;

interface Pt {
  id: string;
  kind: 'vehicle' | 'aed';
  lat: number;
  lng: number;
  label: string;
  status: string;
}

function valid(lat: number | null | undefined, lng: number | null | undefined): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && !(Math.abs(lat as number) < 1e-6 && Math.abs(lng as number) < 1e-6);
}

function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function navigate(a: Aed) {
  const url = `https://uri.amap.com/marker?position=${a.location.lng},${a.location.lat}&name=${encodeURIComponent(a.name)}&src=jiujiu&coordinate=gaode`;
  Linking.openURL(url).catch(() => {});
}

export default function MapScreen() {
  const { care } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [aeds, setAeds] = useState<Aed[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapW, setMapW] = useState(0);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [v, a] = await Promise.all([api.vehicles(), api.aeds()]);
      setVehicles(v.items);
      setAeds(a.items);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        const loc = await Location.getCurrentPositionAsync({});
        setHere({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      } catch {
        /* 定位失败时仅按辖区展示 */
      }
    })();
  }, []);

  const pts: Pt[] = [
    ...vehicles
      .filter((v) => valid(v.location?.lat, v.location?.lng))
      .map((v) => ({ id: v.id, kind: 'vehicle' as const, lat: v.location.lat, lng: v.location.lng, label: v.name, status: v.status })),
    ...aeds
      .filter((a) => valid(a.location?.lat, a.location?.lng))
      .map((a) => ({ id: a.id, kind: 'aed' as const, lat: a.location.lat, lng: a.location.lng, label: a.name, status: a.status }))
  ];

  let minLat = Infinity,
    maxLat = -Infinity,
    minLng = Infinity,
    maxLng = -Infinity;
  pts.forEach((p) => {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  });
  const spanLat = Math.max(maxLat - minLat, 0.0001);
  const spanLng = Math.max(maxLng - minLng, 0.0001);
  const usableW = Math.max(0, (mapW || width - 64) - PAD * 2);
  const usableH = MAP_H - PAD * 2;

  const xy = (p: Pt) => ({
    x: PAD + ((p.lng - minLng) / spanLng) * usableW,
    y: PAD + (1 - (p.lat - minLat) / spanLat) * usableH
  });

  const aedList = [...aeds].sort((a, b) => {
    if (!here) return a.name.localeCompare(b.name, 'zh');
    const av = valid(a.location?.lat, a.location?.lng) ? distanceKm(here.lat, here.lng, a.location.lat, a.location.lng) : Infinity;
    const bv = valid(b.location?.lat, b.location?.lng) ? distanceKm(here.lat, here.lng, b.location.lat, b.location.lng) : Infinity;
    return av - bv;
  });

  return (
    <Screen care={care} style={{ paddingBottom: 110 }}>
      <Card>
        <Row>
          <Txt variant="h2">资源地图</Txt>
          <Txt variant="caption" style={{ color: palette.primary }} onPress={load}>
            刷新
          </Txt>
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2, marginBottom: spacing.sm }}>
          真实坐标点位分布（示意图）· {here ? '已定位，AED 按距离排序' : '开启定位可按距离排序'}
        </Txt>

        <View style={styles.map} onLayout={(e) => setMapW(e.nativeEvent.layout.width)}>
          <View style={styles.grid} />
          {loading ? (
            <Spinner />
          ) : pts.length === 0 ? (
            <EmptyState title="暂无有效坐标点位" hint="管理员补录坐标后将在此显示" />
          ) : (
            pts.map((p) => {
              const { x, y } = xy(p);
              const isVeh = p.kind === 'vehicle';
              return (
                <Pressable
                  key={p.kind + p.id}
                  onPress={() => (isVeh ? router.push('/fleet') : router.push('/aed/' + p.id))}
                  style={[styles.marker, { left: x - 14, top: y - 14, backgroundColor: isVeh ? palette.primary : palette.success }]}
                >
                  <Icon name={isVeh ? 'van' : 'heart'} size={15} color="#FFFFFF" strokeWidth={2.2} />
                </Pressable>
              );
            })
          )}
        </View>
        <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
          <View style={[styles.dot, { backgroundColor: palette.primary }]} />
          <Txt variant="caption" style={{ color: palette.muted, marginRight: spacing.lg }}>
            救护车
          </Txt>
          <View style={[styles.dot, { backgroundColor: palette.success }]} />
          <Txt variant="caption" style={{ color: palette.muted }}>
            AED
          </Txt>
        </View>
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          AED 点位（{aeds.length}）{here ? ' · 就近排序' : ''}
        </Txt>
        {aeds.length === 0 ? (
          <EmptyState title="暂无 AED" />
        ) : (
          aedList.map((a) => {
            const hasCoord = valid(a.location?.lat, a.location?.lng);
            const km = here && hasCoord ? distanceKm(here.lat, here.lng, a.location.lat, a.location.lng) : null;
            return (
              <Pressable key={a.id} onPress={() => router.push('/aed/' + a.id)} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: palette.border }}>
                <Row>
                  <Txt variant="bold" style={{ flex: 1 }} numberOfLines={1}>{a.name}</Txt>
                  <Badge label={statusLabel(a.status)} tone={a.status === 'normal' ? 'success' : a.status === 'fault' ? 'danger' : 'warning'} />
                </Row>
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                  {a.place} · {a.address || '—'}
                </Txt>
                <Row style={{ marginTop: spacing.xs }}>
                  <Txt variant="caption" style={{ color: palette.muted }}>
                    {km != null ? `距离约 ${km.toFixed(2)} km` : hasCoord ? '坐标已登记' : '坐标待补录'}
                  </Txt>
                  {hasCoord && (
                    <Txt variant="caption" style={{ color: palette.primary }} onPress={() => navigate(a)}>
                      一键导航 ›
                    </Txt>
                  )}
                </Row>
              </Pressable>
            );
          })
        )}
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          车辆列表（{vehicles.length}）
        </Txt>
        {vehicles.map((v) => (
          <Pressable key={v.id} onPress={() => router.push('/fleet')} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: palette.border }}>
            <Row>
              <Txt variant="bold">{v.name}</Txt>
              <Badge label={statusLabel(v.status)} tone={v.status === 'online' || v.status === 'patrol' ? 'success' : v.status === 'offline' ? 'muted' : 'primary'} />
            </Row>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
              {v.place} · 电量 {v.battery}% · 续航 {v.range}km
            </Txt>
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  map: {
    width: '100%',
    height: MAP_H,
    backgroundColor: '#F7F8FA',
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative'
  },
  grid: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: '#E6E8EE'
  },
  marker: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
    elevation: 4
  },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 4, alignSelf: 'center' }
});
