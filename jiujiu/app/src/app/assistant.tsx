import React, { useEffect, useRef, useState } from 'react';
import { View, TextInput, Pressable, StyleSheet } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { api, showApiError, AssistantScenario, AssistantReply } from '../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner } from '../components/UI';
import { palette, spacing, radius, font } from '../theme';

type Message = { role: 'user'; text: string } | { role: 'bot'; reply: AssistantReply };

export default function Assistant() {
  const { care } = useAuth();
  const [scenarios, setScenarios] = useState<AssistantScenario[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<any>(null);

  useEffect(() => {
    api.assistantScenarios()
      .then((d) => setScenarios(d.items))
      .catch(() => setScenarios([]));
  }, []);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || sending) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setSending(true);
    try {
      const reply = await api.assistantAsk(q);
      setMessages((m) => [...m, { role: 'bot', reply }]);
    } catch (e) {
      showApiError(e, '获取建议失败');
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen care={care}>
      <Card style={{ backgroundColor: palette.warningSoft }}>
        <Txt variant="bold" style={{ color: palette.warning }}>急救提示</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          本助手提供现场初步处置建议，不能替代专业医疗。情况紧急请立即拨打 120。
        </Txt>
      </Card>

      {messages.length === 0 ? (
        <Card>
          <Txt variant="bold" style={{ marginBottom: spacing.sm }}>常见急救场景</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {scenarios.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => ask(s.title)}
                style={styles.chip}
              >
                <Txt variant="caption" style={{ fontSize: font.small }}>
                  {s.icon} {s.title}
                </Txt>
              </Pressable>
            ))}
          </View>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
            也可以直接描述患者情况，例如“老人突然倒地没有呼吸”。
          </Txt>
        </Card>
      ) : (
        messages.map((m, i) =>
          m.role === 'user' ? (
            <View key={i} style={{ alignItems: 'flex-end', marginBottom: spacing.sm }}>
              <View style={styles.userBubble}>
                <Txt style={{ color: '#fff' }}>{m.text}</Txt>
              </View>
            </View>
          ) : (
            <Card key={i}>
              {m.reply.matched && m.reply.title ? (
                <>
                  <Row>
                    <Txt variant="bold">{m.reply.title}</Txt>
                    {!!m.reply.category && <Badge label={m.reply.category} tone="primary" />}
                  </Row>
                  {!!m.reply.summary && (
                    <Txt variant="body" style={{ marginTop: spacing.sm }}>{m.reply.summary}</Txt>
                  )}
                  {(m.reply.steps || []).map((step, idx) => (
                    <View key={idx} style={{ flexDirection: 'row', marginTop: spacing.sm }}>
                      <Txt variant="bold" style={{ color: palette.primary, marginRight: spacing.sm }}>{idx + 1}</Txt>
                      <Txt variant="body" style={{ flex: 1 }}>{step}</Txt>
                    </View>
                  ))}
                  {!!m.reply.warning && (
                    <View style={styles.warn}>
                      <Txt variant="caption" style={{ color: palette.danger }}>注意：{m.reply.warning}</Txt>
                    </View>
                  )}
                </>
              ) : (
                <Txt variant="body">{m.reply.reply}</Txt>
              )}
              {m.reply.suggestions.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.md }}>
                  {m.reply.suggestions.slice(0, 6).map((s) => (
                    <Pressable key={s.id} onPress={() => ask(s.title)} style={styles.chip}>
                      <Txt variant="caption">{s.icon} {s.title}</Txt>
                    </Pressable>
                  ))}
                </View>
              )}
            </Card>
          )
        )
      )}

      {sending && <Spinner label="正在整理急救建议…" />}

      <Card>
        <Row style={{ alignItems: 'flex-end' }}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="描述患者情况或输入问题"
            placeholderTextColor="#B0B7C3"
            style={styles.input}
            multiline
            onSubmitEditing={() => ask(input)}
          />
          <Button title="发送" style={{ marginLeft: spacing.sm, paddingHorizontal: spacing.lg }} loading={sending} onPress={() => ask(input)} />
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
          以上内容仅作科普与初步处置参考。
        </Txt>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderWidth: 1, borderColor: palette.border, backgroundColor: '#fff',
    borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    marginRight: spacing.sm, marginBottom: spacing.sm
  },
  userBubble: {
    backgroundColor: palette.primary, borderRadius: radius.lg,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, maxWidth: '85%'
  },
  warn: {
    marginTop: spacing.sm, backgroundColor: palette.dangerSoft,
    borderRadius: radius.md, padding: spacing.sm
  },
  input: {
    flex: 1, minHeight: 44, maxHeight: 110, borderWidth: 1, borderColor: palette.border,
    borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    backgroundColor: '#fff', fontSize: font.body, color: palette.ink
  }
});
