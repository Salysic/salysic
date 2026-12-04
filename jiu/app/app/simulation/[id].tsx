import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen, AppText, Badge, Btn, Card, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { colors, shadow } from '@/theme';

type Turn = { situation: string; options: string[]; done: boolean; feedback?: { verdict: string; text: string }; score?: number; debrief?: string; step?: number };

export default function SimulationRun() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [meta, setMeta] = useState<any>(null);
  const [runId, setRunId] = useState('');
  const [turn, setTurn] = useState<Turn | null>(null);
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    api<any>(`/assistant/simulations/${id}`).then(setMeta).catch(() => { });
  }, [id]);

  const start = async () => {
    setStarting(true);
    try {
      const d = await api<{ runId: string; turn: Turn }>(`/assistant/simulations/${id}/start`, { method: 'POST' });
      setRunId(d.runId); setTurn(d.turn);
    } finally { setStarting(false); }
  };

  const choose = async (action: string) => {
    if (busy || !runId) return;
    setBusy(true);
    try {
      const d = await api<{ turn: Turn }>(`/assistant/simulations/${id}/turn`, { method: 'POST', body: { runId, action } });
      setTurn(d.turn);
      if (d.turn.done) setRunId('');
    } catch (e: any) {
      setTurn((t) => t ? { ...t, feedback: { verdict: 'risky', text: e?.message || '操作失败' } } : t);
    } finally { setBusy(false); }
  };

  const restart = async () => { setTurn(null); await start(); };

  return (
    <Screen>
      <TopBar title={meta?.title || '情景演练'} subtitle={meta ? `${meta.difficulty} · 约 ${meta.minutes} 分钟` : ''} />

      {!turn ? (
        <>
          <LinearGradient colors={['#149C98', '#0C6B68']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <Text style={{ fontSize: 42 }}>{meta?.icon || '🚨'}</Text>
            <Text style={styles.heroTitle}>{meta?.title || '情景演练'}</Text>
            <Text style={styles.heroSummary}>{meta?.summary || '准备好后开始演练。'}</Text>
            <View style={styles.heroTags}>
              <View style={styles.heroTag}><Ionicons name="speedometer" size={12} color="#fff" /><Text style={styles.heroTagText}>{meta?.difficulty || '基础'}</Text></View>
              <View style={styles.heroTag}><Ionicons name="time" size={12} color="#fff" /><Text style={styles.heroTagText}>{meta?.minutes || 4} 分钟</Text></View>
              <View style={styles.heroTag}><Ionicons name="git-branch" size={12} color="#fff" /><Text style={styles.heroTagText}>多轮决策</Text></View>
            </View>
          </LinearGradient>
          <Card style={{ marginTop: 14 }}>
            <Text style={{ fontSize: 13.5, fontWeight: '900', marginBottom: 9 }}>演练说明</Text>
            {['阅读每个场景，选择您认为最合适的处置方式', '系统会即时给出专业反馈，并累计场景评分', '完成后查看复盘建议，可反复练习'].map((t, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 7 }}>
                <View style={styles.num}><Text style={{ fontSize: 9.5, color: colors.teal, fontWeight: '900' }}>{i + 1}</Text></View>
                <Text style={{ flex: 1, fontSize: 12, color: colors.sub, lineHeight: 19 }}>{t}</Text>
              </View>
            ))}
          </Card>
          <Btn label={starting ? '准备中…' : '开始演练'} onPress={start} loading={starting} style={{ marginTop: 18 }} />
        </>
      ) : (
        <>
          <View style={styles.progressRow}>
            <Text style={{ fontSize: 11.5, color: colors.sub, fontWeight: '700' }}>情景 {turn.done ? '已完成' : `第 ${(turn.step ?? 0) + 1} 步`}</Text>
            {turn.done && <Badge text={`得分 ${turn.score ?? 0}`} tone={(turn.score || 0) >= 80 ? 'green' : (turn.score || 0) >= 50 ? 'amber' : 'red'} />}
          </View>

          <Card style={{ marginTop: 10 }}>
            <View style={{ flexDirection: 'row', gap: 9 }}>
              <View style={styles.scenarioIcon}><Ionicons name={turn.done ? 'flag' : 'alert-circle'} size={20} color={turn.done ? colors.green : colors.primary} /></View>
              <Text style={{ flex: 1, fontSize: 14.5, fontWeight: '800', lineHeight: 23 }}>{turn.situation}</Text>
            </View>

            {!!turn.feedback && (
              <View style={[styles.feedback, turn.feedback.verdict === 'good' ? styles.fbGood : turn.feedback.verdict === 'partial' ? styles.fbPartial : styles.fbRisky]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                  <Ionicons name={turn.feedback.verdict === 'good' ? 'checkmark-circle' : turn.feedback.verdict === 'partial' ? 'alert-circle' : 'close-circle'} size={14} color={turn.feedback.verdict === 'good' ? colors.green : turn.feedback.verdict === 'partial' ? colors.amber : colors.primary} />
                  <Text style={{ fontSize: 11, fontWeight: '800', color: turn.feedback.verdict === 'good' ? colors.green : turn.feedback.verdict === 'partial' ? colors.amber : colors.primary }}>
                    {turn.feedback.verdict === 'good' ? '处置正确' : turn.feedback.verdict === 'partial' ? '部分正确' : '需要改进'}
                  </Text>
                </View>
                <Text style={{ fontSize: 12, color: colors.sub, lineHeight: 19 }}>{turn.feedback.text}</Text>
              </View>
            )}

            {turn.done ? (
              <View style={{ marginTop: 14 }}>
                <View style={styles.scoreBox}>
                  <Text style={{ fontSize: 40, fontWeight: '900', color: colors.primary }}>{turn.score ?? 0}</Text>
                  <Text style={{ fontSize: 11, color: colors.sub, marginTop: 2 }}>综合得分</Text>
                </View>
                {!!turn.debrief && (
                  <View style={{ marginTop: 12 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '900', marginBottom: 6 }}>复盘建议</Text>
                    <Text style={{ fontSize: 12, color: colors.sub, lineHeight: 20 }}>{turn.debrief}</Text>
                  </View>
                )}
                <Btn label="再练一次" onPress={restart} style={{ marginTop: 14 }} />
                <Btn label="返回" variant="ghost" onPress={() => router.back()} style={{ marginTop: 9 }} />
              </View>
            ) : (
              <View style={{ marginTop: 14 }}>
                <Text style={{ fontSize: 11.5, color: colors.faint, marginBottom: 8 }}>你会怎么做？</Text>
                {turn.options.map((o, i) => (
                  <Pressable key={i} onPress={() => choose(o)} disabled={busy} style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}>
                    <View style={styles.optionKey}><Text style={{ fontSize: 10.5, fontWeight: '900', color: colors.primary }}>{String.fromCharCode(65 + i)}</Text></View>
                    <Text style={{ flex: 1, fontSize: 12.5, lineHeight: 19, color: colors.ink }}>{o}</Text>
                    {busy && <ActivityIndicator size="small" color={colors.primary} />}
                  </Pressable>
                ))}
              </View>
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 22, padding: 20, alignItems: 'center', overflow: 'hidden', ...shadow.float },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 8 },
  heroSummary: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, lineHeight: 18, textAlign: 'center', marginTop: 8 },
  heroTags: { flexDirection: 'row', gap: 7, marginTop: 14 },
  heroTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  heroTagText: { color: '#fff', fontSize: 9.5, fontWeight: '700' },
  num: { width: 19, height: 19, borderRadius: 7, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  scenarioIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#F7F8F9', alignItems: 'center', justifyContent: 'center' },
  feedback: { borderRadius: 11, padding: 11, marginTop: 12 },
  fbGood: { backgroundColor: colors.greenSoft },
  fbPartial: { backgroundColor: colors.amberSoft },
  fbRisky: { backgroundColor: colors.primarySoft },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 11, marginBottom: 8 },
  optionKey: { width: 23, height: 23, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  scoreBox: { alignItems: 'center', backgroundColor: '#FFF7F8', borderRadius: 16, paddingVertical: 16 }
});
