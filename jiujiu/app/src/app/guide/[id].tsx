import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { useAuth } from '../../auth/AuthContext';
import { api, Course } from '../../api/client';
import { Screen, Card, Row, Txt, Button, Spinner, EmptyState } from '../../components/UI';
import { palette, spacing } from '../../theme';

export default function Guide() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { care } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const { items } = await api.courses();
      const c = items.find((x) => x.id === id) || null;
      setCourse(c);
      if (c) {
        const idx = Math.min(c.steps.length - 1, Math.max(0, Math.floor((c.progress / 100) * c.steps.length)));
        setStep(idx);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    return () => {
      Speech.stop().catch(() => {});
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [load]);

  const persist = (idx: number, total: number) => {
    if (!course) return;
    const progress = Math.min(100, Math.round(((idx + 1) / total) * 100));
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api.courseProgress(course.id, progress).catch(() => {});
    }, 400);
  };

  const speak = (text: string) => {
    Speech.stop().catch(() => {});
    Speech.speak(text, { language: 'zh-CN', onDone: () => setSpeaking(false), onStopped: () => setSpeaking(false) });
    setSpeaking(true);
  };

  if (loading) {
    return (
      <Screen care={care}>
        <Spinner label="加载课程…" />
      </Screen>
    );
  }
  if (!course) {
    return (
      <Screen care={care}>
        <EmptyState title="课程不存在" />
      </Screen>
    );
  }

  const total = course.steps.length;
  const current = course.steps[step] || '';

  const go = (delta: number) => {
    const next = Math.max(0, Math.min(total - 1, step + delta));
    setStep(next);
    persist(next, total);
  };

  return (
    <Screen care={care}>
      <Card>
        <Txt variant="h2">{course.title}</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          {course.category} · {course.minutes} 分钟 · 第 {step + 1} / {total} 步
        </Txt>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: palette.border, marginTop: spacing.sm, overflow: 'hidden' }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: palette.primary, width: `${((step + 1) / total) * 100}%` }} />
        </View>
      </Card>

      <Card>
        <Txt variant="caption" style={{ color: palette.muted, marginBottom: spacing.sm }}>
          步骤 {step + 1}
        </Txt>
        <Txt variant="body" style={{ lineHeight: 26, fontSize: care ? 18 : 16 }}>
          {current}
        </Txt>
        <View style={{ flexDirection: 'row', marginTop: spacing.lg }}>
          <Button title={speaking ? '停止朗读' : '🔊 朗读'} variant="outline" style={{ flex: 1, marginRight: spacing.sm }} onPress={() => (speaking ? Speech.stop().catch(() => {}) : speak(current))} />
        </View>
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          全部步骤
        </Txt>
        {course.steps.map((s, i) => (
          <Pressable
            key={i}
            onPress={() => {
              setStep(i);
              persist(i, total);
            }}
            style={{
              flexDirection: 'row',
              paddingVertical: spacing.sm,
              borderBottomWidth: 1,
              borderBottomColor: palette.border,
              opacity: i === step ? 1 : 0.7
            }}
          >
            <Txt style={{ width: 28, color: i === step ? palette.primary : palette.muted, fontWeight: '700' }}>{i + 1}.</Txt>
            <Txt variant="body" style={{ flex: 1, color: i === step ? palette.ink : palette.text }} numberOfLines={2}>
              {s}
            </Txt>
          </Pressable>
        ))}
      </Card>

      <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
        <Button title="上一步" variant="ghost" style={{ flex: 1, marginRight: spacing.sm }} onPress={() => go(-1)} disabled={step === 0} />
        <Button title="下一步" style={{ flex: 1 }} onPress={() => go(1)} disabled={step === total - 1} />
      </View>
    </Screen>
  );
}
