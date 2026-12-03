import React, { useEffect, useState } from 'react';
import { View, Alert } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { api, showApiError, TrainingSession, TrainingRecord } from '../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner, EmptyState } from '../components/UI';
import { palette, spacing } from '../theme';
import { formatDateTime } from '../format';

const STATUS_TEXT: Record<string, string> = { open: '报名中', closed: '已截止', finished: '已结束' };

export default function Training() {
  const { care } = useAuth();
  const [sessions, setSessions] = useState<TrainingSession[] | null>(null);
  const [records, setRecords] = useState<TrainingRecord[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    try {
      const [s, m] = await Promise.all([api.trainingSessions(), api.trainingMy()]);
      setSessions(s.items);
      setRecords(m.items);
    } catch (e) {
      setSessions([]);
      showApiError(e, '加载培训失败');
    }
  };
  useEffect(() => {
    load();
  }, []);

  const enroll = async (s: TrainingSession) => {
    setBusy(s.id);
    try {
      await api.trainingEnroll(s.id);
      Alert.alert('报名成功', `已报名「${s.title}」，请按时参加。`);
      await load();
    } catch (e) {
      showApiError(e, '报名失败');
    } finally {
      setBusy(null);
    }
  };
  const cancel = async (s: TrainingSession) => {
    Alert.alert('取消报名', `确认取消「${s.title}」的报名？`, [
      { text: '再想想', style: 'cancel' },
      {
        text: '确认取消',
        style: 'destructive',
        onPress: async () => {
          setBusy(s.id);
          try {
            await api.trainingCancel(s.id);
            await load();
          } catch (e) {
            showApiError(e, '取消失败');
          } finally {
            setBusy(null);
          }
        }
      }
    ]);
  };

  return (
    <Screen care={care}>
      <Card>
        <Txt variant="h2">培训报名</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          报名参加线下急救培训，考核合格可获得培训证明
        </Txt>
      </Card>

      {records.length > 0 && (
        <Card>
          <Txt variant="bold" style={{ marginBottom: spacing.sm }}>我的培训记录</Txt>
          {records.map((r) => (
            <View key={r.id} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: palette.border }}>
              <Row>
                <Txt variant="bold" style={{ flex: 1 }} numberOfLines={1}>{r.title}</Txt>
                <Badge label={r.status === 'completed' ? '已结业' : r.status === 'cancelled' ? '已取消' : '已报名'} tone={r.status === 'completed' ? 'success' : r.status === 'cancelled' ? 'muted' : 'primary'} />
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                {formatDateTime(r.startsAt)} · {r.location || r.place}
              </Txt>
            </View>
          ))}
        </Card>
      )}

      {sessions === null ? (
        <Spinner label="加载培训期次…" />
      ) : sessions.length === 0 ? (
        <EmptyState title="暂无培训期次" hint="管理员发布培训后将在这里展示" />
      ) : (
        sessions.map((s) => {
          const full = s.remaining <= 0;
          const closed = s.status !== 'open';
          const mine = !!s.mine;
          return (
            <Card key={s.id}>
              <Row>
                <Txt variant="bold" style={{ flex: 1 }} numberOfLines={2}>{s.title}</Txt>
                <Badge label={STATUS_TEXT[s.status] || s.status} tone={closed ? 'muted' : 'success'} />
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 4 }}>
                {s.category} · {s.place}
              </Txt>
              <Txt variant="body" style={{ marginTop: spacing.sm }}>{s.description}</Txt>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
                时间：{formatDateTime(s.startsAt)} — {formatDateTime(s.endsAt)}
              </Txt>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                地点：{s.location || '—'} · 讲师：{s.teacher || '—'}
              </Txt>
              <Row style={{ marginTop: spacing.sm }}>
                <Badge label={`剩余名额 ${Math.max(0, s.remaining)}/${s.quota}`} tone={full ? 'danger' : 'primary'} />
                <Txt variant="caption" style={{ color: palette.muted }}>
                  {s.signupDeadline ? `报名截止 ${formatDateTime(s.signupDeadline)}` : '长期开放报名'}
                </Txt>
              </Row>
              <View style={{ marginTop: spacing.md }}>
                {mine ? (
                  <Button title={s.mine && s.mine.status === 'completed' ? '已结业' : '取消报名'} variant="outline" loading={busy === s.id} disabled={!!(s.mine && s.mine.status === 'completed')} onPress={() => cancel(s)} />
                ) : (
                  <Button title={closed ? '报名已结束' : full ? '名额已满' : '立即报名'} loading={busy === s.id} disabled={closed || full} onPress={() => enroll(s)} />
                )}
              </View>
            </Card>
          );
        })
      )}
    </Screen>
  );
}
