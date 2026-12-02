import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Note, Pill, Row, Screen } from '../../components/UI';
import { colors, fontSize, radius, spacing } from '../../theme';

type GuideStep = {
  title: string;
  summary: string;
  actions: string[];
};

const STEPS: GuideStep[] = [
  {
    title: '确认现场安全',
    summary: '先保护自己，再接近患者。',
    actions: [
      '观察交通、电源、火源、坠落物等危险。',
      '确保环境安全后再靠近患者，必要时先切断危险源。',
      '让周围人员散开，留出急救操作空间。',
    ],
  },
  {
    title: '判断意识与呼吸',
    summary: '轻拍呼喊，观察胸廓起伏。',
    actions: [
      '轻拍患者双肩并大声呼喊，确认是否有反应。',
      '观察胸廓是否有起伏，判断时间约 5 至 10 秒。',
      '无反应且无正常呼吸时，立即让人拨打 120 并取来 AED。',
    ],
  },
  {
    title: '胸外按压',
    summary: '用力、快速、连续按压。',
    actions: [
      '双手交叠，掌根置于胸骨下半段。',
      '手臂垂直，按压深度 5 至 6 厘米，频率 100 至 120 次/分。',
      '每次按压后让胸廓充分回弹，尽量减少中断。',
    ],
  },
  {
    title: 'AED 除颤',
    summary: '开机后按语音提示操作。',
    actions: [
      '打开 AED，按语音提示将电极片贴在裸露胸部。',
      '分析心律时不要接触患者。',
      '提示电击时确认无人接触，按下电击键后立即继续按压。',
    ],
  },
];

function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function GuideScreen() {
  const params = useLocalSearchParams();
  const incidentId = typeof params.id === 'string' ? params.id : '';
  const [stepIndex, setStepIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;

  const next = () => {
    if (isLast) {
      router.back();
      return;
    }
    setStepIndex((value) => Math.min(STEPS.length - 1, value + 1));
  };

  return (
    <Screen>
      <Row style={styles.topRow}>
        <Pill label="模拟演示" tone="amber" />
        <Text style={styles.timer}>已用时 {formatElapsed(elapsed)}</Text>
      </Row>

      <Note tone="amber">
        本页为模拟急救指导，不会建立真实视频连线，也不会自动呼叫 120。真实紧急情况请直接拨打
        120，并听从调度员指导。
      </Note>

      <Card style={styles.stepCard}>
        <Text style={styles.stepCount}>第 {stepIndex + 1} / {STEPS.length} 步</Text>
        <Text style={styles.stepTitle}>{step.title}</Text>
        <Text style={styles.stepSummary}>{step.summary}</Text>

        <View style={styles.actionList}>
          {step.actions.map((action, index) => (
            <Row key={action} style={styles.actionRow}>
              <View style={styles.actionIndex}>
                <Text style={styles.actionIndexText}>{index + 1}</Text>
              </View>
              <Text style={styles.actionText}>{action}</Text>
            </Row>
          ))}
        </View>
      </Card>

      <Row gap={spacing.sm} style={styles.progressRow}>
        {STEPS.map((item, index) => (
          <View
            key={item.title}
            style={[
              styles.progressDot,
              {
                flex: 1,
                backgroundColor: index <= stepIndex ? colors.red : colors.cardAlt,
              },
            ]}
          />
        ))}
      </Row>

      {incidentId ? <Text style={styles.eventRef}>关联事件：{incidentId}</Text> : null}

      <Row gap={spacing.md}>
        <Button
          title="关闭"
          variant="secondary"
          onPress={() => router.back()}
          style={styles.flex}
        />
        <Button
          title={isLast ? '结束并返回' : '下一步'}
          onPress={next}
          style={styles.flex}
        />
      </Row>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { justifyContent: 'space-between' },
  timer: { color: colors.muted, fontSize: fontSize.small, fontVariant: ['tabular-nums'] },
  stepCard: { gap: spacing.md },
  stepCount: { color: colors.red, fontSize: fontSize.small, fontWeight: '700' },
  stepTitle: { color: colors.text, fontSize: fontSize.h1, fontWeight: '800' },
  stepSummary: { color: colors.muted, fontSize: fontSize.body },
  actionList: { gap: spacing.md, marginTop: spacing.sm },
  actionRow: { alignItems: 'flex-start', gap: spacing.md },
  actionIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIndexText: { color: '#FFB4AE', fontSize: fontSize.tiny, fontWeight: '800' },
  actionText: { color: colors.text, fontSize: fontSize.small, flex: 1, lineHeight: 21 },
  progressRow: { gap: spacing.sm },
  progressDot: { height: 4, borderRadius: radius.pill },
  eventRef: { color: colors.faint, fontSize: fontSize.tiny },
  flex: { flex: 1 },
});
