import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { api, errorMessage, type Course } from '../../api/client';
import {
  BatteryBar,
  Button,
  Card,
  Empty,
  Loading,
  Note,
  Pill,
  Row,
  Screen,
  SectionTitle,
} from '../../components/UI';
import { colors, fontSize, spacing } from '../../theme';

export default function LearnScreen() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const result = await api.courses();
      setCourses(result.items);
    } catch (err) {
      Alert.alert('课程加载失败', errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const advance = async (course: Course) => {
    const next = Math.min(100, course.progress + 20);
    setSavingId(course.id);
    try {
      const result = await api.updateCourseProgress(course.id, next);
      setCourses((prev) =>
        prev.map((item) =>
          item.id === course.id ? { ...item, progress: result.progress } : item,
        ),
      );
    } catch (err) {
      Alert.alert('进度保存失败', errorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在加载课程" />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(true)}>
      <Note>课程内容用于日常急救知识学习，不替代专业培训与现场急救人员判断。</Note>

      <SectionTitle title={`急救课程 · ${courses.length}`} />
      {courses.length === 0 ? (
        <Empty title="暂无课程" hint="下拉刷新或稍后重试" />
      ) : (
        courses.map((course) => {
          const expanded = expandedId === course.id;
          return (
            <Card key={course.id} style={styles.card}>
              <Pressable
                onPress={() => setExpandedId(expanded ? null : course.id)}
                accessibilityRole="button"
                accessibilityLabel={`${course.title}，${course.category}，${course.minutes} 分钟`}
                accessibilityState={{ expanded }}
                style={styles.header}
              >
                <View style={styles.titleBlock}>
                  <Text style={styles.title}>{course.title}</Text>
                  <Text style={styles.sub}>
                    {course.category} · {course.minutes} 分钟
                  </Text>
                </View>
                <Pill
                  label={course.progress >= 100 ? '已完成' : `${course.progress}%`}
                  tone={course.progress >= 100 ? 'green' : 'blue'}
                />
              </Pressable>

              <BatteryBar value={course.progress} tone="blue" showLabel={false} />

              {expanded ? (
                <View style={styles.steps}>
                  {course.steps.map((step, index) => (
                    <Row key={`${course.id}-${index}`} style={styles.stepRow}>
                      <View style={styles.stepIndex}>
                        <Text style={styles.stepIndexText}>{index + 1}</Text>
                      </View>
                      <Text style={styles.stepText}>{step}</Text>
                    </Row>
                  ))}
                </View>
              ) : null}

              <Row gap={spacing.sm}>
                <Button
                  title={expanded ? '收起步骤' : '查看步骤'}
                  variant="secondary"
                  size="sm"
                  onPress={() => setExpandedId(expanded ? null : course.id)}
                  style={styles.flex}
                />
                <Button
                  title={course.progress === 0 ? '开始学习' : '进度 +20%'}
                  variant="primary"
                  size="sm"
                  disabled={course.progress >= 100 || savingId === course.id}
                  loading={savingId === course.id}
                  onPress={() => void advance(course)}
                  style={styles.flex}
                />
              </Row>
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  titleBlock: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: fontSize.h3, fontWeight: '700' },
  sub: { color: colors.muted, fontSize: fontSize.small },
  steps: { gap: spacing.md },
  stepRow: { alignItems: 'flex-start', gap: spacing.md },
  stepIndex: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIndexText: { color: colors.muted, fontSize: fontSize.tiny, fontWeight: '700' },
  stepText: { color: colors.text, fontSize: fontSize.small, flex: 1, lineHeight: 20 },
  flex: { flex: 1 },
});
