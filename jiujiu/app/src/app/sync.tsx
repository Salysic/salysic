import React, { useCallback, useEffect, useState } from 'react';
import { View, Alert } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { loadOutbox, flushOutbox, clearOutbox, OutboxOp } from '../api/queue';
import { Screen, Card, Row, Txt, Button, Spinner, EmptyState } from '../components/UI';
import { palette, spacing } from '../theme';
import { relativeTime } from '../format';

export default function SyncCenter() {
  const { care } = useAuth();
  const [ops, setOps] = useState<OutboxOp[] | null>(null);
  const [flushing, setFlushing] = useState(false);

  const load = useCallback(async () => {
    const o = await loadOutbox();
    setOps(o);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const flush = async () => {
    setFlushing(true);
    try {
      const r = await flushOutbox();
      await load();
      Alert.alert('同步完成', `成功 ${r.applied} 项，失败 ${r.failed} 项。`);
    } finally {
      setFlushing(false);
    }
  };

  const clearAll = () => {
    Alert.alert('清空队列', '确认清空所有待同步操作？此操作不可恢复。', [
      { text: '取消', style: 'cancel' },
      { text: '清空', style: 'destructive', onPress: async () => { await clearOutbox(); await load(); } }
    ]);
  };

  const count = ops?.length ?? 0;

  return (
    <Screen care={care}>
      <Card>
        <Txt variant="h2">同步中心</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          离线时操作会暂存本地，联网后一键同步到服务端
        </Txt>
        <Row style={{ marginTop: spacing.md }}>
          <Txt variant="bold">待同步</Txt>
          <Txt variant="h2" style={{ color: count > 0 ? palette.danger : palette.success }}>
            {count}
          </Txt>
        </Row>
      </Card>

      <View style={{ flexDirection: 'row', marginBottom: spacing.md }}>
        <Button title={flushing ? '同步中…' : '立即同步'} style={{ flex: 1, marginRight: spacing.sm }} onPress={flush} loading={flushing} disabled={count === 0} />
        <Button title="清空" variant="ghost" style={{ flex: 1 }} onPress={clearAll} disabled={count === 0} />
      </View>

      {ops === null ? (
        <Spinner label="加载队列…" />
      ) : ops.length === 0 ? (
        <EmptyState title="队列为空" hint="所有操作已同步，无需处理" />
      ) : (
        ops.map((o) => (
          <Card key={o.id}>
            <Row>
              <Txt variant="bold">{o.type}</Txt>
              <Txt variant="caption" style={{ color: palette.muted }}>{relativeTime(new Date(o.createdAt).toISOString())}</Txt>
            </Row>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.xs }} numberOfLines={2}>
              {JSON.stringify(o.payload)}
            </Txt>
          </Card>
        ))
      )}
    </Screen>
  );
}
