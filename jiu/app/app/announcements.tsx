import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, AppText, Badge, Card, Empty, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { relTime } from '@/lib/format';
import { colors } from '@/theme';

export default function Announcements() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api<{ items: any[] }>('/announcements').then((d) => setItems(d.items || [])).finally(() => setLoading(false));
  }, []);
  return (
    <Screen>
      <TopBar title="社区公告" subtitle="辖区通知与急救动态" />
      {loading ? <Loading /> : items.length === 0 ? <Empty icon="megaphone-outline" title="暂无公告" desc="辖区发布公告后会显示在这里" /> : items.map((a) => (
        <Card key={a.id} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            {a.pinned && <Badge text="置顶" tone="red" />}
            <AppText style={{ flex: 1, fontSize: 14.5, fontWeight: '900' }}>{a.title}</AppText>
            <Text style={{ fontSize: 9.5, color: colors.faint }}>{relTime(a.createdAt)}</Text>
          </View>
          <AppText style={{ fontSize: 12.5, color: colors.sub, lineHeight: 21, marginTop: 9 }}>{a.body}</AppText>
        </Card>
      ))}
    </Screen>
  );
}
