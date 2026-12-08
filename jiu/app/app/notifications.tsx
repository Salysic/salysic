import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Badge, Card, Empty, Loading, Screen, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { relTime } from '../lib/format';
import { colors } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Notice = {
  id: string;
  title: string;
  body?: string;
  level?: string;
  read?: boolean;
  createdAt?: string;
  entityType?: string;
  entityId?: string;
};

const levelIcon = (level?: string): IconName =>
  level === 'critical' ? 'alert' : level === 'warning' ? 'warning' : level === 'success' ? 'checkmark-circle' : 'notifications';

const levelBg = (level?: string) =>
  level === 'critical' ? colors.primarySoft : level === 'warning' ? colors.amberSoft : colors.tealSoft;

const levelColor = (level?: string) =>
  level === 'critical' ? colors.primary : level === 'warning' ? colors.amber : colors.teal;

export default function NotificationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const res = await api<{ items: Notice[]; unread: number }>('/notifications').catch(() => ({
      items: [] as Notice[],
      unread: 0,
    }));
    setItems(res.items || []);
    setUnread(res.unread || 0);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const open = async (n: Notice) => {
    if (!n.read) {
      await api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
      setItems((prev) => prev.map((it) => (it.id === n.id ? { ...it, read: true } : it)));
      setUnread((c) => Math.max(0, c - 1));
    }
    if (n.entityType === 'incident' && n.entityId) router.push(`/incident/${n.entityId}`);
  };

  const readAll = async () => {
    await api('/notifications/read-all', { method: 'POST' }).catch(() => {});
    setItems((prev) => prev.map((it) => ({ ...it, read: true })));
    setUnread(0);
  };

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
      }
    >
      <TopBar
        title="消息通知"
        subtitle={unread ? `${unread} 条未读` : '全部已读'}
        right={
          unread > 0 ? (
            <Pressable onPress={readAll} hitSlop={8}>
              <AppText style={s.readAll}>全部已读</AppText>
            </Pressable>
          ) : undefined
        }
      />

      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty icon="notifications-off-outline" title="暂无消息" desc="呼救、调度与系统通知会显示在这里" />
      ) : (
        items.map((n) => (
          <Card
            key={n.id}
            onPress={() => open(n)}
            style={[s.card, !n.read && { borderLeftWidth: 3, borderLeftColor: colors.primary }]}
          >
            <View style={s.head}>
              <View style={[s.icon, { backgroundColor: levelBg(n.level) }]}>
                <Ionicons name={levelIcon(n.level)} size={17} color={levelColor(n.level)} />
              </View>
              <AppText style={[s.title, { fontWeight: n.read ? '700' : '800' }]} numberOfLines={1}>
                {n.title}
              </AppText>
              {!n.read ? <View style={s.dot} /> : null}
              <AppText style={s.time}>{relTime(n.createdAt)}</AppText>
            </View>
            {!!n.body && <AppText style={s.body}>{n.body}</AppText>}
            {n.entityType === 'incident' ? <Badge text="查看事件详情" tone="red" style={{ marginTop: 9 }} /> : null}
          </Card>
        ))
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  readAll: { color: colors.primary, fontSize: 12, fontWeight: '800' },
  card: { padding: 13, marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 14 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
  time: { fontSize: 9.5, color: colors.faint },
  body: { fontSize: 12, color: colors.sub, lineHeight: 19, marginTop: 9 },
});
