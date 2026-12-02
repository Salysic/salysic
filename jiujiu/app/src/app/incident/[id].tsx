import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { api, errorMessage, type Incident } from '../../api/client';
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
  radius,
  spacing,
  statusText,
  statusTone,
  supplyLabels,
} from '../../theme';

const timelineLabels: Record<string, string> = {
  created: '呼救已提交',
  dispatched: '急救车已派出',
  enroute: '车辆前往中',
  arrived: '急救力量到达',
  cancelled: '呼救已取消',
  closed: '事件已结束',
};

export default function IncidentScreen() {
  const params = useLocalSearchParams();
  const id = typeof params.id === 'string' ? params.id : '';
  const [incident, setIncident] = useState<Incident | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      setError('缺少事件编号');
      return;
    }
    let active = true;
    const fetchOnce = async () => {
      try {
        const data = await api.incident(id);
        if (active) {
          setIncident(data);
          setError(null);
          setUpdatedAt(new Date().toISOString());
        }
      } catch (err) {
        if (active) setError(errorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchOnce();
    const timer = setInterval(async () => {
      try {
        const data = await api.incident(id);
        if (active) {
          setIncident(data);
          setUpdatedAt(new Date().toISOString());
        }
      } catch {
        // 轮询失败保持上一次状态，等待下一次刷新
      }
    }, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id]);

  const cancel = async () => {
    setConfirmVisible(false);
    setCancelling(true);
    try {
      const data = await api.cancelIncident(id, 'user_cancelled');
      setIncident(data);
      setUpdatedAt(new Date().toISOString());
    } catch (err) {
      Alert.alert('取消失败', errorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在获取事件状态" />
      </Screen>
    );
  }

  if (!incident) {
    return (
      <Screen>
        <Empty title="无法加载事件" hint={error ?? '请返回重试'} />
        <Button title="重新加载" onPress={() => router.replace(`/incident/${id}`)} />
      </Screen>
    );
  }

  const dispatch = incident.dispatch;
  const canCancel = !['closed', 'cancelled'].includes(incident.status);
  const lastIndex = incident.timeline.length - 1;

  return (
    <Screen>
      <Card style={styles.headerCard}>
        <Row style={styles.between}>
          <View style={styles.titleBlock}>
            <Text style={styles.publicNo}>{incident.publicNo}</Text>
            <Text style={styles.place}>{incident.place}</Text>
          </View>
          <Pill
            label={statusText[incident.status] ?? incident.status}
            tone={statusTone[incident.status] ?? 'muted'}
          />
        </Row>
        <Text style={styles.timeText}>呼救时间：{formatDateTime(incident.createdAt)}</Text>
        {updatedAt ? (
          <Text style={styles.refreshText}>
            每 3 秒自动刷新 · 最近更新 {formatDateTime(updatedAt)}
          </Text>
        ) : null}
      </Card>

      <Card style={styles.etaCard}>
        {dispatch ? (
          <>
            <Row style={styles.between}>
              <View>
                <Text style={styles.etaLabel}>预计到达</Text>
                <Text style={styles.etaValue}>
                  {dispatch.etaMinutes ?? '--'} 分钟
                </Text>
              </View>
              <Pill
                label={statusText[dispatch.status ?? incident.status] ?? '已派出'}
                tone="blue"
              />
            </Row>

            {dispatch.vehicle ? (
              <View style={styles.vehicleBlock}>
                <Text style={styles.vehicleName}>{dispatch.vehicle.name}</Text>
                <BatteryBar
                  value={dispatch.vehicle.battery}
                  tone={batteryTone(dispatch.vehicle.battery)}
                />
                <View style={styles.supplyRow}>
                  {Object.entries(dispatch.vehicle.supplies || {}).map(([key, count]) => (
                    <View key={key} style={styles.supplyChip}>
                      <Text style={styles.supplyText}>
                        {supplyLabels[key] ?? key} × {count}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : (
              <Note>暂无车辆信息，调度中心正在协调资源。</Note>
            )}

            <KeyValue
              label="随车志愿者"
              value={
                dispatch.volunteer
                  ? `${dispatch.volunteer.name} · ${dispatch.volunteer.level}`
                  : '暂未匹配'
              }
            />
          </>
        ) : (
          <Note tone="amber">正在为你匹配附近的急救车辆与志愿者，请保持电话畅通。</Note>
        )}
      </Card>

      <Button
        title="视频连线急救指导（模拟）"
        variant="secondary"
        onPress={() => router.push(`/guide/${incident.id}`)}
        accessibilityHint="打开模拟急救步骤指导"
      />
      <Note>模拟功能：不会发起真实视频通话，仅提供本地急救步骤提示。</Note>

      <SectionTitle title="处置时间线" />
      <Card>
        {incident.timeline.length === 0 ? (
          <Text style={styles.meta}>暂无时间线记录</Text>
        ) : (
          incident.timeline.map((entry, index) => (
            <View key={`${entry.seq}-${entry.type}`} style={styles.timelineItem}>
              <View style={styles.rail}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: index === lastIndex ? colors.red : colors.faint },
                  ]}
                />
                {index < lastIndex ? <View style={styles.line} /> : null}
              </View>
              <View style={styles.timelineBody}>
                <Text style={styles.timelineTitle}>
                  {timelineLabels[entry.type] ?? entry.type}
                </Text>
                <Text style={styles.timelineTime}>{formatDateTime(entry.at)}</Text>
              </View>
            </View>
          ))
        )}
      </Card>

      {canCancel ? (
        <Button
          title="取消本次呼救"
          variant="danger"
          onPress={() => setConfirmVisible(true)}
          loading={cancelling}
          disabled={cancelling}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmVisible}
        title="确认取消呼救？"
        message="取消后将停止派车与志愿者响应。如现场情况仍在恶化，建议立即重新呼救并直接拨打 120。"
        confirmLabel="确认取消"
        cancelLabel="保持呼救"
        danger
        onCancel={() => setConfirmVisible(false)}
        onConfirm={() => void cancel()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerCard: { gap: spacing.sm },
  between: { justifyContent: 'space-between', gap: spacing.md },
  titleBlock: { flex: 1, gap: 2 },
  publicNo: { color: colors.text, fontSize: fontSize.h2, fontWeight: '800' },
  place: { color: colors.muted, fontSize: fontSize.small },
  timeText: { color: colors.muted, fontSize: fontSize.small },
  refreshText: { color: colors.faint, fontSize: fontSize.tiny },
  etaCard: { gap: spacing.md },
  etaLabel: { color: colors.muted, fontSize: fontSize.small },
  etaValue: { color: colors.text, fontSize: 30, fontWeight: '800' },
  vehicleBlock: { gap: spacing.sm },
  vehicleName: { color: colors.text, fontSize: fontSize.body, fontWeight: '600' },
  supplyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  supplyChip: {
    backgroundColor: colors.cardAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  supplyText: { color: colors.muted, fontSize: fontSize.tiny },
  meta: { color: colors.muted, fontSize: fontSize.small },
  timelineItem: { flexDirection: 'row', gap: spacing.md, minHeight: 46 },
  rail: { alignItems: 'center', width: 12 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
  line: { flex: 1, width: 1, backgroundColor: colors.border, marginTop: 4 },
  timelineBody: { flex: 1, paddingBottom: spacing.md },
  timelineTitle: { color: colors.text, fontSize: fontSize.small, fontWeight: '600' },
  timelineTime: { color: colors.faint, fontSize: fontSize.tiny, marginTop: 2 },
});
