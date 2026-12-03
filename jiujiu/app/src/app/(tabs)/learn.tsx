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

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>服务中心</Txt>
        <Pressable onPress={() => router.push('/training')} style={{ paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: palette.border }}>
          <Row>
            <Txt variant="body">📅 培训报名</Txt>
            <Txt style={{ color: palette.muted }}>›</Txt>
          </Row>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>线下急救培训期次与报名记录</Txt>
        </Pressable>
        <Pressable onPress={() => router.push('/quiz')} style={{ paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: palette.border }}>
          <Row>
            <Txt variant="body">📝 急救知识考核</Txt>
            <Txt style={{ color: palette.muted }}>›</Txt>
          </Row>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>随机抽题自测，检验急救知识掌握情况</Txt>
        </Pressable>
        <Pressable onPress={() => router.push('/assistant')} style={{ paddingVertical: spacing.md }}>
          <Row>
            <Txt variant="body">🤖 急救助手</Txt>
            <Txt style={{ color: palette.muted }}>›</Txt>
          </Row>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>12 类常见急症的现场处置指引</Txt>
        </Pressable>
      </Card>

      <Txt variant="bold" style={{ marginTop: spacing.sm, marginBottom: spacing.sm, color: palette.muted }}>急救课程</Txt>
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
