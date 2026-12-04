import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, AppText, Badge, Btn, Card, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { relTime } from '@/lib/format';
import { colors } from '@/theme';

type Q = { id: string; category: string; question: string; options: string[] };

export default function Quiz() {
  const [questions, setQuestions] = useState<Q[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<any>(null);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [q, a] = await Promise.all([
      api<{ items: Q[] }>('/quiz/questions?limit=10').catch(() => ({ items: [] })),
      api<{ items: any[] }>('/quiz/attempts/mine').catch(() => ({ items: [] }))
    ]);
    setQuestions(q.items || []); setAttempts(a.items || []); setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (Object.keys(answers).length < questions.length) return;
    setBusy(true);
    try {
      const d = await api<any>('/quiz/attempts', { method: 'POST', body: {
        answers: questions.map((q) => ({ questionId: q.id, index: answers[q.id] }))
      } });
      setResult(d);
      setAttempts((list) => [{ id: `local-${Date.now()}`, score: d.score, total: d.total, passed: d.passed, createdAt: new Date().toISOString() }, ...list]);
      await load();
    } finally { setBusy(false); }
  };

  const restart = async () => {
    setResult(null); setAnswers({}); setLoading(true);
    await load();
  };

  if (loading) return <Screen><TopBar title="急救知识考核" /><Loading /></Screen>;

  if (result) {
    return (
      <Screen>
        <TopBar title="考核结果" subtitle={`${result.score} / ${result.total} 题正确`} />
        <View style={[styles.resultHead, { backgroundColor: result.passed ? colors.greenSoft : colors.primarySoft }]}>
          <View style={[styles.resultIcon, { backgroundColor: result.passed ? colors.green : colors.primary }]}>
            <Ionicons name={result.passed ? 'trophy' : 'refresh'} size={30} color="#fff" />
          </View>
          <Text style={{ fontSize: 42, fontWeight: '900', color: result.passed ? colors.green : colors.primary, marginTop: 8 }}>
            {Math.round((result.score / Math.max(1, result.total)) * 100)}
          </Text>
          <Text style={{ fontSize: 13, fontWeight: '800', color: result.passed ? colors.green : colors.primary }}>{result.passed ? '恭喜通过考核' : '未达合格线，继续加油'}</Text>
          <Text style={{ fontSize: 11, color: colors.sub, marginTop: 5 }}>合格线 80 分 · 共 {result.total} 题</Text>
        </View>
        {result.detail?.map((d: any, i: number) => (
          <Card key={d.questionId} style={{ marginBottom: 9 }}>
            <View style={{ flexDirection: 'row', gap: 7 }}>
              <Ionicons name={d.correct ? 'checkmark-circle' : 'close-circle'} size={17} color={d.correct ? colors.green : colors.primary} />
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', lineHeight: 20 }}>{i + 1}. {d.question}</Text>
            </View>
            <Text style={{ fontSize: 11.5, color: colors.faint, marginTop: 7, marginLeft: 24 }}>
              正确答案：{d.options[d.answer]} {d.correct ? '' : `· 你选择：${d.options[d.chosen]}`}
            </Text>
            {!!d.explanation && <Text style={{ fontSize: 11.5, color: colors.sub, lineHeight: 18, marginTop: 6, marginLeft: 24 }}>{d.explanation}</Text>}
          </Card>
        ))}
        <Btn label="再考一次" onPress={restart} style={{ marginTop: 12 }} />
      </Screen>
    );
  }

  const answered = Object.keys(answers).length;
  return (
    <Screen>
      <TopBar title="急救知识考核" subtitle={`随机 ${questions.length} 题 · 80 分合格`} />
      <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${(answered / Math.max(1, questions.length)) * 100}%` }]} /></View>
      {questions.map((q, i) => (
        <Card key={q.id} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Badge text={q.category} tone="teal" />
            <Text style={{ fontSize: 10, color: colors.faint }}>第 {i + 1} / {questions.length} 题</Text>
          </View>
          <Text style={{ fontSize: 14, fontWeight: '800', lineHeight: 21, marginTop: 9 }}>{q.question}</Text>
          {q.options.map((o, idx) => {
            const on = answers[q.id] === idx;
            return (
              <Pressable key={idx} onPress={() => setAnswers({ ...answers, [q.id]: idx })}
                style={[styles.option, on && { borderColor: colors.primary, backgroundColor: colors.primarySoft }]}>
                <View style={[styles.key, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                  <Text style={{ fontSize: 10, fontWeight: '900', color: on ? '#fff' : colors.sub }}>{String.fromCharCode(65 + idx)}</Text>
                </View>
                <Text style={{ flex: 1, fontSize: 12.5, lineHeight: 19 }}>{o}</Text>
              </Pressable>
            );
          })}
        </Card>
      ))}
      <Btn label={answered < questions.length ? `还有 ${questions.length - answered} 题未作答` : '提交答卷'} onPress={submit}
        disabled={answered < questions.length} loading={busy} />

      {attempts.length > 0 && (
        <>
          <Text style={{ fontSize: 14, fontWeight: '900', marginTop: 22, marginBottom: 8 }}>历史成绩</Text>
          {attempts.slice(0, 5).map((a) => (
            <View key={a.id} style={styles.attempt}>
              <Ionicons name={a.passed ? 'checkmark-circle' : 'close-circle'} size={16} color={a.passed ? colors.green : colors.faint} />
              <Text style={{ flex: 1, fontSize: 12, color: colors.sub }}>{Math.round((a.score / Math.max(1, a.total)) * 100)} 分 · {a.score}/{a.total} 题</Text>
              <Text style={{ fontSize: 10, color: colors.faint }}>{relTime(a.createdAt)}</Text>
            </View>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  resultHead: { borderRadius: 20, padding: 22, alignItems: 'center', marginBottom: 14 },
  resultIcon: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: '#E9EBEE', marginBottom: 14, overflow: 'hidden' },
  progressFill: { height: 5, borderRadius: 3, backgroundColor: colors.primary },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 11, padding: 10, marginTop: 8 },
  key: { width: 22, height: 22, borderRadius: 7, borderWidth: 1, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center' },
  attempt: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }
});
