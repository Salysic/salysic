import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Alert, ActivityIndicator, Linking } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { useAuth } from '../../auth/AuthContext';
import { api, showApiError, Incident, HomeSummary, Announcement } from '../../api/client';
import { Screen, Card, Row, Txt, Badge, Spinner, EmptyState } from '../../components/UI';
import { Icon, IconName } from '../../components/Icons';
import { palette, spacing, shadow, tints } from '../../theme';
import { statusLabel, relativeTime } from '../../format';

function rid() {
  return 'sos_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const QUICK: { label: string; icon: IconName; route: string; tint: keyof typeof tints }[] = [
  { label: '志愿者', icon: 'shield', route: '/volunteer', tint: 'red' },
  { label: '健康档案', icon: 'health', route: '/health', tint: 'green' },
  { label: '紧急联系人', icon: 'contacts', route: '/contacts', tint: 'blue' },
  { label: '培训报名', icon: 'training', route: '/training', tint: 'amber' },
  { label: '智能设备', icon: 'pulse', route: '/devices', tint: 'violet' },
  { label: '急救助手', icon: 'assistant', route: '/assistant', tint: 'teal' }
];

export default function Home() {
  const { user, care } = useAuth();
  const insets = useSafeAreaInsets();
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
  const sosLabel = sending ? '正在定位并呼救…' : pressing ? `保持按住 ${countdown.toFixed(1)}s` : '长按 2 秒，自动定位并通知附近救护员';

  return (
    <Screen care={care} style={{ paddingBottom: 24, paddingTop: 0, paddingHorizontal: 0 }}>
      <View style={[styles.hero, { paddingTop: insets.top }]}>
        <View style={styles.glowA} />
        <View style={styles.glowB} />

        <Row style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Icon name="pulse" size={22} color={palette.primary} strokeWidth={2.2} />
            <Txt style={{ color: palette.primary, fontSize: 10, fontWeight: '800', letterSpacing: 2.4, marginLeft: 7 }}>LIFE NEAR</Txt>
          </View>
          <Pressable
            onPress={() => router.push('/notifications')}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' }}
            accessibilityLabel="通知中心"
          >
            <Icon name="bell" size={18} color="#FFFFFF" />
            {unread > 0 && (
              <View style={{ position: 'absolute', top: 5, right: 5, minWidth: 15, height: 15, borderRadius: 8, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
                <Txt style={{ color: '#fff', fontSize: 9, fontWeight: '800' }}>{unread > 99 ? '99+' : unread}</Txt>
              </View>
            )}
          </Pressable>
        </Row>

        <View style={{ paddingHorizontal: spacing.xl, marginTop: spacing.md }}>
          <Txt style={{ color: '#FFFFFF', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 }}>救在身边</Txt>
          <Txt style={{ color: '#9AA0AC', fontSize: 12, marginTop: 4 }}>
            {user?.name ? `你好，${user.name} · ` : ''}让每一次呼救，都有人回应
          </Txt>
        </View>

        <View style={{ alignItems: 'center', marginTop: spacing.lg }}>
          <View style={styles.ring}>
            <View style={styles.ringInner}>
              <Pressable onPressIn={pressIn} onPressOut={pressOut} disabled={sending} style={({ pressed }) => [{ borderRadius: 82, transform: [{ scale: pressed ? 0.97 : 1 }] }, shadow.sos]}>
                <LinearGradient colors={pressing ? ['#E0241D', '#B31A14'] : ['#FF6A5C', '#E0241D']} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.sos}>
                  {sending ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Txt style={{ color: '#FFFFFF', fontSize: care ? 36 : 30, fontWeight: '800', letterSpacing: 1 }}>急救</Txt>
                      <Txt style={{ color: 'rgba(255,255,255,0.9)', fontSize: 11, fontWeight: '600', marginTop: 2 }}>长按 2 秒</Txt>
                    </>
                  )}
                </LinearGradient>
              </Pressable>
            </View>
          </View>
          <Txt style={{ color: pressing ? '#FFC9C4' : '#8B919D', fontSize: 11.5, marginTop: spacing.md, textAlign: 'center' }}>{sosLabel}</Txt>
        </View>

        <View style={{ flexDirection: 'row', paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
          {[
            { label: '120 急救', icon: 'phone' as IconName, onPress: () => Linking.openURL('tel:120').catch(() => {}) },
            { label: '紧急联系人', icon: 'contacts' as IconName, onPress: () => router.push('/contacts') },
            { label: '志愿者', icon: 'shield' as IconName, onPress: () => router.push('/volunteer') }
          ].map((c) => (
            <Pressable
              key={c.label}
              onPress={c.onPress}
              style={({ pressed }) => [styles.chip, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Icon name={c.icon} size={15} color="#FF8A80" />
              <Txt style={{ color: '#E7E9EE', fontSize: 11, fontWeight: '600', marginLeft: 5 }}>{c.label}</Txt>
            </Pressable>
          ))}
        </View>

        <Txt style={{ color: '#6E7480', fontSize: 10, textAlign: 'center', marginTop: spacing.md, marginBottom: 38 }}>
          紧急情况请同时拨打 120 · 15s 无人响应自动扩大范围
        </Txt>
      </View>

      {summary && (
        <View style={styles.stats}>
          {[
            { value: summary.aedTotal, label: 'AED 点位' },
            { value: summary.volunteerOnline, label: '在线志愿者' },
            { value: summary.avgResponseMinutes, label: '平均响应 / 分' },
            { value: summary.trainingOpen, label: '开放培训' }
          ].map((s, i) => (
            <View key={s.label} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i === 0 ? 0 : 1, borderLeftColor: palette.line }}>
              <Txt style={{ fontSize: 21, fontWeight: '800', color: i === 2 ? palette.primary : palette.ink }}>{s.value}</Txt>
              <Txt style={{ fontSize: 10.5, color: palette.muted, marginTop: 2 }}>{s.label}</Txt>
            </View>
          ))}
        </View>
      )}

      <View style={{ paddingHorizontal: spacing.lg }}>
        {care && (
          <Card style={{ backgroundColor: palette.warningSoft, paddingVertical: spacing.md }}>
            <Row>
              <Txt variant="bold" style={{ color: palette.warning }}>关怀模式已开启</Txt>
              <Badge label="字号已放大" tone="warning" />
            </Row>
          </Card>
        )}

        <Row style={{ marginTop: spacing.md, marginBottom: spacing.sm }}>
          <Txt variant="bold" style={{ fontSize: 16 }}>快速守护</Txt>
          <Txt variant="caption" style={{ color: palette.muted }}>常用功能</Txt>
        </Row>

        <Pressable onPress={() => router.push('/assistant')} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
          <View style={styles.aiCard}>
            <View style={{ flex: 1 }}>
              <Txt style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '800' }}>AI 急救助手</Txt>
              <Txt style={{ color: '#9AA0AC', fontSize: 11.5, marginTop: 4 }}>描述现场 · 分步指导 · 情景演练</Txt>
              <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
                {['AI 问诊', '情景体验'].map((t) => (
                  <View key={t} style={styles.aiTag}>
                    <Txt style={{ color: '#FFB4AD', fontSize: 10, fontWeight: '700' }}>{t}</Txt>
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.aiOrb}>
              <Icon name="pulse" size={26} color="#FFFFFF" strokeWidth={2.2} />
            </View>
          </View>
        </Pressable>

        <View style={styles.grid}>
          {QUICK.map((q) => {
            const t = tints[q.tint];
            return (
              <Pressable key={q.label} onPress={() => router.push(q.route)} style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.7 : 1 }]}>
                <View style={[styles.tileIcon, { backgroundColor: t.bg }]}>
                  <Icon name={q.icon} size={20} color={t.fg} />
                </View>
                <Txt style={{ color: palette.text, fontSize: 11.5, fontWeight: '600', marginTop: 7, textAlign: 'center' }}>{q.label}</Txt>
              </Pressable>
            );
          })}
        </View>

        {ann && (
          <Card style={{ paddingVertical: spacing.md }}>
            <Row>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: palette.primary, marginRight: 7 }} />
                <Txt style={{ fontSize: 11, color: palette.primary, fontWeight: '700', letterSpacing: 0.5 }}>最新公告</Txt>
              </View>
              <Txt style={{ fontSize: 10.5, color: palette.muted }}>
                {String((annIndex % announcements.length) + 1).padStart(2, '0')} / {String(announcements.length).padStart(2, '0')}
              </Txt>
            </Row>
            <Pressable onPress={() => setAnnIndex((i) => (i + 1) % Math.max(1, announcements.length))} style={{ marginTop: spacing.sm }}>
              <Txt variant="bold" numberOfLines={2} style={{ fontSize: 15 }}>{ann.title}</Txt>
              {!!ann.body && (
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 4, lineHeight: 19 }} numberOfLines={2}>
                  {ann.body}
                </Txt>
              )}
            </Pressable>
            {announcements.length > 1 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: spacing.md }}>
                {announcements.map((a, i) => (
                  <View
                    key={a.id}
                    style={{
                      width: i === annIndex % announcements.length ? 16 : 5,
                      height: 4,
                      borderRadius: 2,
                      marginHorizontal: 2.5,
                      backgroundColor: i === annIndex % announcements.length ? palette.primary : '#D9DDE5'
                    }}
                  />
                ))}
              </View>
            )}
          </Card>
        )}

        <Card>
          <Row style={{ marginBottom: spacing.xs }}>
            <Txt variant="bold" style={{ fontSize: 16 }}>我的呼救</Txt>
            <Pressable onPress={loadMine}><Txt variant="caption" style={{ color: palette.primary, fontWeight: '700' }}>刷新</Txt></Pressable>
          </Row>
          {mine === null ? (
            <Spinner label="加载中…" />
          ) : mine.length === 0 ? (
            <EmptyState title="暂无呼救记录" hint="长按急救按钮发起呼救后，处理进度会显示在这里" />
          ) : (
            mine.map((it) => (
              <Pressable
                key={it.id}
                onPress={() => router.push('/incident/' + it.id)}
                style={{ paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: palette.line }}
              >
                <Row>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                    <View style={{ width: 7, height: 7, borderRadius: 4, marginRight: 8, backgroundColor: it.status === 'closed' || it.status === 'cancelled' ? palette.line : palette.primary }} />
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
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: palette.night,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingBottom: 0,
    overflow: 'hidden'
  },
  glowA: {
    position: 'absolute', width: 320, height: 320, borderRadius: 160,
    backgroundColor: 'rgba(240,68,56,0.18)', top: 60, alignSelf: 'center'
  },
  glowB: {
    position: 'absolute', width: 240, height: 240, borderRadius: 120,
    backgroundColor: 'rgba(11,165,164,0.10)', bottom: -80, right: -60
  },
  ring: {
    width: 232, height: 232, borderRadius: 116,
    borderWidth: 1, borderColor: 'rgba(240,68,56,0.28)',
    alignItems: 'center', justifyContent: 'center'
  },
  ringInner: {
    width: 196, height: 196, borderRadius: 98,
    borderWidth: 1, borderColor: 'rgba(240,68,56,0.42)',
    alignItems: 'center', justifyContent: 'center'
  },
  sos: {
    width: 164, height: 164, borderRadius: 82,
    alignItems: 'center', justifyContent: 'center'
  },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 3,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)'
  },
  stats: {
    flexDirection: 'row',
    backgroundColor: palette.card,
    borderRadius: 18,
    marginHorizontal: spacing.lg,
    marginTop: -26,
    paddingVertical: spacing.md,
    ...shadow.card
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
    borderRadius: 16,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: spacing.sm,
    ...shadow.card
  },
  tileIcon: {
    width: 38, height: 38, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center'
  },
  aiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.night,
    borderRadius: 18,
    padding: 16,
    marginBottom: spacing.md,
    overflow: 'hidden'
  },
  aiOrb: {
    width: 54, height: 54, borderRadius: 27,
    backgroundColor: palette.primary,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: palette.primary, shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6
  },
  aiTag: {
    backgroundColor: 'rgba(240,68,56,0.16)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 6
  }
});
