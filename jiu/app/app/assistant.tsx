import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppText, Badge, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { colors, radius, shadow } from '../theme';

type Reply = {
  title?: string;
  category?: string;
  severity?: string;
  summary?: string;
  steps?: string[];
  warning?: string;
  suggestions?: { id?: string; icon?: string; title?: string }[];
  source?: string;
  aiEnabled?: boolean;
};

type Msg = { role: 'user'; text: string } | { role: 'bot'; reply: Reply };

const QUICK = ['有人倒地没有呼吸', '吃东西噎住了怎么办', '手臂大量出血', '老人突然说话含糊'];

const WELCOME: Reply = {
  title: '急救助手',
  category: '随时待命',
  severity: 'info',
  summary: '我是智护方舟急救助手，可以为您提供分步急救指导。请描述现场情况，情况危急请立即拨打 120。',
  steps: [],
  warning: '',
  suggestions: [],
  source: 'local',
  aiEnabled: false,
};

function pick(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || '' : value || '';
}

function errText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function AssistantScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const q = pick(params.q);
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'bot', reply: WELCOME }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiOn, setAiOn] = useState(false);
  const listRef = useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const asked = useRef(false);

  const scrollToEnd = useCallback(() => {
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  }, []);

  const ask = useCallback(
    async (raw: string) => {
      const question = String(raw || '').trim();
      if (!question || busy) return;
      setInput('');
      const history = msgs
        .filter((m) => (m.role === 'user' ? !!m.text : !!m.reply))
        .map((m) =>
          m.role === 'user'
            ? { role: 'user', text: m.text }
            : { role: 'assistant', text: `${m.reply?.title}。${m.reply?.summary}` }
        );
      setMsgs((prev) => [...prev, { role: 'user', text: question }]);
      setBusy(true);
      scrollToEnd();
      try {
        const reply = await api<Reply>('/assistant/ask', {
          method: 'POST',
          body: { question, history },
        });
        setMsgs((prev) => [...prev, { role: 'bot', reply }]);
        setAiOn(!!reply.aiEnabled);
      } catch (err) {
        setMsgs((prev) => [
          ...prev,
          {
            role: 'bot',
            reply: {
              title: '暂时无法回答',
              category: '网络异常',
              severity: 'warning',
              summary: errText(err, '请稍后重试，紧急情况请立即拨打 120。'),
              steps: [],
              warning: '',
              suggestions: [],
              source: 'local',
              aiEnabled: false,
            },
          },
        ]);
      } finally {
        setBusy(false);
        scrollToEnd();
      }
    },
    [busy, msgs, scrollToEnd]
  );

  useEffect(() => {
    api<{ enabled?: boolean }>('/assistant/status')
      .then((d) => setAiOn(!!d.enabled))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (q && !asked.current) {
      asked.current = true;
      ask(q);
    }
  }, [q, ask]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar
        title="急救助手"
        subtitle={aiOn ? 'AI 实时指导 · DeepSeek' : '本地急救知识库 · 即时响应'}
        right={<Badge text={aiOn ? 'AI 在线' : '本地知识'} tone={aiOn ? 'teal' : 'gray'} />}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={listRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingBottom: 12 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {msgs.map((m, i) => {
            if (m.role === 'user') {
              return (
                <View key={i} style={s.userRow}>
                  <View style={s.userBubble}>
                    <Text style={{ color: '#fff', fontSize: 13.5, lineHeight: 21 }}>{m.text}</Text>
                  </View>
                </View>
              );
            }
            const reply = m.reply;
            return (
              <View key={i} style={s.botRow}>
                <View style={s.botAvatar}>
                  <Ionicons name="sparkles" size={16} color="#fff" />
                </View>
                <View style={s.botBubble}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <AppText style={{ fontSize: 15, fontWeight: '800', flexShrink: 1 }}>{reply.title}</AppText>
                    {reply.category ? (
                      <Badge
                        text={reply.category}
                        tone={
                          reply.severity === 'critical' ? 'red' : reply.severity === 'warning' ? 'amber' : 'teal'
                        }
                      />
                    ) : null}
                  </View>
                  <AppText style={{ fontSize: 12.5, color: colors.sub, lineHeight: 20, marginTop: 7 }}>
                    {reply.summary}
                  </AppText>
                  {reply.steps && reply.steps.length > 0 ? (
                    <View style={{ marginTop: 11 }}>
                      {reply.steps.map((step, idx) => (
                        <View key={idx} style={s.stepRow}>
                          <View style={s.stepNum}>
                            <Text style={{ fontSize: 10, color: colors.primary, fontWeight: '800' }}>{idx + 1}</Text>
                          </View>
                          <AppText style={{ flex: 1, fontSize: 12.5, lineHeight: 20, color: colors.ink }}>
                            {step}
                          </AppText>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {reply.warning ? (
                    <View style={s.warn}>
                      <Ionicons name="warning" size={14} color={colors.amber} />
                      <AppText style={{ flex: 1, fontSize: 11, color: colors.amber, lineHeight: 17 }}>
                        {reply.warning}
                      </AppText>
                    </View>
                  ) : null}
                  {reply.suggestions && reply.suggestions.length > 0 ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 11 }}>
                      {reply.suggestions
                        .filter((sg) => !!sg.title)
                        .map((sg, idx) => (
                          <Pressable key={sg.id || idx} onPress={() => ask(sg.title || '')} style={s.sugg}>
                            <Text style={{ fontSize: 10.5, color: colors.primary, fontWeight: '700' }}>
                              {sg.icon ? `${sg.icon} ` : ''}
                              {sg.title}
                            </Text>
                          </Pressable>
                        ))}
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 }}>
                    <Ionicons name="shield-checkmark" size={11} color={colors.faint} />
                    <Text style={{ fontSize: 9, color: colors.faint }}>
                      {reply.source === 'ai' ? 'AI 生成 · 仅供参考' : '本地知识库 · 仅供参考'} · 紧急情况请拨打 120
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}

          {busy ? (
            <View style={s.botRow}>
              <View style={s.botAvatar}>
                <Ionicons name="sparkles" size={16} color="#fff" />
              </View>
              <View style={[s.botBubble, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                <View style={s.typingDot} />
                <View style={s.typingDot} />
                <View style={s.typingDot} />
                <AppText style={{ fontSize: 11, color: colors.faint, marginLeft: 4 }}>正在分析</AppText>
              </View>
            </View>
          ) : null}

          {msgs.length <= 1 ? (
            <View style={{ marginTop: 18, marginLeft: 44 }}>
              <AppText style={{ fontSize: 11, color: colors.faint, marginBottom: 8 }}>常见问题</AppText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                {QUICK.map((it) => (
                  <Pressable key={it} onPress={() => ask(it)} style={s.quick}>
                    <Text style={{ fontSize: 11.5, color: colors.ink }}>{it}</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={() => router.push('/simulations')} style={s.simLink}>
                <Ionicons name="game-controller" size={16} color={colors.teal} />
                <Text style={{ fontSize: 12, color: colors.tealDark, fontWeight: '800', flex: 1 }}>
                  进入情景演练，练习现场决策
                </Text>
                <Ionicons name="chevron-forward" size={15} color={colors.teal} />
              </Pressable>
            </View>
          ) : null}
        </ScrollView>

        <View style={s.inputBar}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="描述症状或现场情况…"
            placeholderTextColor={colors.faint}
            style={s.input}
            multiline
            onSubmitEditing={() => ask(input)}
            returnKeyType="send"
          />
          <Pressable
            onPress={() => ask(input)}
            disabled={busy || !input.trim()}
            style={[s.send, { opacity: busy || !input.trim() ? 0.4 : 1 }]}
          >
            <Ionicons name="arrow-up" size={19} color="#fff" />
          </Pressable>
        </View>
        <Text style={{ textAlign: 'center', fontSize: 9, color: colors.faint, paddingBottom: 6 }}>
          AI 建议不能替代专业医疗救治 · 紧急情况请拨打 120
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  userRow: { alignItems: 'flex-end', marginBottom: 14 },
  userBubble: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderBottomRightRadius: 5,
    maxWidth: '82%',
  },
  botRow: { flexDirection: 'row', gap: 8, marginBottom: 16, alignItems: 'flex-start' },
  botAvatar: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  botBubble: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderTopLeftRadius: 5,
    padding: 13,
    ...shadow.card,
  },
  stepRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  stepNum: {
    width: 19,
    height: 19,
    borderRadius: 7,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  warn: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: colors.amberSoft,
    borderRadius: radius.sm,
    padding: 9,
    marginTop: 10,
  },
  sugg: {
    backgroundColor: colors.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  typingDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.faint },
  quick: {
    backgroundColor: '#fff',
    borderRadius: radius.sm,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.line,
  },
  simLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.tealSoft,
    borderRadius: radius.md,
    padding: 11,
    marginTop: 12,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 6,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: '#F5F6F8',
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingTop: 11,
    paddingBottom: 10,
    fontSize: 13.5,
    color: colors.ink,
  },
  send: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
