import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Badge, Btn, Card, Divider, Empty, Loading, Screen, Section, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { relTime } from '../lib/format';
import { colors } from '../theme';

type Question = {
  id: string;
  question: string;
  category?: string;
  options: string[];
};

type Attempt = {
  id: string;
  score: number;
  total: number;
  passed: boolean;
  createdAt?: string;
};

type Detail = {
  questionId?: string;
  question: string;
  options: string[];
  answer: number;
  chosen: number;
  correct: boolean;
  explanation?: string;
};

type Result = {
  score: number;
  total: number;
  passed: boolean;
  detail?: Detail[];
};

function errMsg(e: unknown) {
  return e instanceof Error && e.message ? e.message : '提交失败，请稍后重试';
}

function percent(score: number, total: number) {
  return Math.round((score / Math.max(1, total)) * 100);
}

export default function QuizScreen() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const [q, a] = await Promise.all([
      api<{ items?: Question[] }>('/quiz/questions?limit=10').catch((): { items: Question[] } => ({ items: [] })),
      api<{ items?: Attempt[] }>('/quiz/attempts/mine').catch((): { items: Attempt[] } => ({ items: [] })),
    ]);
    setQuestions(q.items || []);
    setAttempts(a.items || []);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const restart = async () => {
    setResult(null);
    setAnswers({});
    setLoading(true);
    await load();
    setLoading(false);
  };

  const submit = async () => {
    setSubmitting(true);
    try {
      const res = await api<Result>('/quiz/attempts', {
        method: 'POST',
        body: {
          answers: questions.map((q) => ({ questionId: q.id, index: answers[q.id] })),
        },
      });
      setResult(res);
      setAttempts((prev) => [
        {
          id: `local-${Date.now()}`,
          score: res.score,
          total: res.total,
          passed: res.passed,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      await load();
    } catch (e) {
      Alert.alert('提交失败', errMsg(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <TopBar title="急救知识考核" />
        <Loading />
      </Screen>
    );
  }

  if (result) {
    return (
      <Screen>
        <TopBar title="考核结果" subtitle={`${result.score} / ${result.total} 题正确`} />
        <View style={[s.resultHead, { backgroundColor: result.passed ? colors.greenSoft : colors.primarySoft }]}>
          <View style={[s.resultIcon, { backgroundColor: result.passed ? colors.green : colors.primary }]}>
            <Ionicons name={result.passed ? 'trophy' : 'refresh'} size={30} color="#fff" />
          </View>
          <AppText style={[s.resultScore, { color: result.passed ? colors.green : colors.primary }]}>
            {percent(result.score, result.total)}
          </AppText>
          <AppText style={[s.resultLabel, { color: result.passed ? colors.green : colors.primary }]}>
            {result.passed ? '恭喜通过考核' : '未达合格线，继续加油'}
          </AppText>
          <AppText style={s.resultFoot}>合格线 80 分 · 共 {result.total} 题</AppText>
        </View>

        {(result.detail || []).map((d, i) => (
          <Card key={d.questionId || i} style={{ marginBottom: 9 }}>
            <View style={{ flexDirection: 'row', gap: 7 }}>
              <Ionicons
                name={d.correct ? 'checkmark-circle' : 'close-circle'}
                size={17}
                color={d.correct ? colors.green : colors.primary}
              />
              <AppText style={s.detailQuestion}>
                {i + 1}. {d.question}
              </AppText>
            </View>
            <AppText style={s.detailAnswer}>
              正确答案：{d.options?.[d.answer] ?? '—'}
              {d.correct ? '' : ` · 你选择：${d.options?.[d.chosen] ?? '—'}`}
            </AppText>
            {!!d.explanation && <AppText style={s.detailExplain}>{d.explanation}</AppText>}
          </Card>
        ))}

        <Btn label="再考一次" icon="refresh" onPress={restart} style={{ marginTop: 12 }} />
      </Screen>
    );
  }

  const answered = Object.keys(answers).length;

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar title="急救知识考核" subtitle={`随机 ${questions.length} 题 · 80 分合格`} />

      {questions.length === 0 ? (
        <Empty icon="help-circle-outline" title="暂无考核题目" desc="题库更新后会显示在这里" />
      ) : (
        <>
          <View style={s.progressHead}>
            <AppText style={s.progressText}>已答 {answered} / {questions.length}</AppText>
            <AppText style={s.progressText}>{percent(answered, questions.length)}%</AppText>
          </View>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${percent(answered, questions.length)}%` }]} />
          </View>

          {questions.map((q, qi) => (
            <Card key={q.id} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <Badge text={q.category || '急救知识'} tone="teal" />
                <AppText style={s.index}>
                  第 {qi + 1} / {questions.length} 题
                </AppText>
              </View>
              <AppText style={s.question}>{q.question}</AppText>
              {(q.options || []).map((opt, oi) => {
                const picked = answers[q.id] === oi;
                return (
                  <Pressable
                    key={oi}
                    onPress={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                    style={({ pressed }) => [
                      s.option,
                      picked && { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                      pressed && { opacity: 0.9 },
                    ]}
                  >
                    <View style={[s.key, picked && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                      <AppText style={[s.keyText, picked && { color: '#fff' }]}>{String.fromCharCode(65 + oi)}</AppText>
                    </View>
                    <AppText style={s.optionText}>{opt}</AppText>
                  </Pressable>
                );
              })}
            </Card>
          ))}

          <Btn
            label={answered < questions.length ? `还有 ${questions.length - answered} 题未作答` : '提交答卷'}
            icon={answered < questions.length ? undefined : 'checkmark'}
            disabled={answered < questions.length}
            loading={submitting}
            onPress={submit}
          />
        </>
      )}

      {attempts.length > 0 && (
        <Section title="历史成绩">
          <Card padded={false} style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
            {attempts.slice(0, 5).map((a, i) => (
              <React.Fragment key={a.id}>
                {i > 0 && <Divider />}
                <View style={s.attempt}>
                  <Ionicons
                    name={a.passed ? 'checkmark-circle' : 'close-circle'}
                    size={16}
                    color={a.passed ? colors.green : colors.faint}
                  />
                  <AppText style={s.attemptText}>
                    {percent(a.score, a.total)} 分 · {a.score}/{a.total} 题
                  </AppText>
                  <AppText style={s.attemptTime}>{relTime(a.createdAt)}</AppText>
                </View>
              </React.Fragment>
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  resultHead: { borderRadius: 20, padding: 22, alignItems: 'center', marginBottom: 14 },
  resultIcon: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  resultScore: { fontSize: 42, fontWeight: '900', marginTop: 8 },
  resultLabel: { fontSize: 13, fontWeight: '800' },
  resultFoot: { fontSize: 11, color: colors.sub, marginTop: 5 },
  detailQuestion: { flex: 1, fontSize: 13, fontWeight: '700', lineHeight: 20 },
  detailAnswer: { fontSize: 11.5, color: colors.faint, marginTop: 7, marginLeft: 24, lineHeight: 18 },
  detailExplain: { fontSize: 11.5, color: colors.sub, lineHeight: 18, marginTop: 6, marginLeft: 24 },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressText: { fontSize: 10.5, color: colors.faint },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: '#E9EBEE', marginBottom: 14, overflow: 'hidden' },
  progressFill: { height: 5, borderRadius: 3, backgroundColor: colors.primary },
  index: { fontSize: 10.5, color: colors.faint },
  question: { fontSize: 14, fontWeight: '800', lineHeight: 21, marginTop: 9 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 11,
    padding: 10,
    marginTop: 8,
  },
  key: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: { fontSize: 10, fontWeight: '900', color: colors.sub },
  optionText: { flex: 1, fontSize: 12.5, lineHeight: 19 },
  attempt: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  attemptText: { flex: 1, fontSize: 12, color: colors.sub },
  attemptTime: { fontSize: 10.5, color: colors.faint },
});
