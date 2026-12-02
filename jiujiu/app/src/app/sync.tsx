import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';

import { errorMessage } from '../api/client';
import {
  flushQueue,
  getQueue,
  queueTypeLabels,
  subscribeQueue,
  type FlushSummary,
  type QueueOp,
} from '../api/queue';
import {
  Button,
  Card,
  Empty,
  Loading,
  Note,
  Pill,
  Row,
  Screen,
  SectionTitle,
} from '../components/UI';
import { formatDateTime } from '../format';
import { colors, fontSize, spacing } from '../theme';

function describeOp(op: QueueOp): string {
  if (op.type === 'aed.inspection') return `AED：${String(op.payload.aedId ?? '')}`;
  if (op.type === 'volunteer.task.accepted') return `任务：${String(op.payload.taskId ?? '')}`;
  if (op.type === 'volunteer.task.completed') {
    return `任务：${String(op.payload.taskId ?? '')} · ${String(op.payload.hours ?? '')} 小时`;
  }
  if (op.type === 'consent.accepted') return `协议版本：${String(op.payload.version ?? '')}`;
  return op.type;
}

export default function SyncScreen() {
  const [ops, setOps] = useState<QueueOp[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [summary, setSummary] = useState<FlushSummary | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void getQueue().then((list) => {
        if (active) {
          setOps(list);
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }, []),
  );

  useEffect(() => subscribeQueue((list) => setOps(list)), []);

  const syncNow = async () => {
    setSyncing(true);
    try {
      const result = await flushQueue();
      setSummary(result);
      setOps(await getQueue());
      Alert.alert(
        '同步完成',
        `提交 ${result.sent} 条，成功 ${result.applied} 条，冲突 ${result.conflict} 条，失败 ${result.rejected} 条。`,
      );
    } catch (err) {
      Alert.alert('同步失败', errorMessage(err));
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在读取待同步记录" />
      </Screen>
    );
  }

  return (
    <Screen>
      <Card style={styles.countCard}>
        <Text style={styles.countLabel}>待同步记录</Text>
        <Text style={styles.countValue}>{ops.length}</Text>
        <Text style={styles.countHint}>仅离线操作会进入队列，紧急呼救不会排队。</Text>
      </Card>

      {summary ? (
        <Card style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>上次同步结果</Text>
          <Row style={styles.summaryRow}>
            <Text style={styles.summaryText}>成功 {summary.applied}</Text>
            <Text style={styles.summaryText}>冲突 {summary.conflict}</Text>
            <Text style={styles.summaryText}>失败 {summary.rejected}</Text>
            <Text style={styles.summaryText}>剩余 {summary.remaining}</Text>
          </Row>
        </Card>
      ) : null}

      <Button
        title={ops.length === 0 ? '暂无可同步记录' : '立即同步'}
        onPress={() => void syncNow()}
        disabled={ops.length === 0 || syncing}
        loading={syncing}
      />

      <Note tone="amber">
        紧急呼救必须实时提交，断网时不会加入离线队列；请恢复网络后重新呼救或直接拨打 120。
      </Note>

      <SectionTitle title="队列明细" />
      {ops.length === 0 ? (
        <Empty title="队列为空" hint="离线接单、完成任务、AED 巡检与协议授权会自动进入这里。" />
      ) : (
        ops.map((op) => (
          <Card key={op.id} style={styles.opCard}>
            <Row style={styles.between}>
              <Text style={styles.opTitle}>{queueTypeLabels[op.type] ?? op.type}</Text>
              <Pill label="待同步" tone="amber" />
            </Row>
            <Text style={styles.opDetail}>{describeOp(op)}</Text>
            <Text style={styles.opTime}>{formatDateTime(op.createdAt)}</Text>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  countCard: { alignItems: 'center', gap: spacing.xs },
  countLabel: { color: colors.muted, fontSize: fontSize.small },
  countValue: { color: colors.text, fontSize: 40, fontWeight: '800' },
  countHint: { color: colors.faint, fontSize: fontSize.tiny, textAlign: 'center' },
  summaryCard: { gap: spacing.sm },
  summaryTitle: { color: colors.text, fontSize: fontSize.body, fontWeight: '600' },
  summaryRow: { gap: spacing.lg, flexWrap: 'wrap' },
  summaryText: { color: colors.muted, fontSize: fontSize.small },
  opCard: { gap: spacing.xs },
  between: { justifyContent: 'space-between', gap: spacing.md },
  opTitle: { color: colors.text, fontSize: fontSize.body, fontWeight: '600', flex: 1 },
  opDetail: { color: colors.muted, fontSize: fontSize.small },
  opTime: { color: colors.faint, fontSize: fontSize.tiny },
});
