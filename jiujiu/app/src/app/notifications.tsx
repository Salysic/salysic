import React, { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { api, showApiError, NotificationItem } from '../api/client';
import { Screen, Card, Row, Txt, Badge, Button, Spinner, EmptyState } from '../components/UI';
import { palette, spacing } from '../theme';
import { relativeTime } from '../format';
import { useAuth } from '../auth/AuthContext';

const TONE: Record<string, 'danger' | 'warning' | 'success' | 'primary' | 'muted'> = {
  critical: 'danger', warning: 'warning', success: 'success', info: 'primary'
};

export default function Notifications() {
  const { care } = useAuth();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const d = await api.notifications();
      setItems(d.items);
      setUnread(d.unread);
    } catch {
      setItems([]);
    }
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const readAll = async () => {
    setBusy(true);
    try {
      await api.notificationsReadAll();
      await load();
    } catch (e) {
      showApiError(e, '操作失败');
    } finally {
      setBusy(false);
    }
  };

  const open = async (n: NotificationItem) => {
    if (!n.read) {
      try { await api.notificationRead(n.id); } catch { /* 已读失败不阻塞 */ }
      setItems((prev) => (prev ? prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)) : prev));
      setUnread((v) => Math.max(0, v - 1));
    }
    if (n.entityType === 'incident' && n.entityId) router.push('/incident/' + n.entityId);
  };

  return (
    <Screen care={care}>
      <Row style={{ marginBottom: spacing.md }}>
        <View>
          <Txt variant="h1">通知中心</Txt>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
            {unread > 0 ? `${unread} 条未读` : '暂无未读通知'}
          </Txt>
        </View>
        <Button title="全部已读" variant="outline" onPress={readAll} loading={busy} disabled={!unread} />
      </Row>

      {items === null ? (
        <Spinner label="加载中…" />
      ) : items.length === 0 ? (
        <EmptyState title="暂无通知" hint="急救派车、任务与审核结果会在这里提醒你" />
      ) : (
        items.map((n) => (
          <Pressable key={n.id} onPress={() => open(n)}>
            <Card style={n.read ? { opacity: 0.72 } : undefined}>
              <Row>
                <Txt variant="bold" numberOfLines={1} style={{ flex: 1 }}>
                  {n.read ? '' : '● '}{n.title}
                </Txt>
                <Badge label={n.level === 'critical' ? '紧急' : n.level === 'warning' ? '预警' : n.level === 'success' ? '完成' : '通知'} tone={TONE[n.level] || 'primary'} />
              </Row>
              {!!n.body && (
                <Txt variant="muted" style={{ marginTop: spacing.xs }}>
                  {n.body}
                </Txt>
              )}
              <Row style={{ marginTop: spacing.sm }}>
                <Txt variant="caption" style={{ color: palette.muted }}>{relativeTime(n.createdAt)}</Txt>
                {n.entityType === 'incident' && <Txt variant="caption" style={{ color: palette.primary }}>查看事件 ›</Txt>}
              </Row>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
