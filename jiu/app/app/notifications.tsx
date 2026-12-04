import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, AppText, Badge, Btn, Card, Empty, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { relTime } from '@/lib/format';
import { colors } from '@/theme';

type N = { id: string; title: string; body: string; level: string; type: string; entityType?: string; entityId?: string; read: boolean; createdAt: string };

export default function Notifications() {
  const router = useRouter();
  const [items, setItems] = useState<N[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const d = await api<{ items: N[]; unread: number }>('/notifications').catch(() => ({ items: [], unread: 0 }));
    setItems(d.items || []); setUnread(d.unread || 0); setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const open = async (n: N) => {
    if (!n.read) {
      await api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => { });
      setItems((list) => list.map((x) => x.id === n.id ? { ...x, read: true } : x));
      setUnread((u) => Math.max(0, u - 1));
    }
    if (n.entityType === 'incident' && n.entityId) router.push(`/incident/${n.entityId}`);
  };

  const readAll = async () => {
    await api('/notifications/read-all', { method: 'POST' }).catch(() => { });
    setItems((list) => list.map((x) => ({ ...x, read: true })));
    setUnread(0);
  };

  return (
    <Screen>
      <TopBar title="消息通知" subtitle={unread ? `${unread} 条未读` : '全部已读'}
        right={unread > 0 ? <Pressable onPress={readAll}><Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>全部已读</Text></Pressable> : undefined} />
      {loading ? <Loading /> : items.length === 0 ? <Empty icon="notifications-off-outline" title="暂无消息" desc="呼救、调度与系统通知会显示在这里" /> : items.map((n) => (
        <Pressable key={n.id} onPress={() => open(n)} style={{ marginBottom: 9 }}>
          <Card style={!n.read ? { borderLeftWidth: 3, borderLeftColor: colors.primary, padding: 13 } : { padding: 13 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.icon, { backgroundColor: n.level === 'critical' ? colors.primarySoft : n.level === 'warning' ? colors.amberSoft : colors.tealSoft }]}>
                <Ionicons name={n.level === 'critical' ? 'alert' : n.level === 'warning' ? 'warning' : n.level === 'success' ? 'checkmark-circle' : 'notifications'}
                  size={17} color={n.level === 'critical' ? colors.primary : n.level === 'warning' ? colors.amber : colors.teal} />
              </View>
              <AppText style={{ flex: 1, fontSize: 14, fontWeight: n.read ? '700' : '900' }}>{n.title}</AppText>
              {!n.read && <View style={styles.dot} />}
              <Text style={{ fontSize: 9.5, color: colors.faint }}>{relTime(n.createdAt)}</Text>
            </View>
            <AppText style={{ fontSize: 12, color: colors.sub, lineHeight: 19, marginTop: 9 }}>{n.body}</AppText>
            {n.entityType === 'incident' && <Badge text="查看事件详情" tone="red" style={{ marginTop: 9 }} />}
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { padding: 13 },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary }
});
