import React, { useEffect, useRef, useState } from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import {
  api, showApiError, AssistantScenario, AssistantReply, SimulationItem, SimulationTurn
} from '../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner } from '../components/UI';
import { Icon } from '../components/Icons';
import { palette, spacing, radius, font, tints } from '../theme';

type Msg = { role: 'user'; text: string } | { role: 'bot'; reply: AssistantReply };
type SimLog = { kind: 'coach' | 'user'; text: string; feedback?: SimulationTurn['feedback']; options?: string[] };

const SEVERITY: Record<string, { label: string; tone: 'danger' | 'warning' | 'success' }> = {
  critical: { label: '危急 · 立即拨打 120', tone: 'danger' },
  urgent: { label: '需尽快处置', tone: 'warning' },
  info: { label: '常规处置', tone: 'success' }
};
const VERDICT: Record<string, { label: string; color: string; bg: string }> = {
  good: { label: '处置正确', color: palette.success, bg: palette.successSoft },
  partial: { label: '部分正确', color: palette.warning, bg: palette.warningSoft },
  risky: { label: '存在风险', color: palette.danger, bg: palette.dangerSoft }
};

export default function Assistant() {
  const { care } = useAuth();
  const [mode, setMode] = useState<'chat' | 'sim'>('chat');
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [aiModel, setAiModel] = useState('');

  const [scenarios, setScenarios] = useState<AssistantScenario[]>([]);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const [sims, setSims] = useState<SimulationItem[]>([]);
  const [active, setActive] = useState<SimulationItem | null>(null);
  const [runId, setRunId] = useState('');
  const [logs, setLogs] = useState<SimLog[]>([]);
  const [turn, setTurn] = useState<SimulationTurn | null>(null);
  const [simBusy, setSimBusy] = useState(false);

  const scrollRef = useRef<any>(null);

  useEffect(() => {
    api.assistantScenarios()
      .then((d) => {
        setScenarios(d.items);
        setAiReady(!!d.ai?.enabled);
        setAiModel(d.ai?.model || '');
      })
      .catch(() => setScenarios([]));
    api.simulations().then((d) => setSims(d.items)).catch(() => setSims([]));
  }, []);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || sending) return;
    const history = messages.map((m) => (m.role === 'user' ? { role: 'user' as const, text: m.text } : { role: 'bot' as const, text: m.reply.reply || m.reply.summary || '' }));
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setSending(true);
    try {
      const reply = await api.assistantAsk(q, history);
      setMessages((m) => [...m, { role: 'bot', reply }]);
      if (typeof reply.aiEnabled === 'boolean') setAiReady(reply.aiEnabled);
    } catch (e) {
      showApiError(e, '获取建议失败');
    } finally {
      setSending(false);
    }
  };

  const startSim = async (s: SimulationItem) => {
    setActive(s);
    setLogs([]);
    setTurn(null);
    setSimBusy(true);
    try {
      const d = await api.simulationStart(s.id);
      setRunId(d.runId);
      setTurn(d.turn);
      setLogs([{ kind: 'coach', text: d.turn.situation, options: d.turn.options }]);
    } catch (e) {
      showApiError(e, '启动情景失败');
      setActive(null);
    } finally {
      setSimBusy(false);
    }
  };

  const act = async (action: string) => {
    if (!active || !turn || turn.done || simBusy) return;
    const text = action.trim();
    if (!text) return;
    setSimBusy(true);
    setLogs((l) => [...l, { kind: 'user', text }]);
    setTurn(null);
    try {
      const d = await api.simulationTurn(active.id, runId, text);
      setTurn(d.turn);
      setLogs((l) => {
        const next = [...l];
        if (d.turn.feedback) next.push({ kind: 'coach', text: d.turn.feedback.text, feedback: d.turn.feedback });
        next.push({ kind: 'coach', text: d.turn.done ? '演练结束' : d.turn.situation, options: d.turn.options });
        return next;
      });
    } catch (e) {
      showApiError(e, '情景推进失败');
    } finally {
      setSimBusy(false);
    }
  };

  const exitSim = () => {
    setActive(null);
    setTurn(null);
    setLogs([]);
    setRunId('');
  };

  const header = (
    <View style={{ marginBottom: spacing.md }}>
      <Txt variant="label" style={{ color: palette.primary }}>FIRST AID COPILOT</Txt>
      <Txt variant="display" style={{ marginTop: 2 }}>急救助手</Txt>
      <Row style={{ marginTop: 6 }}>
        <Txt variant="caption">AI 现场判断 · 分步处置 · 情景演练</Txt>
        <View style={styles.aiPill}>
          <View style={[styles.dot, { backgroundColor: aiReady ? palette.success : palette.warning }]} />
          <Txt style={{ fontSize: 10, color: aiReady ? palette.success : palette.warning, fontWeight: '700' }}>
            {aiReady ? `AI 已接入${aiModel ? ' · ' + aiModel : ''}` : '本地知识库模式'}
          </Txt>
        </View>
      </Row>
    </View>
  );

  const switcher = (
    <View style={styles.segment}>
      {[
        { key: 'chat' as const, label: 'AI 问诊', icon: 'assistant' as const },
        { key: 'sim' as const, label: '情景体验', icon: 'quiz' as const }
      ].map((t) => {
        const on = mode === t.key;
        return (
          <Pressable key={t.key} onPress={() => setMode(t.key)} style={[styles.segmentBtn, on && styles.segmentOn]}>
            <Icon name={t.icon} size={15} color={on ? palette.primary : palette.muted} />
            <Txt style={{ marginLeft: 6, fontSize: 12.5, fontWeight: on ? '800' : '600', color: on ? palette.primary : palette.muted }}>{t.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Screen care={care} style={{ paddingBottom: 40 }}>
      {header}
      {switcher}

      {mode === 'chat' ? (
        <>
          <Card style={{ backgroundColor: palette.warningSoft, paddingVertical: spacing.md }}>
            <Row>
              <Txt variant="bold" style={{ color: palette.warning }}>现场安全优先</Txt>
              <Badge label="不能替代 120" tone="warning" />
            </Row>
            <Txt variant="caption" style={{ color: palette.text, marginTop: 4, lineHeight: 19 }}>
              描述患者意识、呼吸、受伤部位与发生时间，AI 会给出分步处置建议；危急情况请立即拨打 120。
            </Txt>
          </Card>

          {messages.length === 0 ? (
            <Card>
              <Txt variant="bold" style={{ marginBottom: spacing.sm }}>常见急救场景</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {scenarios.map((s) => (
                  <Pressable key={s.id} onPress={() => ask(s.title)} style={styles.chip}>
                    <Txt style={{ fontSize: font.small }}>{s.icon} {s.title}</Txt>
                  </Pressable>
                ))}
              </View>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm, lineHeight: 18 }}>
                也可以直接描述，例如“老人突然倒地没有呼吸”“孩子被开水烫到起泡”。
              </Txt>
            </Card>
          ) : (
            messages.map((m, i) =>
              m.role === 'user' ? (
                <View key={i} style={{ alignItems: 'flex-end', marginBottom: spacing.sm }}>
                  <View style={styles.userBubble}>
                    <Txt style={{ color: '#fff', lineHeight: 21 }}>{m.text}</Txt>
                  </View>
                </View>
              ) : (
                <Card key={i}>
                  {(m.reply.severity || m.reply.title) && (
                    <Row style={{ marginBottom: spacing.sm }}>
                      <Txt variant="bold" style={{ flex: 1 }}>{m.reply.title || '急救建议'}</Txt>
                      {m.reply.severity && SEVERITY[m.reply.severity] && (
                        <Badge label={SEVERITY[m.reply.severity].label} tone={SEVERITY[m.reply.severity].tone} />
                      )}
                    </Row>
                  )}
                  {!!m.reply.category && (
                    <Txt variant="caption" style={{ color: palette.primary, fontWeight: '700', marginBottom: 4 }}>{m.reply.category}</Txt>
                  )}
                  {!!m.reply.summary && <Txt variant="body" style={{ lineHeight: 22 }}>{m.reply.summary}</Txt>}
                  {(m.reply.steps || []).length > 0 && (
                    <View style={{ marginTop: spacing.sm }}>
                      {(m.reply.steps || []).map((step, idx) => (
                        <View key={idx} style={{ flexDirection: 'row', marginTop: spacing.sm }}>
                          <View style={styles.stepNo}><Txt style={{ color: '#fff', fontSize: 10.5, fontWeight: '800' }}>{idx + 1}</Txt></View>
                          <Txt variant="body" style={{ flex: 1, lineHeight: 21 }}>{step}</Txt>
                        </View>
                      ))}
                    </View>
                  )}
                  {!!m.reply.reply && !m.reply.title && <Txt variant="body" style={{ lineHeight: 21 }}>{m.reply.reply}</Txt>}
                  {!!m.reply.warning && (
                    <View style={styles.warn}>
                      <Txt style={{ color: palette.danger, fontSize: 12, lineHeight: 18 }}>注意：{m.reply.warning}</Txt>
                    </View>
                  )}
                  {m.reply.suggestions.length > 0 && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.md }}>
                      {m.reply.suggestions.slice(0, 6).map((s) => (
                        <Pressable key={s.id} onPress={() => ask(s.title)} style={styles.chip}>
                          <Txt style={{ fontSize: font.small }}>{s.icon} {s.title}</Txt>
                        </Pressable>
                      ))}
                    </View>
                  )}
                  {m.reply.source === 'ai' && (
                    <Txt style={{ fontSize: 9.5, color: palette.muted, marginTop: spacing.sm }}>由 DeepSeek 生成 · 仅作现场初步处置参考</Txt>
                  )}
                </Card>
              )
            )
          )}

          {sending && <Spinner label="AI 正在分析现场情况…" />}

          <Card>
            <Row style={{ alignItems: 'flex-end' }}>
              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder="描述患者情况，例如：老人倒地没有呼吸"
                placeholderTextColor="#A8AEBA"
                style={styles.input}
                multiline
                onSubmitEditing={() => ask(input)}
              />
              <Button title="发送" style={{ marginLeft: spacing.sm, paddingHorizontal: spacing.lg }} loading={sending} onPress={() => ask(input)} />
            </Row>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
              以上内容仅作科普与初步处置参考，紧急情况请立即拨打 120。
            </Txt>
          </Card>
        </>
      ) : active ? (
        <>
          <Card style={{ paddingVertical: spacing.md }}>
            <Row>
              <Pressable onPress={exitSim} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Icon name="chevron" size={15} color={palette.muted} />
                <Txt variant="caption" style={{ marginLeft: 2 }}>退出演练</Txt>
              </Pressable>
              <Badge label={`${active.icon} ${active.difficulty} · ${active.minutes} 分钟`} tone="primary" />
            </Row>
            <Txt variant="bold" style={{ fontSize: 18, marginTop: spacing.sm }}>{active.title}</Txt>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: 3, lineHeight: 18 }}>{active.summary}</Txt>
          </Card>

          {logs.map((l, i) =>
            l.kind === 'user' ? (
              <View key={i} style={{ alignItems: 'flex-end', marginBottom: spacing.sm }}>
                <View style={styles.userBubble}><Txt style={{ color: '#fff', lineHeight: 21 }}>{l.text}</Txt></View>
              </View>
            ) : l.feedback ? (
              <View key={i} style={[styles.feedback, { backgroundColor: VERDICT[l.feedback.verdict]?.bg || palette.line }]}>
                <Txt style={{ fontSize: 10.5, fontWeight: '800', color: VERDICT[l.feedback.verdict]?.color || palette.text, letterSpacing: 0.4 }}>
                  {VERDICT[l.feedback.verdict]?.label || '点评'}
                </Txt>
                <Txt style={{ fontSize: 12.5, color: palette.text, marginTop: 3, lineHeight: 19 }}>{l.feedback.text}</Txt>
              </View>
            ) : (
              <Card key={i} style={{ backgroundColor: i === 0 ? palette.night : palette.card }}>
                <Txt style={{ color: i === 0 ? '#B9BFCB' : palette.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1 }}>
                  {i === 0 ? '现场' : '现场变化'}
                </Txt>
                <Txt style={{ color: i === 0 ? '#FFFFFF' : palette.text, fontSize: 14.5, lineHeight: 22, marginTop: 5 }}>{l.text}</Txt>
              </Card>
            )
          )}

          {simBusy && <Spinner label="现场正在变化…" />}

          {turn?.done ? (
            <Card>
              <Txt variant="label" style={{ color: palette.primary }}>DRILL COMPLETE</Txt>
              <Row style={{ marginTop: 4 }}>
                <Txt variant="h1">演练完成</Txt>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt style={{ fontSize: 34, fontWeight: '800', color: palette.primary }}>{turn.score ?? 0}</Txt>
                  <Txt variant="caption" style={{ color: palette.muted }}>综合评分</Txt>
                </View>
              </Row>
              <View style={{ marginTop: spacing.sm }}>
                {turn.debrief.map((d, i) => (
                  <View key={i} style={{ flexDirection: 'row', marginTop: spacing.sm }}>
                    <View style={styles.stepNo}><Txt style={{ color: '#fff', fontSize: 10.5, fontWeight: '800' }}>{i + 1}</Txt></View>
                    <Txt variant="body" style={{ flex: 1, lineHeight: 21 }}>{d}</Txt>
                  </View>
                ))}
              </View>
              <Row style={{ marginTop: spacing.md }}>
                <Button title="再练一次" variant="outline" style={{ flex: 1, marginRight: spacing.sm }} onPress={() => startSim(active)} />
                <Button title="练其他情景" style={{ flex: 1 }} onPress={exitSim} />
              </Row>
            </Card>
          ) : (
            <Card>
              <Txt variant="bold" style={{ marginBottom: spacing.sm }}>你的下一步处置</Txt>
              {(turn?.options || []).map((o, i) => (
                <Pressable key={i} onPress={() => act(o)} disabled={simBusy} style={({ pressed }) => [styles.option, { opacity: pressed ? 0.7 : 1 }]}>
                  <View style={styles.optionNo}><Txt style={{ fontSize: 10.5, fontWeight: '800', color: palette.primary }}>{String.fromCharCode(65 + i)}</Txt></View>
                  <Txt style={{ flex: 1, fontSize: 13.5, lineHeight: 20 }}>{o}</Txt>
                  <Icon name="chevron" size={14} color={palette.muted} />
                </Pressable>
              ))}
              <Row style={{ alignItems: 'flex-end', marginTop: spacing.sm }}>
                <TextInput
                  value={input}
                  onChangeText={setInput}
                  placeholder="或输入你的处置动作"
                  placeholderTextColor="#A8AEBA"
                  style={styles.input}
                  multiline
                />
                <Button title="执行" style={{ marginLeft: spacing.sm }} disabled={!turn || simBusy} onPress={() => { act(input); setInput(''); }} />
              </Row>
            </Card>
          )}
        </>
      ) : (
        <>
          <Card style={{ backgroundColor: palette.primarySoft, paddingVertical: spacing.md }}>
            <Txt variant="bold" style={{ color: palette.primary }}>AI 沉浸式演练</Txt>
            <Txt variant="caption" style={{ color: palette.text, marginTop: 3, lineHeight: 19 }}>
              你来做第一目击者。系统会实时推进现场，并对每一步操作给出判定与点评。
            </Txt>
          </Card>

          {sims.map((s) => (
            <Pressable key={s.id} onPress={() => startSim(s)} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
              <Card>
                <Row>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                    <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: tints.red.bg, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md }}>
                      <Txt style={{ fontSize: 22 }}>{s.icon}</Txt>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt variant="bold" style={{ fontSize: 15.5 }}>{s.title}</Txt>
                      <Txt variant="caption" style={{ color: palette.muted, marginTop: 3 }}>{s.difficulty} · 约 {s.minutes} 分钟</Txt>
                    </View>
                  </View>
                  <Icon name="chevron" size={16} color={palette.muted} />
                </Row>
                <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm, lineHeight: 18 }}>{s.summary}</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm }}>
                  <View style={styles.dot} />
                  <Txt style={{ fontSize: 11, color: palette.primary, fontWeight: '700' }}>开始演练 →</Txt>
                </View>
              </Card>
            </Pressable>
          ))}
          {sims.length === 0 && (
            <Card><Txt variant="caption" style={{ color: palette.muted }}>情景加载中…</Txt></Card>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  aiPill: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: palette.card,
    borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: palette.primary, marginRight: 5 },
  segment: {
    flexDirection: 'row', backgroundColor: '#E9EBF0', borderRadius: radius.pill,
    padding: 3, marginBottom: spacing.md
  },
  segmentBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: radius.pill },
  segmentOn: { backgroundColor: palette.card, shadowColor: '#141821', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  chip: {
    borderWidth: 1, borderColor: palette.border, backgroundColor: '#fff',
    borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6,
    marginRight: spacing.sm, marginBottom: spacing.sm
  },
  userBubble: {
    backgroundColor: palette.primary, borderRadius: 18, borderBottomRightRadius: 6,
    paddingHorizontal: 14, paddingVertical: 10, maxWidth: '85%'
  },
  stepNo: {
    width: 20, height: 20, borderRadius: 10, backgroundColor: palette.primary,
    alignItems: 'center', justifyContent: 'center', marginRight: 9, marginTop: 1
  },
  warn: { marginTop: spacing.sm, backgroundColor: palette.dangerSoft, borderRadius: radius.md, padding: spacing.sm },
  feedback: { borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 9, marginBottom: spacing.sm },
  option: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: palette.border,
    borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 11, marginBottom: spacing.sm, backgroundColor: '#fff'
  },
  optionNo: {
    width: 22, height: 22, borderRadius: 7, backgroundColor: palette.primarySoft,
    alignItems: 'center', justifyContent: 'center', marginRight: 9
  },
  input: {
    flex: 1, minHeight: 44, maxHeight: 110, borderWidth: 1, borderColor: palette.border,
    borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    backgroundColor: '#fff', fontSize: font.body, color: palette.ink
  }
});
