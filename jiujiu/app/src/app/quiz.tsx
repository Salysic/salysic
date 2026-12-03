import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { api, showApiError, QuizQuestion, QuizAttempt } from '../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner } from '../components/UI';
import { palette, spacing, radius } from '../theme';
import { formatDateTime } from '../format';

type Phase = 'idle' | 'loading' | 'quiz' | 'result';
type AttemptBrief = { id: string; score: number; total: number; passed: boolean; createdAt: string };

export default function Quiz() {
  const { care } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizAttempt | null>(null);
  const [history, setHistory] = useState<AttemptBrief[]>([]);

  const loadHistory = async () => {
    try {
      const d = await api.quizMine();
      setHistory(d.items);
    } catch {
      setHistory([]);
    }
  };
  useEffect(() => {
    loadHistory();
  }, []);

  const start = async () => {
    setPhase('loading');
    try {
      const d = await api.quizQuestions(10);
      setQuestions(d.items);
      setAnswers({});
      setIndex(0);
      setResult(null);
      setPhase('quiz');
    } catch (e) {
      showApiError(e, '加载题目失败');
      setPhase('idle');
    }
  };

  const submit = async (finalAnswers: Record<string, number>) => {
    setPhase('loading');
    try {
      const payload = questions.map((q) => ({ questionId: q.id, index: finalAnswers[q.id] ?? -1 }));
      const r = await api.quizSubmit(payload);
      setResult(r);
      setPhase('result');
      loadHistory();
    } catch (e) {
      showApiError(e, '提交失败');
      setPhase('quiz');
    }
  };

  const choose = (optionIndex: number) => {
    const q = questions[index];
    const next = { ...answers, [q.id]: optionIndex };
    setAnswers(next);
    if (index + 1 < questions.length) {
      setIndex(index + 1);
    } else {
      submit(next);
    }
  };

  if (phase === 'loading') return <Screen care={care}><Spinner label="加载中…" /></Screen>;

  if (phase === 'quiz') {
    const q = questions[index];
    if (!q) return <Screen care={care}><Spinner /></Screen>;
    return (
      <Screen care={care}>
        <Card>
          <Row>
            <Txt variant="bold">急救知识考核</Txt>
            <Badge label={`${index + 1} / ${questions.length}`} tone="primary" />
          </Row>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: palette.border, marginTop: spacing.sm, overflow: 'hidden' }}>
            <View style={{ height: 6, backgroundColor: palette.primary, width: `${((index + 1) / questions.length) * 100}%` }} />
          </View>
        </Card>
        <Card>
          <Txt variant="caption" style={{ color: palette.muted }}>{q.category}</Txt>
          <Txt variant="h2" style={{ marginTop: spacing.sm, marginBottom: spacing.md }}>{q.question}</Txt>
          {q.options.map((opt, i) => (
            <Pressable key={i} onPress={() => choose(i)} style={styles.option}>
              <Txt variant="body">{String.fromCharCode(65 + i)}. {opt}</Txt>
            </Pressable>
          ))}
        </Card>
      </Screen>
    );
  }

  if (phase === 'result' && result) {
    return (
      <Screen care={care}>
        <Card>
          <Row>
            <Txt variant="h1">{result.score} / {result.total}</Txt>
            <Badge label={result.passed ? '考核通过' : '未通过'} tone={result.passed ? 'success' : 'danger'} />
          </Row>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
            {result.passed ? '达到 80% 正确率，继续保持！' : '正确率未达 80%，建议复习后重考。'}
          </Txt>
          <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
            <Button title="再考一次" style={{ flex: 1, marginRight: spacing.sm }} onPress={start} />
            <Button title="返回" variant="outline" style={{ flex: 1 }} onPress={() => setPhase('idle')} />
          </View>
        </Card>
        <Card>
          <Txt variant="bold" style={{ marginBottom: spacing.sm }}>答案解析</Txt>
          {result.detail.map((d, i) => (
            <View key={d.questionId} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: palette.border }}>
              <Row>
                <Txt variant="bold" style={{ flex: 1, marginRight: spacing.sm }}>{i + 1}. {d.question}</Txt>
                <Badge label={d.correct ? '正确' : '错误'} tone={d.correct ? 'success' : 'danger'} />
              </Row>
              <Txt variant="caption" style={{ color: palette.success, marginTop: 2 }}>
                正确答案：{String.fromCharCode(65 + d.answer)}. {d.options[d.answer]}
              </Txt>
              {!d.correct && d.chosen != null && (
                <Txt variant="caption" style={{ color: palette.danger, marginTop: 2 }}>
                  你的选择：{String.fromCharCode(65 + d.chosen)}. {d.options[d.chosen]}
                </Txt>
              )}
              {!!d.explanation && (
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>{d.explanation}</Txt>
              )}
            </View>
          ))}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen care={care}>
      <Card>
        <Txt variant="h2">急救知识考核</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          随机抽取 10 道题，正确率 80% 以上通过。通过后可作为志愿者认证参考。
        </Txt>
        <Button title="开始考核" style={{ marginTop: spacing.md }} onPress={start} />
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>我的考核记录</Txt>
        {history.length === 0 ? (
          <Txt variant="caption" style={{ color: palette.muted }}>暂无记录，完成一次考核后会展示在这里。</Txt>
        ) : (
          history.map((h) => (
            <Row key={h.id} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: palette.border }}>
              <Txt variant="body">{h.score} / {h.total}</Txt>
              <Row>
                <Badge label={h.passed ? '通过' : '未通过'} tone={h.passed ? 'success' : 'danger'} />
                <Txt variant="caption" style={{ color: palette.muted, marginLeft: spacing.sm }}>{formatDateTime(h.createdAt)}</Txt>
              </Row>
            </Row>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = {
  option: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: '#fff'
  } as const
};
