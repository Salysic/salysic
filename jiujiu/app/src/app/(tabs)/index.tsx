import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Alert } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useAuth } from '../../auth/AuthContext';
import { api, showApiError, Incident, HomeSummary, Announcement } from '../../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner, EmptyState } from '../../components/UI';
import { palette, spacing } from '../../theme';
import { statusLabel, relativeTime } from '../../format';

function rid() {
  return 'sos_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export default function Home() {
  const { user, care } = useAuth();
  const [pressing, setPressing] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [sending, setSending] = useState(false);
  const [mine, setMine] = useState<Incident[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [annIndex, setAnnIndex] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadMine = async () => {
    try {
      const d = await api.incidentsMine();
      setMine(d.items);
    } catch {
      setMine([]);
    }
  };
  const loadUnread = async () => {
    try {
      const d = await api.notifications(true);
      setUnread(d.unread);
    } catch {
      setUnread(0);
    }
  };
  const loadSummary = async () => {
    try {
      const [s, a] = await Promise.all([api.homeSummary(), api.announcements()]);
      setSummary(s);
      setAnnouncements(a.items.slice(0, 8));
    } catch {
      setSummary(null);
    }
  };
  useEffect(() => {
    loadMine();
    loadSummary();
  }, []);
  useEffect(() => {
    if (announcements.length <= 1) return;
    const t = setInterval(() => setAnnIndex((i) => (i + 1) % announcements.length), 4000);
    return () => clearInterval(t);
  }, [announcements.length]);
  useFocusEffect(
    useCallback(() => {
      loadMine();
      loadUnread();
      loadSummary();
    }, [])
  );

  const clearTimers = () => {
    if (timer.current) clearTimeout(timer.current);
    if (tick.current) clearInterval(tick.current);
    timer.current = null;
    tick.current = null;
  };

  const triggerSos = async () => {
    clearTimers();
    setPressing(false);
    setSending(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      let lat: number | undefined;
      let lng: number | undefined;
      let accuracy: number | undefined;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({});
          lat = loc.coords.latitude;
          lng = loc.coords.longitude;
          accuracy = loc.coords.accuracy ?? undefined;
        }
      } catch {
        /* 定位失败时不传坐标，由服务端按辖区兜底 */
      }
      const res = await api.incidentsCreate({ lat, lng, accuracy, source: 'app_sos' }, rid());
      Alert.alert('呼救已发出', `事件编号 ${res.incident.publicNo}，救援正在赶来。`);
      router.push('/incident/' + res.incident.id);
      loadMine();
    } catch (e) {
      showApiError(e, '呼救失败');
    } finally {
      setSending(false);
    }
  };

  const pressIn = () => {
    if (sending) return;
    setPressing(true);
    setCountdown(2);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const start = Date.now();
    tick.current = setInterval(() => {
      const left = Math.max(0, 2 - (Date.now() - start) / 1000);
      setCountdown(left);
    }, 80);
    timer.current = setTimeout(() => {
      triggerSos();
    }, 2000);
  };
  const pressOut = () => {
    if (!pressing && !sending) return;
    clearTimers();
    setPressing(false);
    setCountdown(0);
  };

  const ann = announcements.length ? announcements[annIndex % announcements.length] : null;

  return (
    <Screen care={care}>
      <Row style={{ marginBottom: spacing.md }}>
        <View>
          <Txt variant="h1">救在身边</Txt>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
            {user?.name ? `你好，${user.name}` : '邻里急救互助'}
          </Txt>
        </View>
        <Pressable
          onPress={() => router.push('/notifications')}
          style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
        >
          <Txt variant="bold">通知</Txt>
          {unread > 0 && (
            <View style={{ marginLeft: spacing.xs }}>
              <Badge label={String(unread > 99 ? '99+' : unread)} tone="danger" />
            </View>
          )}
        </Pressable>
      </Row>
      {care && (
        <Card style={{ backgroundColor: palette.warningSoft }}>
          <Txt variant="bold" style={{ color: palette.warning }}>🧓 关怀模式已开启</Txt>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
            字号与按钮已放大，便于老人操作
          </Txt>
        </Card>
      )}

      {summary && (
        <Card>
          <Txt variant="bold" style={{ marginBottom: spacing.sm }}>急救资源概览</Txt>
          <Row>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <Txt variant="h2" style={{ color: palette.primary }}>{summary.aedTotal}</Txt>
              <Txt variant="caption" style={{ color: palette.muted }}>AED 点位</Txt>
            </View>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <Txt variant="h2" style={{ color: palette.success }}>{summary.volunteerOnline}</Txt>
              <Txt variant="caption" style={{ color: palette.muted }}>在线志愿者</Txt>
            </View>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <Txt variant="h2" style={{ color: palette.warning }}>{summary.avgResponseMinutes}</Txt>
              <Txt variant="caption" style={{ color: palette.muted }}>平均响应(分)</Txt>
            </View>
            <View style={{ alignItems: 'center', flex: 1 }}>
              <Txt variant="h2" style={{ color: palette.primaryDeep }}>{summary.trainingOpen}</Txt>
              <Txt variant="caption" style={{ color: palette.muted }}>开放培训</Txt>
            </View>
          </Row>
        </Card>
      )}

      {ann && (
        <Card>
          <Row>
            <Txt variant="bold">公告</Txt>
            <Badge
              label={ann.place}
              tone={ann.level === 'warning' ? 'warning' : ann.level === 'success' ? 'success' : ann.level === 'critical' ? 'danger' : 'primary'}
            />
          </Row>
          <Pressable
            onPress={() => setAnnIndex((i) => (i + 1) % Math.max(1, announcements.length))}
            style={{ marginTop: spacing.sm }}
          >
            <Txt variant="bold" numberOfLines={2}>{ann.title}</Txt>
            {!!ann.body && (
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 4 }} numberOfLines={3}>
                {ann.body}
              </Txt>
            )}
          </Pressable>
          {announcements.length > 1 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm }}>
              {announcements.map((a, i) => (
                <View
                  key={a.id}
                  style={{
                    width: i === annIndex % announcements.length ? 16 : 6,
                    height: 6,
                    borderRadius: 3,
                    marginRight: 5,
                    backgroundColor: i === annIndex % announcements.length ? palette.primary : palette.border
                  }}
                />
              ))}
              <Txt variant="caption" style={{ color: palette.muted, marginLeft: 'auto' }}>
                {annIndex % announcements.length + 1}/{announcements.length}
              </Txt>
            </View>
          )}
        </Card>
      )}

      <Card>
        <Txt variant="h2">一键呼救</Txt>
        <Txt variant="muted" style={{ marginTop: 2 }}>
          长按下方按钮 2 秒，自动定位并智能派车
        </Txt>
        <View style={{ alignItems: 'center', marginVertical: spacing.xl }}>
          <Pressable
            onPressIn={pressIn}
            onPressOut={pressOut}
            disabled={sending}
            style={({ pressed }) => [
              styles.sos,
              {
                backgroundColor: pressing ? palette.danger : palette.primary,
                transform: [{ scale: pressed ? 0.96 : 1 }]
              }
            ]}
          >
            {sending ? (
              <Spinner />
            ) : (
              <Txt style={{ color: '#fff', fontSize: care ? 42 : 34, fontWeight: '800' }}>SOS</Txt>
            )}
          </Pressable>
          <Txt variant="caption" style={{ marginTop: spacing.md, color: palette.muted }}>
            {sending
              ? '正在定位并呼救…'
              : pressing
              ? `保持按住… ${countdown.toFixed(1)}s（松开取消）`
              : '长按 2 秒呼救'}
          </Txt>
        </View>
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          快捷入口
        </Txt>
        <Row>
          <Button title="志愿者" variant="outline" style={{ flex: 1, marginRight: spacing.sm }} onPress={() => router.push('/volunteer')} />
          <Button title="健康档案" variant="outline" style={{ flex: 1, marginRight: spacing.sm }} onPress={() => router.push('/health')} />
          <Button title="联系人" variant="outline" style={{ flex: 1 }} onPress={() => router.push('/contacts')} />
        </Row>
        <View style={{ height: spacing.sm }} />
        <Row>
          <Button title="培训报名" variant="outline" style={{ flex: 1, marginRight: spacing.sm }} onPress={() => router.push('/training')} />
          <Button title="急救考核" variant="outline" style={{ flex: 1, marginRight: spacing.sm }} onPress={() => router.push('/quiz')} />
          <Button title="急救助手" variant="outline" style={{ flex: 1 }} onPress={() => router.push('/assistant')} />
        </Row>
      </Card>

      <Card>
        <Row>
          <Txt variant="bold">我的呼救</Txt>
          <Txt variant="caption" style={{ color: palette.primary }} onPress={loadMine}>
            刷新
          </Txt>
        </Row>
        <View style={{ height: spacing.sm }} />
        {mine === null ? (
          <Spinner label="加载中…" />
        ) : mine.length === 0 ? (
          <EmptyState title="暂无呼救记录" hint="长按 SOS 发起呼救后将显示在这里" />
        ) : (
          mine.map((it) => (
            <Pressable
              key={it.id}
              onPress={() => router.push('/incident/' + it.id)}
              style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: palette.border }}
            >
              <Row>
                <Txt variant="bold" numberOfLines={1}>
                  {it.publicNo}
                </Txt>
                <Badge
                  label={statusLabel(it.status)}
                  tone={it.status === 'closed' || it.status === 'cancelled' ? 'muted' : 'primary'}
                />
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                {it.place} · {relativeTime(it.createdAt)}
              </Txt>
            </Pressable>
          ))
        )}
      </Card>

      <Txt variant="caption" style={{ textAlign: 'center', marginTop: spacing.md, color: palette.muted }}>
        紧急情况请同时拨打 120。本平台提供呼救与调度协助，不替代专业急救。
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sos: {
    width: 180,
    height: 180,
    borderRadius: 90,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: palette.danger,
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8
  }
});
