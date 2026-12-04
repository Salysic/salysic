import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Badge, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { colors, shadow } from '@/theme';

type Reply = {
  title: string; category: string; severity: string; summary: string; steps: string[];
  warning: string; suggestions: { id: string; title: string; icon: string }[];
  source: string; aiEnabled: boolean;
};
type Msg = { role: 'user' | 'bot'; text?: string; reply?: Reply };

const QUICK = ['有人倒地没有呼吸', '吃东西噎住了怎么办', '手臂大量出血', '老人突然说话含糊'];

export default function Assistant() {
  const router = useRouter();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [msgs, setMsgs] = useState<Msg[]>([{
    role: 'bot',
    reply: {
      title: '急救助手', category: '随时待命', severity: 'info',
      summary: '我是智护方舟急救助手，可以为您提供分步急救指导。请描述现场情况，情况危急请立即拨打 120。',
      steps: [], warning: '', suggestions: [], source: 'local', aiEnabled: false
    }
  }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiOn, setAiOn] = useState(false);
  const scrollRef = useRef<any>(null);
  const started = useRef(false);

  useEffect(() => {
    api<{ enabled: boolean }>('/assistant/status').then((s) => setAiOn(!!s.enabled)).catch(() => { });
  }, []);

  useEffect(() => {
    if (q && !started.current) { started.current = true; ask(String(q)); }
  }, [q]);

  const scrollDown = () => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

  const ask = async (text: string) => {
    const question = String(text || '').trim();
    if (!question || busy) return;
    setInput('');
    const history = msgs.filter((m) => m.role === 'user' ? m.text : m.reply).map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      text: m.role === 'user' ? m.text : `${m.reply?.title}。${m.reply?.summary}`
    }));
    setMsgs((m) => [...m, { role: 'user', text: question }]);
    setBusy(true);
    scrollDown();
    try {
      const reply = await api<Reply>('/assistant/ask', { method: 'POST', body: { question, history } });
      setMsgs((m) => [...m, { role: 'bot', reply }]);
      setAiOn(!!reply.aiEnabled);
    } catch (e: any) {
      setMsgs((m) => [...m, { role: 'bot', reply: {
        title: '暂时无法回答', category: '网络异常', severity: 'warning',
        summary: e?.message || '请稍后重试，紧急情况请立即拨打 120。',
        steps: [], warning: '', suggestions: [], source: 'local', aiEnabled: false
      } }]);
    } finally {
      setBusy(false);
      scrollDown();
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <TopBar title="急救助手" subtitle={aiOn ? 'AI 实时指导 · DeepSeek' : '本地急救知识库 · 即时响应'}
        right={<Badge text={aiOn ? 'AI 在线' : '本地知识'} tone={aiOn ? 'teal' : 'gray'} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
          {msgs.map((m, i) => m.role === 'user' ? (
            <View key={i} style={styles.userRow}>
              <View style={styles.userBubble}><Text style={{ color: '#fff', fontSize: 13.5, lineHeight: 21 }}>{m.text}</Text></View>
            </View>
          ) : (
            <View key={i} style={styles.botRow}>
              <View style={styles.botAvatar}><Ionicons name="sparkles" size={16} color="#fff" /></View>
              <View style={styles.botBubble}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <Text style={{ fontSize: 15, fontWeight: '900', flexShrink: 1 }}>{m.reply?.title}</Text>
                  {!!m.reply?.category && <Badge text={m.reply.category} tone={m.reply.severity === 'critical' ? 'red' : m.reply.severity === 'warning' ? 'amber' : 'teal'} />}
                </View>
                <Text style={{ fontSize: 12.5, color: colors.sub, lineHeight: 20, marginTop: 7 }}>{m.reply?.summary}</Text>
                {!!m.reply?.steps?.length && (
                  <View style={{ marginTop: 11 }}>
                    {m.reply.steps.map((s, idx) => (
                      <View key={idx} style={styles.stepRow}>
                        <View style={styles.stepNum}><Text style={{ fontSize: 10, color: colors.primary, fontWeight: '900' }}>{idx + 1}</Text></View>
                        <Text style={{ flex: 1, fontSize: 12.5, lineHeight: 20, color: colors.ink }}>{s}</Text>
                      </View>
                    ))}
                  </View>
                )}
                {!!m.reply?.warning && (
                  <View style={styles.warn}>
                    <Ionicons name="warning" size={14} color={colors.amber} />
                    <Text style={{ flex: 1, fontSize: 11, color: '#92500A', lineHeight: 17 }}>{m.reply.warning}</Text>
                  </View>
                )}
                {!!m.reply?.suggestions?.length && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 11 }}>
                    {m.reply.suggestions.map((s) => (
                      <Pressable key={s.id} onPress={() => ask(s.title)} style={styles.sugg}>
                        <Text style={{ fontSize: 10.5, color: colors.primary, fontWeight: '700' }}>{s.icon} {s.title}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 }}>
                  <Ionicons name="shield-checkmark" size={11} color={colors.faint} />
                  <Text style={{ fontSize: 9, color: colors.faint }}>{m.reply?.source === 'ai' ? 'AI 生成 · 仅供参考' : '本地知识库 · 仅供参考'} · 紧急情况请拨打 120</Text>
                </View>
              </View>
            </View>
          ))}
          {busy && (
            <View style={styles.botRow}>
              <View style={styles.botAvatar}><Ionicons name="sparkles" size={16} color="#fff" /></View>
              <View style={[styles.botBubble, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
                <View style={styles.typingDot} /><View style={styles.typingDot} /><View style={styles.typingDot} />
                <Text style={{ fontSize: 11, color: colors.faint, marginLeft: 4 }}>正在分析</Text>
              </View>
            </View>
          )}
          {msgs.length <= 1 && (
            <View style={{ marginTop: 18, marginLeft: 44 }}>
              <Text style={{ fontSize: 11, color: colors.faint, marginBottom: 8 }}>常见问题</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                {QUICK.map((qk) => (
                  <Pressable key={qk} onPress={() => ask(qk)} style={styles.quick}><Text style={{ fontSize: 11.5, color: colors.ink }}>{qk}</Text></Pressable>
                ))}
              </View>
              <Pressable onPress={() => router.push('/simulations')} style={styles.simLink}>
                <Ionicons name="game-controller" size={16} color={colors.teal} />
                <Text style={{ fontSize: 12, color: colors.tealDark, fontWeight: '800', flex: 1 }}>进入情景演练，练习现场决策</Text>
                <Ionicons name="chevron-forward" size={15} color={colors.teal} />
              </Pressable>
            </View>
          )}
        </ScrollView>

        <View style={styles.inputBar}>
          <TextInput
            value={input} onChangeText={setInput} placeholder="描述症状或现场情况…" placeholderTextColor={colors.faint}
            style={styles.input} multiline onSubmitEditing={() => ask(input)} returnKeyType="send"
          />
          <Pressable onPress={() => ask(input)} disabled={busy || !input.trim()} style={[styles.send, { opacity: busy || !input.trim() ? 0.4 : 1 }]}>
            <Ionicons name="arrow-up" size={19} color="#fff" />
          </Pressable>
        </View>
        <Text style={{ textAlign: 'center', fontSize: 9, color: colors.faint, paddingBottom: 6 }}>AI 建议不能替代专业医疗救治 · 紧急情况请拨打 120</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  userRow: { alignItems: 'flex-end', marginBottom: 14 },
  userBubble: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderBottomRightRadius: 5, maxWidth: '82%' },
  botRow: { flexDirection: 'row', gap: 8, marginBottom: 16, alignItems: 'flex-start' },
  botAvatar: { width: 32, height: 32, borderRadius: 11, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  botBubble: { flex: 1, backgroundColor: '#fff', borderRadius: 16, borderTopLeftRadius: 5, padding: 13, ...shadow.card },
  stepRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  stepNum: { width: 19, height: 19, borderRadius: 7, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  warn: { flexDirection: 'row', gap: 6, backgroundColor: colors.amberSoft, borderRadius: 9, padding: 9, marginTop: 10 },
  sugg: { backgroundColor: colors.primarySoft, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  typingDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.faint },
  quick: { backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 11, paddingVertical: 8, borderWidth: 1, borderColor: colors.line },
  simLink: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.tealSoft, borderRadius: 12, padding: 11, marginTop: 12 },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: colors.line },
  input: { flex: 1, minHeight: 42, maxHeight: 100, backgroundColor: '#F5F6F8', borderRadius: 13, paddingHorizontal: 13, paddingTop: 11, paddingBottom: 10, fontSize: 13.5, color: colors.ink },
  send: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }
});
