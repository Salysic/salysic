import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../auth/AuthContext';
import { api, Course } from '../../api/client';
import { Screen, Card, Row, Txt, Badge, Spinner, EmptyState } from '../../components/UI';
import { palette, spacing } from '../../theme';

export default function Learn() {
  const { care } = useAuth();
  const [items, setItems] = useState<Course[] | null>(null);

  const load = async () => {
    try {
      const d = await api.courses();
      setItems(d.items);
    } catch {
      setItems([]);
    }
  };
  useEffect(() => {
    load();
  }, []);

  return (
    <Screen care={care}>
      <Card>
        <Txt variant="h2">急救学习</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          学习急救技能，关键时刻能救命
        </Txt>
      </Card>

      {items === null ? (
        <Spinner label="加载课程…" />
      ) : items.length === 0 ? (
        <EmptyState title="暂无课程" />
      ) : (
        items.map((c) => (
          <Pressable key={c.id} onPress={() => router.push('/guide/' + c.id)}>
            <Card>
              <Row>
                <Txt variant="bold" style={{ flex: 1 }} numberOfLines={1}>
                  {c.title}
                </Txt>
                <Badge label={c.category} tone="primary" />
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.xs }}>
                {c.minutes} 分钟 · {c.steps.length} 个步骤
              </Txt>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: palette.border, marginTop: spacing.sm, overflow: 'hidden' }}>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: palette.success, width: `${Math.min(100, c.progress)}%` }} />
              </View>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.xs }}>
                进度 {Math.round(c.progress)}%
              </Txt>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
