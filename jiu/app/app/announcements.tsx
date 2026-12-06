import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { AppText, Badge, Btn, Card, Empty, Loading, Screen, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { relTime } from '../lib/format';
import { colors } from '../theme';

type Announcement = {
  id: string;
  title: string;
  body?: string;
  createdAt?: string;
  pinned?: boolean;
};

function errMsg(e: unknown) {
  return e instanceof Error && e.message ? e.message : '加载失败，请稍后重试';
}

export default function AnnouncementsScreen() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api<{ items?: Announcement[] }>('/announcements');
      setItems(data.items || []);
      setError('');
    } catch (e) {
      setError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar title="社区公告" subtitle="辖区通知与急救动态" />

      {loading ? (
        <Loading />
      ) : error ? (
        <Empty
          icon="cloud-offline-outline"
          title="公告加载失败"
          desc={error}
          action={<Btn small label="重新加载" variant="soft" icon="refresh" onPress={onRefresh} />}
        />
      ) : items.length === 0 ? (
        <Empty icon="megaphone-outline" title="暂无公告" desc="辖区发布公告后会显示在这里" />
      ) : (
        items.map((item) => (
          <Card key={item.id} style={{ marginBottom: 10 }}>
            <View style={s.head}>
              {!!item.pinned && <Badge text="置顶" tone="red" />}
              <AppText style={s.title}>{item.title}</AppText>
              <AppText style={s.time}>{relTime(item.createdAt)}</AppText>
            </View>
            {!!item.body && <AppText style={s.body}>{item.body}</AppText>}
          </Card>
        ))
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  title: { flex: 1, fontSize: 14.5, fontWeight: '800', lineHeight: 20 },
  time: { fontSize: 10.5, color: colors.faint },
  body: { fontSize: 12.5, color: colors.sub, lineHeight: 21, marginTop: 9 },
});
