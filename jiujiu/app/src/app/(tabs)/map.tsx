import React, { useEffect, useState } from 'react';
import { View, Pressable, StyleSheet, Dimensions } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../auth/AuthContext';
import { api, Vehicle, Aed } from '../../api/client';
import { Screen, Card, Row, Txt, Badge, Spinner, EmptyState } from '../../components/UI';
import { palette, spacing } from '../../theme';
import { statusLabel } from '../../format';

const { width } = Dimensions.get('window');
const MAP_H = 320;
const PAD = 24;

interface Pt {
  id: string;
  kind: 'vehicle' | 'aed';
  lat: number;
  lng: number;
  label: string;
  status: string;
}

export default function MapScreen() {
  const { care } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [aeds, setAeds] = useState<Aed[]>([]);
  const [loading, setLoading] = useState(true);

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
  }, []);

  const pts: Pt[] = [
    ...vehicles.map((v) => ({ id: v.id, kind: 'vehicle' as const, lat: v.location.lat, lng: v.location.lng, label: v.name, status: v.status })),
    ...aeds.map((a) => ({ id: a.id, kind: 'aed' as const, lat: a.location.lat, lng: a.location.lng, label: a.name, status: a.status }))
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
  const usableW = width - PAD * 2;
  const usableH = MAP_H - PAD * 2;

  const xy = (p: Pt) => ({
    x: PAD + ((p.lng - minLng) / spanLng) * usableW,
    y: PAD + (1 - (p.lat - minLat) / spanLat) * usableH
  });

  return (
    <Screen care={care}>
      <Card>
        <Row>
          <Txt variant="h2">资源地图</Txt>
          <Txt variant="caption" style={{ color: palette.primary }} onPress={load}>
            刷新
          </Txt>
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2, marginBottom: spacing.sm }}>
          示意图（坐标归一化）· 点击标记查看详情
        </Txt>

        <View style={styles.map}>
          <View style={styles.grid} />
          {loading ? (
            <Spinner />
          ) : pts.length === 0 ? (
            <EmptyState title="暂无资源点位" />
          ) : (
            pts.map((p) => {
              const { x, y } = xy(p);
              const isVeh = p.kind === 'vehicle';
              return (
                <Pressable
                  key={p.kind + p.id}
                  onPress={() =>
                    isVeh ? router.push('/fleet') : router.push('/aed/' + p.id)
                  }
                  style={[styles.marker, { left: x - 14, top: y - 14, backgroundColor: isVeh ? palette.primary : palette.success }]}
                >
                  <Txt style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>{isVeh ? '🚑' : '❤️'}</Txt>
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
    backgroundColor: '#EAF2FB',
    borderRadius: 12,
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
    borderColor: '#CFE0F5'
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
