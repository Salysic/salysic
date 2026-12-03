import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useAuth } from '../../auth/AuthContext';
import { api, showApiError, Incident, HomeSummary, Announcement } from '../../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner, EmptyState } from '../../components/UI';
import { Icon, BrandMark } from '../../components/Icons';
import { palette, spacing, shadow } from '../../theme';
import { statusLabel, relativeTime } from '../../format';

function rid() {
  return 'sos_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const QUICK: { label: string; icon: 'contacts' | 'health' | 'training' | 'quiz' | 'assistant' | 'shield'; route: string }[] = [
  { label: '志愿者', icon: 'shield', route: '/volunteer' },
  { label: '健康档案', icon: 'health', route: '/health' },
  { label: '紧急联系人', icon: 'contacts', route: '/contacts' },
  { label: '培训报名', icon: 'training', route: '/training' },
  { label: '急救考核', icon: 'quiz', route: '/quiz' },
  { label: '急救助手', icon: 'assistant', route: '/assistant' }
];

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
  const sosLabel = sending ? '正在定位并呼救…' : pressing ? `保持按住 ${countdown.toFixed(1)}s` : '长按 2 秒即可呼救';

  return (
    <Screen care={care} style={{ paddingBottom: 110 }}>
      <Row style={{ marginBottom: spacing.lg }}>
        <View>
          <Txt variant="label" style={{ color: palette.accent }}>NEIGHBORHOOD RESCUE</Txt>
          <Txt variant="display" style={{ marginTop: 2 }}>救在身边</Txt>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 4 }}>
            {user?.name ? `你好，${user.name}` : '邻里急救互助网络'}
          </Txt>
        </View>
        <Pressable
          onPress={() => router.push('/notifications')}
          style={{
            width: 46, height: 46, borderRadius: 23, backgroundColor: palette.card,
            borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center'
          }}
          accessibilityLabel="通知中心"
        >
          <Icon name="bell" size={21} color={palette.ink} />
          {unread > 0 && (
            <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
              <Txt style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>{unread > 99 ? '99+' : unread}</Txt>
            </View>
          )}
        </Pressable>
      </Row>

      {care && (
        <Card style={{ backgroundColor: palette.warningSoft, borderColor: '#EEDDBB' }}>
          <Row>
            <Txt variant="bold" style={{ color: palette.warning }}>关怀模式已开启</Txt>
            <Badge label="字号已放大" tone="warning" />
          </Row>
        </Card>
      )}

      <View style={styles.hero}>
        <Row>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#5BD6A8', marginRight: 7 }} />
            <Txt style={{ color: '#CFE3DC', fontSize: 12, fontWeight: '600', letterSpacing: 0.4 }}>急救网络在线</Txt>
          </View>
          {!!summary && (
            <Txt style={{ color: '#8FB0A7', fontSize: 11 }}>{summary.volunteerOnline} 位救护员值守</Txt>
          )}
        </Row>

        <View style={{ alignItems: 'center', marginTop: spacing.lg }}>
          <View style={styles.ringOuter}>
            <View style={styles.ringInner}>
              <Pressable
                onPressIn={pressIn}
                onPressOut={pressOut}
                disabled={sending}
                style={({ pressed }) => [
                  styles.sos,
                  {
                    backgroundColor: pressing ? '#B3301F' : palette.accent,
                    transform: [{ scale: pressed ? 0.97 : 1 }]
                  }
                ]}
              >
                {sending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Txt style={{ color: '#fff', fontSize: care ? 44 : 36, fontWeight: '800', letterSpacing: 2 }}>SOS</Txt>
                    <Txt style={{ color: 'rgba(255,255,255,0.82)', fontSize: 11, fontWeight: '600', marginTop: 2 }}>长按呼救</Txt>
                  </>
                )}
              </Pressable>
            </View>
          </View>
          <Txt style={{ color: pressing ? '#FFC9B9' : '#A9BDB7', fontSize: 12, marginTop: spacing.lg, textAlign: 'center', paddingHorizontal: spacing.lg }}>
            {sosLabel}
          </Txt>
          <View style={{ flexDirection: 'row', marginTop: spacing.md }}>
            {['自动定位', '通知 500m', '15s 扩大'].map((t, i) => (
              <View key={t} style={{ flexDirection: 'row', alignItems: 'center' }}>
                {i > 0 && <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: '#41675F', marginHorizontal: 8 }} />}
                <Txt style={{ color: '#7FA098', fontSize: 10, letterSpacing: 0.5 }}>{t}</Txt>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.heroFoot}>
          <Txt style={{ color: '#8FB0A7', fontSize: 11 }}>紧急情况请同时拨打 120</Txt>
          <Txt style={{ color: '#CFE3DC', fontSize: 11, fontWeight: '700' }}>全程留痕 · 通话隐私保护</Txt>
        </View>
      </View>

      {summary && (
        <Card style={{ paddingVertical: spacing.lg }}>
          <Row style={{ alignItems: 'flex-start' }}>
            {[
              { value: summary.aedTotal, label: 'AED 点位' },
              { value: summary.volunteerOnline, label: '在线志愿者' },
              { value: summary.avgResponseMinutes, label: '平均响应 / 分' },
              { value: summary.trainingOpen, label: '开放培训' }
            ].map((s, i, arr) => (
              <View key={s.label} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i === 0 ? 0 : 1, borderLeftColor: palette.line }}>
                <Txt style={{ fontSize: 24, fontWeight: '800', color: i === 2 ? palette.accent : palette.ink }}>{s.value}</Txt>
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>{s.label}</Txt>
              </View>
            ))}
          </Row>
        </Card>
      )}

      {ann && (
        <View style={styles.announcement}>
          <View style={styles.announcementBar} />
          <View style={{ flex: 1 }}>
            <Row>
              <Badge
                label={ann.place || '公告'}
                tone={ann.level === 'warning' ? 'warning' : ann.level === 'success' ? 'success' : ann.level === 'critical' ? 'danger' : 'primary'}
              />
              <Txt variant="label" style={{ color: palette.muted }}>
                {String((annIndex % announcements.length) + 1).padStart(2, '0')} / {String(announcements.length).padStart(2, '0')}
              </Txt>
            </Row>
            <Pressable onPress={() => setAnnIndex((i) => (i + 1) % Math.max(1, announcements.length))} style={{ marginTop: spacing.sm }}>
              <Txt variant="h2" numberOfLines={2}>{ann.title}</Txt>
              {!!ann.body && (
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 4, lineHeight: 19 }} numberOfLines={3}>
                  {ann.body}
                </Txt>
              )}
            </Pressable>
            {announcements.length > 1 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: spacing.md }}>
                {announcements.map((a, i) => (
                  <View
                    key={a.id}
                    style={{
                      width: i === annIndex % announcements.length ? 18 : 6,
                      height: 4,
                      borderRadius: 2,
                      marginRight: 5,
                      backgroundColor: i === annIndex % announcements.length ? palette.accent : palette.border
                    }}
                  />
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      <Row style={{ marginTop: spacing.sm, marginBottom: spacing.md }}>
        <Txt variant="bold" style={{ fontSize: 17 }}>快捷服务</Txt>
        <Txt variant="caption" style={{ color: palette.muted }}>常用功能</Txt>
      </Row>
      <View style={styles.grid}>
        {QUICK.map((q) => (
          <Pressable key={q.label} onPress={() => router.push(q.route)} style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.75 : 1 }]}>
            <View style={styles.tileIcon}>
              <Icon name={q.icon} size={20} color={palette.primary} />
            </View>
            <Txt variant="caption" style={{ color: palette.text, fontWeight: '600', marginTop: 8, textAlign: 'center' }}>{q.label}</Txt>
          </Pressable>
        ))}
      </View>

      <Card>
        <Row style={{ marginBottom: spacing.xs }}>
          <Txt variant="bold" style={{ fontSize: 17 }}>我的呼救</Txt>
          <Pressable onPress={loadMine}><Txt variant="caption" style={{ color: palette.primary, fontWeight: '600' }}>刷新</Txt></Pressable>
        </Row>
        {mine === null ? (
          <Spinner label="加载中…" />
        ) : mine.length === 0 ? (
          <EmptyState title="暂无呼救记录" hint="长按 SOS 发起呼救后，处理进度会显示在这里" />
        ) : (
          mine.map((it) => (
            <Pressable
              key={it.id}
              onPress={() => router.push('/incident/' + it.id)}
              style={{ paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: palette.line }}
            >
              <Row>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, marginRight: 8, backgroundColor: it.status === 'closed' || it.status === 'cancelled' ? palette.border : palette.accent }} />
                  <Txt variant="bold" numberOfLines={1}>{it.publicNo}</Txt>
                </View>
                <Badge label={statusLabel(it.status)} tone={it.status === 'closed' || it.status === 'cancelled' ? 'muted' : 'primary'} />
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 4, marginLeft: 15 }}>
                {it.place} · {relativeTime(it.createdAt)}
              </Txt>
            </Pressable>
          ))
        )}
      </Card>

      <View style={{ alignItems: 'center', marginTop: spacing.sm }}>
        <BrandMark size={26} />
        <Txt variant="caption" style={{ textAlign: 'center', marginTop: spacing.sm, color: palette.muted, lineHeight: 18 }}>
          本平台提供呼救与调度协助，不替代专业急救。
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: palette.night,
    borderRadius: 30,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.float
  },
  ringOuter: {
    width: 248, height: 248, borderRadius: 124,
    borderWidth: 1, borderColor: 'rgba(228,87,46,0.30)',
    alignItems: 'center', justifyContent: 'center'
  },
  ringInner: {
    width: 208, height: 208, borderRadius: 104,
    borderWidth: 1, borderColor: 'rgba(228,87,46,0.52)',
    alignItems: 'center', justifyContent: 'center'
  },
  sos: {
    width: 168, height: 168, borderRadius: 84,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#E4572E', shadowOpacity: 0.45, shadowRadius: 22, shadowOffset: { width: 0, height: 8 }, elevation: 10
  },
  heroFoot: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)', marginTop: spacing.lg, paddingTop: spacing.md
  },
  announcement: {
    flexDirection: 'row',
    backgroundColor: palette.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: palette.line,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.card
  },
  announcementBar: {
    width: 4, borderRadius: 2, backgroundColor: palette.accent, marginRight: spacing.md
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.sm
  },
  tile: {
    width: '31.5%',
    backgroundColor: palette.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.line,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.md
  },
  tileIcon: {
    width: 40, height: 40, borderRadius: 14,
    backgroundColor: palette.primarySoft,
    alignItems: 'center', justifyContent: 'center'
  }
});
