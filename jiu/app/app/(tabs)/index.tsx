import React, { useCallback, useRef, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppText, Badge, Card, Confirm, IconBtn, Screen } from '../../components/ui';
import { BrandLockup } from '../../components/BrandLogo';
import { SosButton } from '../../components/SosButton';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { distanceMeters, distanceText, getFix } from '../../lib/location';
import { relTime, statusTone } from '../../lib/format';
import { colors, radius, shadow } from '../../theme';

type Summary = {
  aedTotal?: number;
  volunteerOnline?: number;
  avgResponseMinutes?: number;
  trainingOpen?: number;
};
type Incident = {
  id: string;
  status?: string;
  statusLabel?: string;
  publicNo?: string;
  createdAt?: string;
  dispatch?: { etaMinutes?: number } | null;
};
type Announcement = { id: string; title?: string; body?: string; createdAt?: string };
type Aed = { id: string; name?: string; lat?: number; lng?: number };

const QUICK = [
  { icon: 'call', label: '120 急救', onPress: () => Linking.openURL('tel:120').catch(() => {}) },
  { icon: 'people', label: '紧急联系人', route: '/contacts' },
  { icon: 'shield-checkmark', label: '救护员', route: '/volunteer' },
] as const;

const GRID = [
  { icon: 'map', label: '全员地图', route: '/(tabs)/map', color: colors.primary, bg: colors.primarySoft },
  { icon: 'sparkles', label: 'AI 助手', route: '/assistant', color: colors.teal, bg: colors.tealSoft },
  { icon: 'people', label: '志愿者', route: '/volunteer', color: colors.blue, bg: colors.blueSoft },
  { icon: 'heart', label: '健康档案', route: '/health', color: colors.amber, bg: colors.amberSoft },
] as const;

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [unread, setUnread] = useState(0);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [nearestAed, setNearestAed] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [sending, setSending] = useState(false);
  const firing = useRef(false);

  const load = useCallback(async () => {
    const [sum, notif, mine, ann, aeds, fix] = await Promise.all([
      api<Summary>('/home/summary').catch(() => null),
      api<{ items: any[]; unread?: number }>('/notifications').catch(() => null),
      api<{ items: Incident[] }>('/incidents?mine=1').catch(() => null),
      api<{ items: Announcement[] }>('/announcements').catch(() => null),
      api<{ items: Aed[] }>('/aeds').catch(() => null),
      getFix(),
    ]);
    if (sum) setSummary(sum);
    setUnread(notif?.unread || 0);
    setIncidents(mine?.items || []);
    setAnnouncement((ann?.items || [])[0] || null);

    let best: number | null = null;
    for (const aed of aeds?.items || []) {
      const d = distanceMeters(fix, aed.lat != null && aed.lng != null ? { lat: aed.lat, lng: aed.lng } : null);
      if (d != null && (best == null || d < best)) best = d;
    }
    setNearestAed(best);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 20000);
      return () => clearInterval(timer);
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const fire = async () => {
    if (firing.current) return;
    firing.current = true;
    setSending(true);
    try {
      const fix = await getFix();
      const res = await api<{ incident: { id: string } }>('/incidents', {
        method: 'POST',
        body: { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, source: 'app' },
        headers: { 'x-idempotency-key': `app-${user?.id || 'anon'}-${Date.now()}` },
      });
      setConfirmVisible(false);
      router.push(`/incident/${res.incident.id}?fresh=1`);
    } catch (err: any) {
      setConfirmVisible(false);
      Alert.alert('呼救发送失败', err?.message || '请直接拨打 120');
    } finally {
      setSending(false);
      firing.current = false;
    }
  };

  const active = incidents.find((it) => !['closed', 'cancelled'].includes(it.status || ''));
  const recent = incidents.filter((it) => it.id !== active?.id).slice(0, 3);

  return (
    <Screen
      padded={false}
      bg={colors.bg}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <View style={s.heroOuter}>
        <LinearGradient
          colors={[colors.heroTop, colors.heroBottom]}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={s.hero}
        >
          <View style={s.head}>
            <BrandLockup compact light />
            <Pressable onPress={() => router.push('/notifications')} style={s.bell} hitSlop={8}>
              <Ionicons name="notifications-outline" size={20} color="#fff" />
              {unread > 0 && (
                <View style={s.dot}>
                  <Text style={s.dotText}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              )}
            </Pressable>
          </View>

          <View style={s.sosRow}>
            <View style={s.sosSide} />
            <SosButton onComplete={() => setConfirmVisible(true)} />
            <View style={s.sosSide}>
              <IconBtn
                icon="mic-outline"
                size={42}
                bg="rgba(255,255,255,0.12)"
                color="#fff"
                onPress={() => router.push('/assistant')}
              />
              <AppText style={s.sideLabel}>语音指导</AppText>
              <IconBtn
                icon="people-outline"
                size={42}
                bg="rgba(255,255,255,0.12)"
                color="#fff"
                onPress={() => router.push('/contacts')}
                style={{ marginTop: 10 }}
              />
              <AppText style={s.sideLabel}>联系家人</AppText>
            </View>
          </View>

          <AppText style={s.hint}>松手取消 · 误触不会触发 · 自动定位</AppText>

          <Pressable onPress={() => setConfirmVisible(true)} style={s.selfPill}>
            <Ionicons name="help-circle-outline" size={14} color="rgba(255,255,255,0.86)" />
            <Text style={s.selfPillText}>无法自报？点此呼救</Text>
          </Pressable>

          <View style={s.quickRow}>
            {QUICK.map((q) => (
              <Pressable
                key={q.label}
                onPress={() => ('route' in q ? router.push(q.route as any) : q.onPress())}
                style={({ pressed }) => [s.quick, pressed && { opacity: 0.8 }]}
              >
                <Ionicons name={q.icon as any} size={18} color="#fff" />
                <Text style={s.quickLabel}>{q.label}</Text>
              </Pressable>
            ))}
          </View>
        </LinearGradient>

        <Card style={s.stats} padded={false}>
          <Stat value={nearestAed != null ? distanceText(nearestAed) : '—'} label="最近 AED" />
          <View style={s.statDivider} />
          <Stat value={summary?.volunteerOnline ? `${summary.volunteerOnline}` : '—'} suffix="人" label="在线志愿者" />
          <View style={s.statDivider} />
          <Stat
            value={summary?.avgResponseMinutes ? `${summary.avgResponseMinutes}` : '—'}
            suffix="分"
            label="平均响应"
          />
        </Card>
      </View>

      <View style={s.body}>
        {!!active && (
          <Pressable onPress={() => router.push(`/incident/${active.id}`)} style={s.activeBanner}>
            <View style={s.activeIcon}>
              <Ionicons name="pulse" size={19} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontSize: 13.5, fontWeight: '900' }}>{active.statusLabel || '呼救处理中'}</AppText>
              <AppText style={{ fontSize: 11, color: colors.sub, marginTop: 4 }}>
                {active.publicNo ? `${active.publicNo} · ` : ''}
                {active.dispatch?.etaMinutes != null
                  ? `预计 ${active.dispatch.etaMinutes} 分钟到达`
                  : `发起于 ${relTime(active.createdAt)}`}
              </AppText>
            </View>
            <Badge text="进行中" tone={statusTone(active.status)} />
            <Ionicons name="chevron-forward" size={17} color={colors.faint} style={{ marginLeft: 6 }} />
          </Pressable>
        )}

        <View style={s.sectionHead}>
          <AppText style={s.sectionTitle}>快捷守护</AppText>
          <Pressable onPress={() => router.push('/(tabs)/profile')} style={s.more}>
            <Text style={s.moreText}>全部功能</Text>
            <Ionicons name="chevron-forward" size={13} color={colors.faint} />
          </Pressable>
        </View>

        <View style={s.grid}>
          {GRID.map((g) => (
            <Pressable
              key={g.label}
              onPress={() => router.push(g.route as any)}
              style={({ pressed }) => [s.gridItem, pressed && { opacity: 0.9 }]}
            >
              <View style={[s.gridIcon, { backgroundColor: g.bg }]}>
                <Ionicons name={g.icon as any} size={20} color={g.color} />
              </View>
              <Text style={s.gridLabel}>{g.label}</Text>
            </Pressable>
          ))}
        </View>

        {!!announcement && (
          <>
            <View style={s.sectionHead}>
              <AppText style={s.sectionTitle}>社区公告</AppText>
              <Pressable onPress={() => router.push('/announcements')} style={s.more}>
                <Text style={s.moreText}>全部</Text>
                <Ionicons name="chevron-forward" size={13} color={colors.faint} />
              </Pressable>
            </View>
            <Card onPress={() => router.push('/announcements')} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={s.noticeIcon}>
                <Ionicons name="megaphone" size={17} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '800' }}>
                  {announcement.title || '社区公告'}
                </AppText>
                {!!announcement.body && (
                  <AppText numberOfLines={2} style={{ fontSize: 12, color: colors.sub, marginTop: 4, lineHeight: 18 }}>
                    {announcement.body}
                  </AppText>
                )}
                <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 6 }}>
                  {relTime(announcement.createdAt)}
                </AppText>
              </View>
            </Card>
          </>
        )}

        {recent.length > 0 && (
          <>
            <View style={s.sectionHead}>
              <AppText style={s.sectionTitle}>最近呼救</AppText>
            </View>
            <Card padded={false} style={{ overflow: 'hidden' }}>
              {recent.map((it, idx) => (
                <Pressable
                  key={it.id}
                  onPress={() => router.push(`/incident/${it.id}`)}
                  style={[s.recentRow, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.line }]}
                >
                  <View style={{ flex: 1 }}>
                    <AppText style={{ fontSize: 13.5, fontWeight: '700' }}>{it.statusLabel || '呼救记录'}</AppText>
                    <AppText style={{ fontSize: 11, color: colors.faint, marginTop: 3 }}>
                      {it.publicNo ? `${it.publicNo} · ` : ''}
                      {relTime(it.createdAt)}
                    </AppText>
                  </View>
                  <Badge text={it.statusLabel || '已结束'} tone={statusTone(it.status)} />
                  <Ionicons name="chevron-forward" size={16} color={colors.faint} style={{ marginLeft: 6 }} />
                </Pressable>
              ))}
            </Card>
          </>
        )}
      </View>

      <Confirm
        visible={confirmVisible}
        title="确认发起急救呼救？"
        message="将自动定位并通知紧急联系人，同步附近志愿者与 AED 信息。误触请点取消。"
        confirmLabel="立即呼救"
        cancelLabel="取消"
        loading={sending}
        onConfirm={fire}
        onCancel={() => setConfirmVisible(false)}
      />
    </Screen>
  );
}

