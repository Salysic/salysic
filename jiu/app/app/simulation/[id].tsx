import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText, Badge, Btn, Card, Empty, Loading, Screen, TopBar } from '../../components/ui';
import { api } from '../../lib/api';
import { colors, radius, shadow } from '../../theme';

type SimDetail = {
  id?: string;
  title?: string;
  icon?: string;
  difficulty?: string;
  minutes?: number;
  summary?: string;
};

type Turn = {
  done?: boolean;
  step?: number;
  score?: number;
  situation?: string;
  feedback?: { verdict?: string; text?: string };
  options?: string[];
  debrief?: string;
};

const GUIDE = [
  '阅读每个场景，选择您认为最合适的处置方式',
  '系统会即时给出专业反馈，并累计场景评分',
  '完成后查看复盘建议，可反复练习',
];

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

function errText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function SimulationScreen() {
  const params = useLocalSearchParams();
  const router = useRouter();
  const id = pick(params.id);

  const [detail, setDetail] = useState<SimDetail | null>(null);
  const [err, setErr] = useState('');
  const [runId, setRunId] = useState('');
  const [turn, setTurn] = useState<Turn | null>(null);
  const [starting, setStarting] = useState(false);
  const [acting, setActing] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!id) {
      setErr('缺少演练编号');
      return;
    }
    api<SimDetail>(`/assistant/simulations/${id}`)
      .then((data) => setDetail(data))
      .catch((e) => setErr(errText(e, '演练加载失败')));
  }, [id]);

  const start = async () => {
    setStarting(true);
    setNotice('');
    try {
      const res = await api<{ runId: string; turn: Turn }>(`/assistant/simulations/${id}/start`, { method: 'POST' });
      setRunId(res.runId);
      setTurn(res.turn);
      setPicked(null);
    } catch (e) {
      setNotice(errText(e, '无法开始演练，请稍后重试'));
    } finally {
      setStarting(false);
    }
  };

  const act = async (action: string, index: number) => {
    if (acting || !runId) return;
    setActing(true);
    setPicked(index);
    try {
      const res = await api<{ turn: Turn }>(`/assistant/simulations/${id}/turn`, {
        method: 'POST',
        body: { runId, action },
      });
      setTurn(res.turn);
      if (res.turn.done) setRunId('');
    } catch (e) {
      setTurn((prev) =>
        prev ? { ...prev, feedback: { verdict: 'risky', text: errText(e, '操作失败') } } : prev
      );
    } finally {
      setActing(false);
      setPicked(null);
    }
  };

  const again = async () => {
    setTurn(null);
    await start();
  };

  if (!detail) {
    return (
      <Screen>
        <TopBar title="情景演练" />
        {err ? (
          <Empty icon="warning-outline" title="演练加载失败" desc={err} />
        ) : (
          <Loading text="正在加载演练" />
        )}
      </Screen>
    );
  }

  const done = !!turn?.done;
  const verdict = turn?.feedback?.verdict;
  const score = turn?.score ?? 0;

  return (
    <Screen>
      <TopBar
        title={detail.title || '情景演练'}
        subtitle={detail.difficulty ? `${detail.difficulty} · 约 ${detail.minutes} 分钟` : ''}
      />

      {turn ? (
        <>
          <View style={s.progressRow}>
            <AppText style={{ fontSize: 11.5, color: colors.sub, fontWeight: '700' }}>
              情景 {done ? '已完成' : `第 ${(turn.step ?? 0) + 1} 步`}
            </AppText>
            {done ? <Badge text={`得分 ${score}`} tone={score >= 80 ? 'green' : score >= 50 ? 'amber' : 'red'} /> : null}
          </View>

          <Card style={{ marginTop: 10 }}>
            <View style={{ flexDirection: 'row', gap: 9 }}>
              <View style={s.scenarioIcon}>
                <Ionicons name={done ? 'flag' : 'alert-circle'} size={20} color={done ? colors.green : colors.primary} />
              </View>
              <AppText style={{ flex: 1, fontSize: 14.5, fontWeight: '800', lineHeight: 23 }}>
                {turn.situation}
              </AppText>
            </View>

            {turn.feedback ? (
              <View
                style={[
                  s.feedback,
                  verdict === 'good' ? s.fbGood : verdict === 'partial' ? s.fbPartial : s.fbRisky,
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                  <Ionicons
                    name={verdict === 'good' ? 'checkmark-circle' : verdict === 'partial' ? 'alert-circle' : 'close-circle'}
                    size={14}
                    color={verdict === 'good' ? colors.green : verdict === 'partial' ? colors.amber : colors.primary}
                  />
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: verdict === 'good' ? colors.green : verdict === 'partial' ? colors.amber : colors.primary,
                    }}
                  >
                    {verdict === 'good' ? '处置正确' : verdict === 'partial' ? '部分正确' : '需要改进'}
                  </Text>
                </View>
                <AppText style={{ fontSize: 12, color: colors.sub, lineHeight: 19 }}>{turn.feedback.text}</AppText>
              </View>
            ) : null}

            {done ? (
              <View style={{ marginTop: 14 }}>
                <View style={s.scoreBox}>
                  <Text style={{ fontSize: 40, fontWeight: '800', color: colors.primary }}>{score}</Text>
                  <Text style={{ fontSize: 11, color: colors.sub, marginTop: 2 }}>综合得分</Text>
                </View>
                {turn.debrief ? (
                  <View style={{ marginTop: 12 }}>
                    <AppText style={{ fontSize: 12.5, fontWeight: '800', marginBottom: 6 }}>复盘建议</AppText>
                    <AppText style={{ fontSize: 12, color: colors.sub, lineHeight: 20 }}>{turn.debrief}</AppText>
                  </View>
                ) : null}
                <Btn label="再练一次" loading={starting} onPress={again} style={{ marginTop: 14 }} />
                <Btn
                  label="返回"
                  variant="ghost"
                  onPress={() => (router.canGoBack() ? router.back() : router.replace('/simulations'))}
                  style={{ marginTop: 9 }}
                />
              </View>
            ) : (
              <View style={{ marginTop: 14 }}>
                <AppText style={{ fontSize: 11.5, color: colors.faint, marginBottom: 8 }}>你会怎么做？</AppText>
                {(turn.options || []).map((opt, i) => (
                  <Pressable
                    key={i}
                    onPress={() => act(opt, i)}
                    disabled={acting}
                    style={({ pressed }) => [
                      s.option,
                      pressed && { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                    ]}
                  >
                    <View style={s.optionKey}>
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.primary }}>
                        {String.fromCharCode(65 + i)}
                      </Text>
                    </View>
                    <AppText style={{ flex: 1, fontSize: 12.5, lineHeight: 19, color: colors.ink }}>{opt}</AppText>
                    {acting && picked === i ? <ActivityIndicator size="small" color={colors.primary} /> : null}
                  </Pressable>
                ))}
              </View>
            )}
          </Card>
        </>
      ) : (
        <>
          <LinearGradient
            colors={[colors.teal, colors.tealDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.hero}
          >
            <Text style={{ fontSize: 42 }}>{detail.icon || '🚨'}</Text>
            <Text style={s.heroTitle}>{detail.title || '情景演练'}</Text>
            <Text style={s.heroSummary}>{detail.summary || '准备好后开始演练。'}</Text>
            <View style={s.heroTags}>
              <View style={s.heroTag}>
                <Ionicons name="speedometer" size={12} color="#fff" />
                <Text style={s.heroTagText}>{detail.difficulty || '基础'}</Text>
              </View>
              <View style={s.heroTag}>
                <Ionicons name="time" size={12} color="#fff" />
                <Text style={s.heroTagText}>{detail.minutes || 4} 分钟</Text>
              </View>
              <View style={s.heroTag}>
                <Ionicons name="git-branch" size={12} color="#fff" />
                <Text style={s.heroTagText}>多轮决策</Text>
              </View>
            </View>
          </LinearGradient>

          <Card style={{ marginTop: 14 }}>
            <AppText style={{ fontSize: 13.5, fontWeight: '800', marginBottom: 9 }}>演练说明</AppText>
            {GUIDE.map((it, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 7 }}>
                <View style={s.num}>
                  <Text style={{ fontSize: 9.5, color: colors.teal, fontWeight: '800' }}>{i + 1}</Text>
                </View>
                <AppText style={{ flex: 1, fontSize: 12, color: colors.sub, lineHeight: 19 }}>{it}</AppText>
              </View>
            ))}
          </Card>

          {notice ? (
            <View style={s.notice}>
              <Ionicons name="warning" size={15} color={colors.amber} />
              <AppText style={{ flex: 1, fontSize: 12, color: colors.amber, lineHeight: 18 }}>{notice}</AppText>
            </View>
          ) : null}

          <Btn label={starting ? '准备中…' : '开始演练'} onPress={start} loading={starting} style={{ marginTop: 18 }} />
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: {
    borderRadius: radius.xl,
    padding: 20,
    alignItems: 'center',
    overflow: 'hidden',
    ...shadow.float,
  },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 8 },
  heroSummary: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11.5,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
  },
  heroTags: { flexDirection: 'row', gap: 7, marginTop: 14 },
  heroTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  heroTagText: { color: '#fff', fontSize: 9.5, fontWeight: '700' },
  num: {
    width: 19,
    height: 19,
    borderRadius: 7,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.amberSoft,
    borderRadius: radius.md,
    padding: 11,
    marginTop: 14,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  scenarioIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F7F8F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedback: { borderRadius: radius.md, padding: 11, marginTop: 12 },
  fbGood: { backgroundColor: colors.greenSoft },
  fbPartial: { backgroundColor: colors.amberSoft },
  fbRisky: { backgroundColor: colors.primarySoft },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 11,
    marginBottom: 8,
  },
  optionKey: {
    width: 23,
    height: 23,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBox: {
    alignItems: 'center',
    backgroundColor: colors.primarySoft,
    borderRadius: 16,
    paddingVertical: 16,
  },
});
