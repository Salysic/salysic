import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import {
  api,
  errorMessage,
  type Aed,
  type GeoPoint,
  type Vehicle,
} from '../../api/client';
import {
  BatteryBar,
  Card,
  Empty,
  Loading,
  Note,
  Pill,
  Row,
  Screen,
  SectionTitle,
} from '../../components/UI';
import {
  batteryTone,
  colors,
  fontSize,
  radius,
  spacing,
  statusText,
  statusTone,
} from '../../theme';

function pointOf(item: { location?: GeoPoint; lat?: number; lng?: number }): GeoPoint | null {
  if (item.location && typeof item.location.lat === 'number') return item.location;
  if (typeof item.lat === 'number' && typeof item.lng === 'number') {
    return { lat: item.lat, lng: item.lng };
  }
  return null;
}

type Pin = {
  key: string;
  kind: 'aed' | 'vehicle';
  id: string;
  name: string;
  point: GeoPoint;
};

const MAP_PADDING = 22;
const PIN_SIZE = 28;

export default function MapScreen() {
  const [aeds, setAeds] = useState<Aed[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mapSize, setMapSize] = useState({ width: 0, height: 320 });

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [aedRes, vehicleRes] = await Promise.all([api.aeds(), api.vehicles()]);
      setAeds(aedRes.items);
      setVehicles(vehicleRes.items);
    } catch (err) {
      Alert.alert('资源加载失败', errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const pins: Pin[] = [
    ...aeds.flatMap((aed) => {
      const point = pointOf(aed);
      return point ? [{ key: `aed-${aed.id}`, kind: 'aed' as const, id: aed.id, name: aed.name, point }] : [];
    }),
    ...vehicles.flatMap((vehicle) => {
      const point = pointOf(vehicle);
      return point
        ? [{ key: `vehicle-${vehicle.id}`, kind: 'vehicle' as const, id: vehicle.id, name: vehicle.name, point }]
        : [];
    }),
  ];

  const lats = pins.map((pin) => pin.point.lat);
  const lngs = pins.map((pin) => pin.point.lng);
  const minLat = lats.length ? Math.min(...lats) : 0;
  const maxLat = lats.length ? Math.max(...lats) : 0;
  const minLng = lngs.length ? Math.min(...lngs) : 0;
  const maxLng = lngs.length ? Math.max(...lngs) : 0;
  const spanLat = maxLat - minLat || 0.002;
  const spanLng = maxLng - minLng || 0.002;

  const onMapLayout = (event: LayoutChangeEvent) => {
    setMapSize({
      width: event.nativeEvent.layout.width,
      height: event.nativeEvent.layout.height,
    });
  };

  const positionOf = (point: GeoPoint) => {
    const usableWidth = Math.max(0, mapSize.width - MAP_PADDING * 2 - PIN_SIZE);
    const usableHeight = Math.max(0, mapSize.height - MAP_PADDING * 2 - PIN_SIZE);
    return {
      left: MAP_PADDING + ((point.lng - minLng) / spanLng) * usableWidth,
      top: MAP_PADDING + (1 - (point.lat - minLat) / spanLat) * usableHeight,
    };
  };

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在加载地图资源" />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(true)}>
      <View style={styles.mapBox} onLayout={onMapLayout}>
        <View style={[styles.gridLine, { top: '33%' }]} />
        <View style={[styles.gridLine, { top: '66%' }]} />
        <View style={[styles.gridLineVertical, { left: '33%' }]} />
        <View style={[styles.gridLineVertical, { left: '66%' }]} />

        {mapSize.width > 0
          ? pins.map((pin) => {
              const pos = positionOf(pin.point);
              const isAed = pin.kind === 'aed';
              const pinStyle = {
                position: 'absolute' as const,
                left: pos.left,
                top: pos.top,
                width: PIN_SIZE,
                height: PIN_SIZE,
              };
              const dot = (
                <View
                  style={[
                    styles.pin,
                    { backgroundColor: isAed ? colors.red : colors.blue },
                  ]}
                >
                  <Text style={styles.pinText}>{isAed ? 'A' : '车'}</Text>
                </View>
              );
              if (!isAed) {
                return (
                  <View key={pin.key} style={pinStyle}>
                    {dot}
                  </View>
                );
              }
              return (
                <Pressable
                  key={pin.key}
                  onPress={() => router.push(`/aed/${pin.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`AED 点位：${pin.name}`}
                  style={({ pressed }) => [pinStyle, { opacity: pressed ? 0.7 : 1 }]}
                >
                  {dot}
                </Pressable>
              );
            })
          : null}

        <View style={styles.mapBadge}>
          <Text style={styles.mapBadgeText}>示意图 · 非真实地图</Text>
        </View>
      </View>

      <Row gap={spacing.lg}>
        <Row gap={spacing.xs}>
          <View style={[styles.legendDot, { backgroundColor: colors.red }]} />
          <Text style={styles.legendText}>AED（可点击）</Text>
        </Row>
        <Row gap={spacing.xs}>
          <View style={[styles.legendDot, { backgroundColor: colors.blue }]} />
          <Text style={styles.legendText}>急救车辆</Text>
        </Row>
      </Row>

      <Note>未接入原生地图 SDK，点位按经纬度归一化到示意区域展示，仅用于资源方位参考。</Note>

      <SectionTitle title={`AED 设备 · ${aeds.length}`} />
      {aeds.length === 0 ? (
        <Empty title="暂无 AED 数据" hint="请稍后下拉刷新" />
      ) : (
        aeds.map((aed) => (
          <Pressable
            key={aed.id}
            onPress={() => router.push(`/aed/${aed.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`查看 ${aed.name}`}
          >
            <Card style={styles.resourceCard}>
              <Row style={styles.between}>
                <Text style={styles.resourceTitle}>{aed.name}</Text>
                <Pill
                  label={statusText[aed.status] ?? aed.status}
                  tone={statusTone[aed.status] ?? 'muted'}
                />
              </Row>
              <Text style={styles.resourceSub}>{aed.address}</Text>
              <Row style={styles.between}>
                <Text style={styles.resourceMeta}>开放时间：{aed.hours}</Text>
                <Text style={styles.resourceMeta}>电量 {aed.battery}%</Text>
              </Row>
            </Card>
          </Pressable>
        ))
      )}

      <SectionTitle title={`急救车辆 · ${vehicles.length}`} />
      {vehicles.length === 0 ? (
        <Empty title="暂无车辆数据" hint="请稍后下拉刷新" />
      ) : (
        vehicles.map((vehicle) => (
          <Card key={vehicle.id}>
            <Row style={styles.between}>
              <Text style={styles.resourceTitle}>{vehicle.name}</Text>
              <Pill
                label={statusText[vehicle.status] ?? vehicle.status}
                tone={statusTone[vehicle.status] ?? 'muted'}
              />
            </Row>
            <Text style={styles.resourceSub}>{vehicle.place} · {vehicle.zone}</Text>
            <BatteryBar value={vehicle.battery} tone={batteryTone(vehicle.battery)} />
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  mapBox: {
    height: 320,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
    position: 'relative',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  gridLineVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  pin: {
    width: PIN_SIZE,
    height: PIN_SIZE,
    borderRadius: PIN_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  pinText: { color: colors.white, fontSize: 11, fontWeight: '800' },
  mapBadge: {
    position: 'absolute',
    left: spacing.md,
    top: spacing.md,
    backgroundColor: 'rgba(11,14,20,0.78)',
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  mapBadgeText: { color: colors.muted, fontSize: fontSize.tiny },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: colors.muted, fontSize: fontSize.tiny },
  resourceCard: { gap: spacing.sm },
  resourceTitle: { color: colors.text, fontSize: fontSize.body, fontWeight: '600', flex: 1 },
  resourceSub: { color: colors.muted, fontSize: fontSize.small },
  resourceMeta: { color: colors.faint, fontSize: fontSize.tiny },
  between: { justifyContent: 'space-between' },
});
