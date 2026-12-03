import React, { useEffect, useState } from 'react';
import { View, Pressable, Alert } from 'react-native';
import { useAuth, useIsAdmin } from '../../auth/AuthContext';
import { api, showApiError, Vehicle } from '../../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner, EmptyState } from '../../components/UI';
import { palette, spacing } from '../../theme';
import { statusLabel, relativeTime } from '../../format';

function batteryTone(b: number) {
  return b > 50 ? 'success' : b > 20 ? 'warning' : 'danger';
}

export default function Fleet() {
  const { care } = useAuth();
  const isAdmin = useIsAdmin();
  const [items, setItems] = useState<Vehicle[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    try {
      const d = await api.vehicles();
      setItems(d.items);
    } catch {
      setItems([]);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const sendCommand = async (v: Vehicle, command: string) => {
    Alert.alert('发送车命令', `确认向 ${v.name} 下发「${command === 'recall' ? '召回' : command === 'charge' ? '充电' : '派车'}」命令？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '确认',
        onPress: async () => {
          setBusy(v.id);
          try {
            await api.vehicleCommand(v.id, command);
            load();
          } catch (e) {
            showApiError(e);
          } finally {
            setBusy(null);
          }
        }
      }
    ]);
  };

  return (
    <Screen care={care} style={{ paddingBottom: 110 }}>
      <Card>
        <Row>
          <Txt variant="h2">救护车队</Txt>
          <Txt variant="caption" style={{ color: palette.primary }} onPress={load}>
            刷新
          </Txt>
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          共 {items?.length ?? 0} 辆车{isAdmin ? ' · 可下发调度命令' : ''}
        </Txt>
      </Card>

      {items === null ? (
        <Spinner label="加载车辆…" />
      ) : items.length === 0 ? (
        <EmptyState title="暂无车辆" />
      ) : (
        items.map((v) => (
          <Card key={v.id}>
            <Row>
              <Txt variant="bold">{v.name}</Txt>
              <Badge label={statusLabel(v.status)} tone={v.status === 'online' || v.status === 'patrol' ? 'success' : v.status === 'offline' ? 'muted' : 'primary'} />
            </Row>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: 4 }}>
              {v.place} · {v.model}
            </Txt>
            <Row style={{ marginTop: spacing.sm }}>
              <Badge label={`电量 ${v.battery}%`} tone={batteryTone(v.battery)} />
              {v.etaMinutes != null && <Badge label={`ETA ${v.etaMinutes} 分`} tone="primary" />}
            </Row>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
              续航 {v.range}km · 责任区 {v.zone} · 更新于 {relativeTime(v.updatedAt)}
            </Txt>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
              物资：{Object.keys(v.supplies).length ? Object.entries(v.supplies).map(([k, n]) => `${k}×${n}`).join('，') : '—'}
            </Txt>
            {isAdmin && (
              <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
                <Button title="召回" variant="outline" style={{ flex: 1, marginRight: spacing.sm }} loading={busy === v.id} onPress={() => sendCommand(v, 'recall')} />
                <Button title="派车" variant="outline" style={{ flex: 1, marginRight: spacing.sm }} loading={busy === v.id} onPress={() => sendCommand(v, 'dispatch')} />
                <Button title="充电" variant="ghost" style={{ flex: 1 }} loading={busy === v.id} onPress={() => sendCommand(v, 'charge')} />
              </View>
            )}
          </Card>
        ))
      )}
    </Screen>
  );
}
