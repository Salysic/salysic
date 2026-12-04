import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, AppText, Badge, Card } from '@/components/ui';
import { BrandLockup, BrandMark } from '@/components/BrandLogo';
import { SosButton } from '@/components/SosButton';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { getFix } from '@/lib/location';
import { relTime, statusTone } from '@/lib/format';
import { colors, shadow } from '@/theme';

type Summary = { aedTotal: number; volunteerOnline: number; avgResponseMinutes: number; trainingOpen: number };
type Incident = { id: string; publicNo: string; status: string; statusLabel: string; place: string; createdAt: string; dispatch?: any };

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Incident[]>([]);
  const [notice, setNotice] = useState<any>(null);
  const [placeName, setPlaceName] = useState('本辖区');
  const [refreshing, setRefreshing] = useState(false);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);

  const load = useCallback(async () => {
    const [s, n, inc, ann, places] = await Promise.all([
      api<Summary>('/home/summary').catch(() => null),
      api<{ unread: number }>('/notifications').catch(() => null),
      api<{ items: Incident[] }>('/incidents?mine=1').catch(() => ({ items: [] })),
      api<{ items: any[] }>('/announcements').catch(() => ({ items: [] })),
      api<{ items: any[] }>('/places').catch(() => ({ items: [] }))
    ]);
    if (s) setSummary(s);
    if (n) setUnread(n.unread || 0);
    setItems(inc.items || []);
    setNotice((ann.items || [])[0] || null);
    const pid = user?.roles?.find((r) => r.placeId)?.placeId;
    const place = (places.items || []).find((p) => p.id === pid);
    setPlaceName(place ? place.name : '本辖区');
  }, [user]);

  useFocusEffect(useCallback(() => {
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const active = items.find((i) => !['closed', 'cancelled'].includes(i.status));

  const sos = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      const fix = await getFix();
      const data = await api<{ incident: { id: string } }>('/incidents', {
        method: 'POST',
        body: { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, source: 'app' },
        headers: { 'x-idempotency-key': `app-${user?.id}-${Date.now()}` }
      });
      router.push(`/incident/${data.incident.id}?fresh=1`);
    } catch (e: any) {
      Alert.alert('呼救发送失败', e?.message || '请直接拨打 120');
    } finally {
      setSending(false);
      sendingRef.current = false;
    }
  };

  const hour = new Date().getHours();
  const greet = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 19 ? '下午好' : '晚上好';
  const placeNameLabel = placeName;

  return (
    <Screen edges={['top']} scroll={true}
      footer={null}
    >
      <View style={styles.header}>
        <BrandLockup compact />
        <View style={{ flexDirection: 'row', gap: 9 }}>
          <Pressable style={styles.iconBtn} onPress={() => router.push('/notifications')}>
            <Ionicons name="notifications-outline" size={20} color={colors.ink} />
            {unread > 0 && <View style={styles.dot}><Text style={styles.dotText}>{unread > 9 ? '9+' : unread}</Text></View>}
          </Pressable>
        </View>
      </View>

      <LinearGradient colors={['#C8102E', '#9E0B24']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.heroOrb} />
        <View style={styles.heroOrb2} />
        <BrandMark size={92} />
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={styles.heroHi}>{greet}，{user?.name || '居民'}</Text>
          <Text style={styles.heroSub}>青心守护 · 让每一次呼救都有人回应</Text>
          <View style={styles.heroBadge}>
            <Ionicons name="location" size={11} color="#fff" />
            <Text style={styles.heroBadgeText}>{placeNameLabel}</Text>
          </View>
        </View>
      </LinearGradient>

      {!!active && (
        <Pressable onPress={() => router.push(`/incident/${active.id}`)} style={styles.activeBanner}>
          <View style={styles.activeIcon}><Ionicons name="pulse" size={19} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <AppText style={{ fontSize: 13.5, fontWeight: '900' }}>{active.statusLabel || '呼救处理中'}</AppText>
            <AppText style={{ fontSize: 11, color: colors.sub, marginTop: 4 }}>
              {active.publicNo} · {active.dispatch?.etaMinutes != null ? `预计 ${active.dispatch.etaMinutes} 分钟到达` : `发起于 ${relTime(active.createdAt)}`}
            </AppText>
          </View>
          <Badge text="进行中" tone={statusTone(active.status)} />
          <Ionicons name="chevron-forward" size={17} color={colors.faint} style={{ marginLeft: 6 }} />
        </Pressable>
      )}

      <Card style={styles.sosCard}>
        <View style={{ alignItems: 'center' }}>
          <SosButton onComplete={sos} size={190} />
          <AppText style={{ color: colors.faint, fontSize: 11.5, marginTop: 2, textAlign: 'center' }}>
            按住不放直到进度完成，平台将自动发送定位并通知救援力量
          </AppText>
        </View>
        <View style={styles.quickRow}>
          <Quick icon="call" label="120 急救" tint="#C8102E" bg="#FCEBEE" onPress={() => Linking.openURL('tel:120').catch(() => { })} />
          <Quick icon="people" label="紧急联系人" tint="#149C98" bg="#E7F6F5" onPress={() => router.push('/contacts')} />
          <Quick icon="shield" label="救护员" tint="#D97706" bg="#FEF3E2" onPress={() => router.push('/volunteer')} />
        </View>
      </Card>

      <View style={styles.stats}>
        <Stat value={summary?.aedTotal ?? '—'} label="AED 点位" icon="medkit" />
        <Stat value={summary?.volunteerOnline ?? '—'} label="在线救护员" icon="people" />
        <Stat value={summary ? `${summary.avgResponseMinutes}` : '—'} suffix="分" label="平均响应" icon="timer" />
        <Stat value={summary?.trainingOpen ?? '—'} label="开放培训" icon="school" />
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>急救服务</Text>
        <Text style={styles.sectionSub}>关键时刻，触手可及</Text>
      </View>
      <View style={styles.grid}>
        <GridItem icon="map" title="AED 地图" desc="查找最近除颤器" color="#C8102E" bg="#FCEBEE" onPress={() => router.push('/aed')} />
        <GridItem icon="sparkles" title="急救助手" desc="AI 分步指导" color="#149C98" bg="#E7F6F5" onPress={() => router.push('/assistant')} />
        <GridItem icon="book" title="急救课堂" desc="学会救人技能" color="#2563EB" bg="#EAF0FE" onPress={() => router.push('/training')} />
        <GridItem icon="watch" title="智能设备" desc="健康监测联动" color="#7C3AED" bg="#F3EEFE" onPress={() => router.push('/devices')} />
      </View>

      {!!notice && (
        <>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>社区公告</Text>
            <Text style={styles.more} onPress={() => router.push('/announcements')}>全部</Text>
          </View>
          <Pressable onPress={() => router.push('/announcements')}>
            <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View style={styles.noticeIcon}><Ionicons name="megaphone" size={17} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <AppText style={{ fontSize: 13.5, fontWeight: '800' }} numberOfLines={1}>{notice.title}</AppText>
                <AppText style={{ fontSize: 11.5, color: colors.sub, marginTop: 5, lineHeight: 18 }} numberOfLines={2}>{notice.body}</AppText>
                <AppText style={{ fontSize: 10, color: colors.faint, marginTop: 7 }}>{relTime(notice.createdAt)}</AppText>
              </View>
            </Card>
          </Pressable>
        </>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 28 }}>
        <Ionicons name="shield-checkmark" size={13} color={colors.teal} />
        <Text style={{ color: colors.faint, fontSize: 10, letterSpacing: 0.5 }}>智护方舟 · 社区急救互助网络</Text>
      </View>
    </Screen>
  );
}

