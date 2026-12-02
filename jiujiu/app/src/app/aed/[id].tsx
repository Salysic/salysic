import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { api, errorMessage, isNetworkError, type Aed } from '../../api/client';
import { enqueue } from '../../api/queue';
import {
  BatteryBar,
  Button,
  Card,
  ConfirmDialog,
  Empty,
  KeyValue,
  Loading,
  Note,
  Pill,
  Row,
  Screen,
  SectionTitle,
} from '../../components/UI';
import { formatDateTime } from '../../format';
import {
  batteryTone,
  colors,
  fontSize,
  inspectionLabels,
  spacing,
  statusText,
  statusTone,
} from '../../theme';

const INSPECTION_ITEMS = ['device_present', 'battery_ok', 'electrode_ok', 'access_clear'];

export default function AedDetailScreen() {
  const params = useLocalSearchParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const [aed, setAed] = useState<Aed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmFault, setConfirmFault] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!id) {
        setError('缺少 AED 编号');
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      try {
        const data = await api.aed(id);
        setAed(data);
        setError(null);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const submitInspection = async (result: 'normal' | 'fault') => {
    if (!id) return;
    setConfirmFault(false);
    setBusy(true);
    try {
      await api.inspectAed(id, result, INSPECTION_ITEMS);
      await load();
      Alert.alert(
        '巡检已提交',
        result === 'normal' ? '设备状态已更新为正常。' : '已上报设备故障，等待维护处理。',
      );
    } catch (err) {
      if (isNetworkError(err)) {
        await enqueue('aed.inspection', {
          aedId: id,
          result,
          items: INSPECTION_ITEMS,
          lastCheck: new Date().toISOString(),
        });
        Alert.alert('已离线保存', '巡检记录已加入同步队列，联网后可立即同步。');
      } else {
        Alert.alert('提交失败', errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在加载 AED 信息" />
      </Screen>
    );
  }

  if (!aed) {
    return (
      <Screen>
        <Empty title="无法加载 AED" hint={error ?? '请返回重试'} />
        <Button title="重新加载" variant="secondary" onPress={() => void load()} />
      </Screen>
    );
  }

  const inspections = aed.inspections ?? [];

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(true)}>
      <Card style={styles.headerCard}>
        <Row style={styles.between}>
          <Text style={styles.title}>{aed.name}</Text>
          <Pill
            label={statusText[aed.status] ?? aed.status}
            tone={statusTone[aed.status] ?? 'muted'}
          />
        </Row>
        <Text style={styles.address}>{aed.address}</Text>
        <Text style={styles.meta}>{aed.place} · {aed.hours}</Text>
      </Card>

      <Card style={styles.infoCard}>
        <View style={styles.batteryBlock}>
          <Text style={styles.meta}>设备电量</Text>
          <BatteryBar value={aed.battery} tone={batteryTone(aed.battery)} />
        </View>
        <KeyValue label="电极片有效期" value={aed.electrodeExpiry} />
        <KeyValue label="设备管理员" value={aed.manager} />
        <KeyValue label="最近巡检" value={aed.lastInspectionAt || '暂无记录'} />
      </Card>

      <SectionTitle title="巡检上报" />
      <Note>巡检结果会同步到属地急救平台；离线时可加入同步队列。</Note>
      <Row gap={spacing.md}>
        <Button
          title="巡检正常"
          variant="success"
          disabled={busy}
          loading={busy}
          onPress={() => void submitInspection('normal')}
          style={styles.flex}
        />
        <Button
          title="报告故障"
          variant="danger"
          disabled={busy}
          onPress={() => setConfirmFault(true)}
          style={styles.flex}
        />
      </Row>

      <SectionTitle title={`巡检记录 · ${inspections.length}`} />
      {inspections.length === 0 ? (
        <Empty title="暂无巡检记录" hint="完成首次巡检后会显示在这里。" />
      ) : (
        inspections.map((inspection) => (
          <Card key={inspection.id} style={styles.inspectionCard}>
            <Row style={styles.between}>
              <Text style={styles.inspectionTitle}>{formatDateTime(inspection.at)}</Text>
              <Pill
                label={inspection.result === 'fault' ? '故障' : '正常'}
                tone={inspection.result === 'fault' ? 'red' : 'green'}
              />
            </Row>
            <Text style={styles.meta}>
              {inspection.items
                .map((item) => inspectionLabels[item] ?? item)
                .join(' · ')}
            </Text>
          </Card>
        ))
      )}

      <ConfirmDialog
        visible={confirmFault}
        title="确认上报设备故障？"
        message="上报后该 AED 将标记为故障状态，可能影响周边急救取用，请确认现场检查结果。"
        confirmLabel="上报故障"
        danger
        onCancel={() => setConfirmFault(false)}
        onConfirm={() => void submitInspection('fault')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerCard: { gap: spacing.sm },
  between: { justifyContent: 'space-between', gap: spacing.md },
  title: { color: colors.text, fontSize: fontSize.h2, fontWeight: '800', flex: 1 },
  address: { color: colors.muted, fontSize: fontSize.small },
  meta: { color: colors.faint, fontSize: fontSize.tiny },
  infoCard: { gap: spacing.sm },
  batteryBlock: { gap: spacing.sm, marginBottom: spacing.sm },
  inspectionCard: { gap: spacing.sm },
  inspectionTitle: { color: colors.text, fontSize: fontSize.small, fontWeight: '600' },
  flex: { flex: 1 },
});