function Stat({ value, suffix, label }: { value: string; suffix?: string; label: string }) {
  const empty = value === '—';
  return (
    <View style={s.stat}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 2 }}>
        <Text style={s.statValue}>{value}</Text>
        {!empty && !!suffix && <Text style={s.statSuffix}>{suffix}</Text>}
      </View>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  heroOuter: { paddingBottom: 26 },
  hero: {
    borderBottomLeftRadius: radius.hero,
    borderBottomRightRadius: radius.hero,
    paddingTop: 6,
    paddingHorizontal: 18,
    paddingBottom: 62,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  bell: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  dotText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  sosRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  sosSide: { flex: 1, alignItems: 'center' },
  sideLabel: { color: 'rgba(255,255,255,0.66)', fontSize: 10, marginTop: 5 },
  hint: { textAlign: 'center', color: 'rgba(255,255,255,0.5)', fontSize: 10.5, letterSpacing: 0.5 },
  selfPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 5,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  selfPillText: { color: 'rgba(255,255,255,0.86)', fontSize: 11.5, fontWeight: '700' },
  quickRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  quick: {
    flex: 1,
    height: 58,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  quickLabel: { color: '#fff', fontSize: 11.5, fontWeight: '700' },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -42,
    marginHorizontal: 18,
    borderRadius: radius.xl,
    paddingVertical: 15,
    ...shadow.card,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 17, fontWeight: '800', color: colors.ink },
  statSuffix: { fontSize: 10.5, fontWeight: '700', color: colors.sub },
  statLabel: { fontSize: 10.5, color: colors.faint, marginTop: 4 },
  statDivider: { width: 1, height: 26, backgroundColor: colors.line },
  body: { paddingHorizontal: 18 },
  activeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    padding: 14,
    marginTop: 4,
    ...shadow.card,
  },
  activeIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 15.5, fontWeight: '800' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  moreText: { fontSize: 11.5, color: colors.faint },
  grid: { flexDirection: 'row', gap: 10 },
  gridItem: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: radius.lg,
    paddingVertical: 14,
    alignItems: 'center',
    ...shadow.soft,
  },
  gridIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  gridLabel: { fontSize: 11.5, fontWeight: '700', color: colors.ink, marginTop: 8 },
  noticeIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 14 },
});