function Quick({ icon, label, tint, bg, onPress }: any) {
  return (
    <Pressable onPress={onPress} style={styles.quick}>
      <View style={[styles.quickIcon, { backgroundColor: bg }]}><Ionicons name={icon} size={18} color={tint} /></View>
      <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.ink }}>{label}</Text>
    </Pressable>
  );
}

function Stat({ value, suffix, label, icon }: any) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={14} color={colors.primary} />
      <Text style={styles.statValue}>{value}<Text style={{ fontSize: 9.5, color: colors.faint }}>{suffix || ''}</Text></Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function GridItem({ icon, title, desc, color, bg, onPress }: any) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.gridItem, pressed && { opacity: 0.85 }]}>
      <View style={[styles.gridIcon, { backgroundColor: bg }]}><Ionicons name={icon} size={21} color={color} /></View>
      <Text style={styles.gridTitle}>{title}</Text>
      <Text style={styles.gridDesc}>{desc}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4, paddingBottom: 14 },
  iconBtn: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow.card },
  dot: { position: 'absolute', top: -3, right: -3, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: '#fff' },
  dotText: { color: '#fff', fontSize: 8.5, fontWeight: '800' },
  hero: { borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', ...shadow.float },
  heroOrb: { position: 'absolute', right: -32, top: -46, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.08)' },
  heroOrb2: { position: 'absolute', right: 24, bottom: -58, width: 110, height: 110, borderRadius: 55, backgroundColor: 'rgba(255,255,255,0.06)' },
  heroHi: { color: '#fff', fontSize: 18, fontWeight: '900' },
  heroSub: { color: 'rgba(255,255,255,0.76)', fontSize: 10.5, marginTop: 6, letterSpacing: 0.4 },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginTop: 10 },
  heroBadgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  activeBanner: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: '#fff', borderRadius: 16, padding: 13, marginTop: 12, borderWidth: 1, borderColor: '#F7D9DE' },
  activeIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  sosCard: { marginTop: 14, paddingTop: 10, paddingBottom: 12, alignItems: 'stretch' },
  quickRow: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, marginTop: 4 },
  quick: { flex: 1, alignItems: 'center', gap: 6 },
  quickIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', marginTop: 14, backgroundColor: '#fff', borderRadius: 18, paddingVertical: 14, ...shadow.card },
  stat: { flex: 1, alignItems: 'center', gap: 3 },
  statValue: { fontSize: 18, fontWeight: '900', color: colors.ink },
  statLabel: { fontSize: 9.5, color: colors.faint },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 24, marginBottom: 11 },
  sectionTitle: { fontSize: 16.5, fontWeight: '900' },
  sectionSub: { fontSize: 10.5, color: colors.faint },
  more: { fontSize: 11.5, color: colors.sub },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gridItem: { width: '48.4%', backgroundColor: '#fff', borderRadius: 17, padding: 14, ...shadow.card },
  gridIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  gridTitle: { fontSize: 13.5, fontWeight: '800' },
  gridDesc: { fontSize: 10.5, color: colors.faint, marginTop: 4 },
  noticeIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }
});
