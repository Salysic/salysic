import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../auth/AuthContext';
import { api, Course } from '../../api/client';
import { Screen, Card, Row, Txt, Badge, Spinner, EmptyState } from '../../components/UI';
import { Icon, IconName } from '../../components/Icons';
import { palette, spacing, tints } from '../../theme';

const SERVICES: { title: string; desc: string; icon: IconName; route: string; tint: keyof typeof tints }[] = [
  { title: '培训报名', desc: '线下急救培训期次与报名记录', icon: 'training', route: '/training', tint: 'amber' },
  { title: '急救知识考核', desc: '随机抽题自测，检验掌握情况', icon: 'quiz', route: '/quiz', tint: 'violet' },
  { title: '急救助手', desc: '12 类常见急症的现场处置指引', icon: 'assistant', route: '/assistant', tint: 'teal' }
];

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
    <Screen care={care} style={{ paddingBottom: 110 }}>
      <View style={{ marginBottom: spacing.lg }}>
        <Txt variant="label" style={{ color: palette.accent }}>LEARN & PREPARE</Txt>
        <Txt variant="display" style={{ marginTop: 2 }}>急救学习</Txt>
        <Txt variant="caption" style={{ marginTop: 4 }}>在关键时刻，把知识变成行动</Txt>
      </View>

      <Card style={{ paddingVertical: spacing.sm }}>
        {SERVICES.map((s, i) => (
          <Pressable
            key={s.title}
            onPress={() => router.push(s.route)}
            style={({ pressed }) => ({
              opacity: pressed ? 0.65 : 1,
              paddingVertical: spacing.md,
              borderBottomWidth: i === SERVICES.length - 1 ? 0 : 1,
              borderBottomColor: palette.line
            })}
          >
            <Row>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: tints[s.tint].bg, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md }}>
                  <Icon name={s.icon} size={19} color={tints[s.tint].fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="bold">{s.title}</Txt>
                  <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>{s.desc}</Txt>
                </View>
              </View>
              <Icon name="chevron" size={16} color={palette.muted} />
            </Row>
          </Pressable>
        ))}
      </Card>

      <Row style={{ marginTop: spacing.sm, marginBottom: spacing.sm }}>
        <Txt variant="bold" style={{ fontSize: 17 }}>急救课程</Txt>
        <Txt variant="caption" style={{ color: palette.muted }}>{items ? `${items.length} 门` : ''}</Txt>
      </Row>
      {items === null ? (
        <Spinner label="加载课程…" />
      ) : items.length === 0 ? (
        <EmptyState title="暂无课程" />
      ) : (
        items.map((c) => (
          <Pressable key={c.id} onPress={() => router.push('/guide/' + c.id)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
            <Card>
              <Row>
                <Txt variant="bold" style={{ flex: 1, fontSize: 16 }} numberOfLines={1}>
                  {c.title}
                </Txt>
                <Badge label={c.category} tone="primary" />
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.xs }}>
                {c.minutes} 分钟 · {c.steps.length} 个步骤
              </Txt>
              <View style={{ height: 5, borderRadius: 3, backgroundColor: palette.line, marginTop: spacing.md, overflow: 'hidden' }}>
                <View style={{ height: 5, borderRadius: 3, backgroundColor: palette.accent, width: `${Math.min(100, c.progress)}%` }} />
              </View>
              <Row style={{ marginTop: spacing.xs }}>
                <Txt variant="caption" style={{ color: palette.muted }}>进度 {Math.round(c.progress)}%</Txt>
                <Txt variant="caption" style={{ color: palette.primary, fontWeight: '700' }}>{c.progress > 0 ? '继续学习' : '开始学习'} →</Txt>
              </Row>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
