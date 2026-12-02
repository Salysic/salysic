import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { api, errorMessage, type Vehicle } from '../../api/client';
import {
  BatteryBar,
  Card,
  Empty,
  Loading,
  Note,
  Pill,
  Row,
  Screen,
} from '../../components/UI';
import {
  batteryTone,
  colors,
  fontSize,
  radius,
  spacing,
  statusText,
  statusTone,
  supplyLabels,
} from '../../theme';

export default function FleetScreen() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const result = await api.vehicles();
      setVehicles(result.items);
    } catch (err) {
      Alert.alert('车队加载失败', errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在加载车队" />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(true)}>
      <Note>车辆状态、电量与随车物资来自属地调度平台，派车指令由调度中心下发。</Note>

      {vehicles.length === 0 ? (
        <Empty title="暂无车辆数据" hint="下拉刷新或稍后重试" />
      ) : (
        vehicles.map((vehicle) => {
          const supplies = Object.entries(vehicle.supplies || {});
          return (
            <Card key={vehicle.id} style={styles.card}>
              <Row style={styles.between}>
                <View style={styles.nameBlock}>
                  <Text style={styles.name}>{vehicle.name}</Text>
                  <Text style={styles.sub}>{vehicle.place} · {vehicle.zone}</Text>
                </View>
                <Pill
                  label={statusText[vehicle.status] ?? vehicle.status}
                  tone={statusTone[vehicle.status] ?? 'muted'}
                />
              </Row>

              <Row style={styles.batteryRow}>
                <Text style={styles.meta}>电量</Text>
                <BatteryBar value={vehicle.battery} tone={batteryTone(vehicle.battery)} />
              </Row>

              {vehicle.status === 'dispatching' && vehicle.etaMinutes ? (
                <Text style={styles.eta}>预计 {vehicle.etaMinutes} 分钟到达任务点</Text>
              ) : null}

              <View style={styles.supplyRow}>
                {supplies.length === 0 ? (
                  <Text style={styles.meta}>暂无物资信息</Text>
                ) : (
                  supplies.map(([key, count]) => (
                    <View key={key} style={styles.supplyChip}>
                      <Text style={styles.supplyText}>
                        {supplyLabels[key] ?? key} × {count}
                      </Text>
                    </View>
                  ))
                )}
              </View>

              {typeof vehicle.range === 'number' ? (
                <Text style={styles.meta}>续航约 {vehicle.range} 公里</Text>
              ) : null}
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  between: { justifyContent: 'space-between', gap: spacing.md },
  nameBlock: { flex: 1, gap: 2 },
  name: { color: colors.text, fontSize: fontSize.h3, fontWeight: '700' },
  sub: { color: colors.muted, fontSize: fontSize.small },
  batteryRow: { gap: spacing.md },
  meta: { color: colors.muted, fontSize: fontSize.small },
  eta: { color: colors.blue, fontSize: fontSize.small, fontWeight: '600' },
  supplyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  supplyChip: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  supplyText: { color: colors.text, fontSize: fontSize.tiny },
});
