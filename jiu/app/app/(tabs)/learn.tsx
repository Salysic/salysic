import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, AppText, Badge, Btn, Card, Empty, Loading } from '@/components/ui';
import { BrandLockup } from '@/components/BrandLogo';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { colors, shadow } from '@/theme';

type Course = { id: string; title: string; category: string; minutes: number; steps: string[]; progress: number };
type Sim = { id: string; title: string; icon: string; difficulty: string; minutes: number; summary: string };
type Session = { id: string; title: string; category: string; place: string; startsAt: string; location: string; remaining: number; quota: number; mine: any };

export default function Learn() {
  const router = useRouter();
  const [tab, setTab] = useState<'course' | 'sim' | 'train'>('course');
  const [courses, setCourses] = useState<Course[]>([]);
  const [sims, setSims] = useState<Sim[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [enrolling, setEnrolling] = useState('');

  const load = useCallback(async () => {
    const [c, s, t] = await Promise.all([
      api<{ items: Course[] }>('/courses').catch(() => ({ items: [] })),
      api<{ items: Sim[] }>('/assistant/simulations').catch(() => ({ items: [] })),
      api<{ items: Session[] }>('/training/sessions').catch(() => ({ items: [] }))
    ]);
    setCourses(c.items || []); setSims(s.items || []); setSessions(t.items || []);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const complete = async (c: Course) => {
    await api(`/courses/${c.id}/progress`, { method: 'PUT', body: { progress: 100 } });
    setCourses((list) => list.map((x) => x.id === c.id ? { ...x, progress: 100 } : x));
  };

  const enroll = async (s: Session) => {
    setEnrolling(s.id);
    try {
      if (s.mine) await api(`/training/sessions/${s.id}/cancel`, { method: 'POST' });
      else await api(`/training/sessions/${s.id}/enroll`, { method: 'POST' });
      await load();
    } catch (e) { /* surfaced by reload */ }
    finally { setEnrolling(''); }
  };

  const refresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  const done = courses.filter((c) => c.progress >= 100).length;

  return (
    <Screen edges={['top']} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}>
      <View style={styles.header}>
        <BrandLockup compact />
        <View style={styles.badge}><Ionicons name="ribbon" size={16} color={colors.teal} /></View>
      </View>
      <Text style={styles.title}>急救学习</Text>
      <Text style={styles.sub}>掌握关键技能，成为社区守护者</Text>

      <LinearGradient colors={['#149C98', '#0E7673']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <View style={styles.heroOrb} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: 11, fontWeight: '700', letterSpacing: 1 }}>SMART RESCUE ACADEMY</Text>
          <Text style={{ color: '#fff', fontSize: 21, fontWeight: '900', marginTop: 7 }}>学一门救命技能</Text>
          <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11, marginTop: 6 }}>课程 · 情景演练 · 持证考核</Text>
          <View style={{ flexDirection: 'row', gap: 16, marginTop: 14 }}>
            <View><Text style={styles.heroNum}>{courses.length}</Text><Text style={styles.heroLabel}>门课程</Text></View>
            <View><Text style={styles.heroNum}>{done}</Text><Text style={styles.heroLabel}>已学完</Text></View>
            <View><Text style={styles.heroNum}>{sims.length}</Text><Text style={styles.heroLabel}>个演练</Text></View>
          </View>
        </View>
        <View style={styles.heroIcon}><Ionicons name="medkit" size={40} color="rgba(255,255,255,0.9)" /></View>
      </LinearGradient>

      <View style={styles.segment}>
        {([['course', '急救课程'], ['sim', '情景演练'], ['train', '培训与考核']] as const).map(([k, label]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[styles.segItem, tab === k && styles.segOn]}>
            <Text style={[styles.segText, tab === k && { color: colors.primary, fontWeight: '800' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? <Loading /> : tab === 'course' ? (
        courses.length === 0 ? <Empty icon="book-outline" title="暂无课程" desc="管理员发布课程后会显示在这里" /> : courses.map((c) => {
          const expanded = open === c.id;
          return (
            <Card key={c.id} style={{ marginBottom: 10 }}>
              <Pressable onPress={() => setOpen(expanded ? null : c.id)}>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={[styles.courseIcon, { backgroundColor: c.progress >= 100 ? colors.greenSoft : colors.primarySoft }]}>
                    <Ionicons name={c.progress >= 100 ? 'checkmark-done' : 'heart'} size={21} color={c.progress >= 100 ? colors.green : colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                      <AppText style={{ fontSize: 14.5, fontWeight: '900', flex: 1 }}>{c.title}</AppText>
                      <Badge text={c.progress >= 100 ? '已完成' : `${c.progress}%`} tone={c.progress >= 100 ? 'green' : 'gray'} />
                    </View>
                    <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 5 }}>{c.category} · {c.minutes} 分钟 · {c.steps.length} 个步骤</AppText>
                    <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${c.progress}%` }]} /></View>
                  </View>
                  <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={colors.faint} />
                </View>
              </Pressable>
              {expanded && (
                <View style={{ marginTop: 14 }}>
                  {c.steps.map((s, i) => (
                    <View key={i} style={styles.stepRow}>
                      <View style={styles.stepNum}><Text style={{ fontSize: 10, color: colors.primary, fontWeight: '900' }}>{i + 1}</Text></View>
                      <Text style={{ flex: 1, fontSize: 12.5, color: colors.sub, lineHeight: 20 }}>{s}</Text>
                    </View>
                  ))}
                  {c.progress < 100 && <Btn small label="标记为已学完" variant="soft" onPress={() => complete(c)} style={{ marginTop: 10 }} />}
                </View>
              )}
            </Card>
          );
        })
      ) : tab === 'sim' ? (
        <>
          {sims.map((s) => (
            <Pressable key={s.id} onPress={() => router.push(`/simulation/${s.id}`)} style={{ marginBottom: 10 }}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={styles.simIcon}><Text style={{ fontSize: 25 }}>{s.icon}</Text></View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <AppText style={{ fontSize: 14.5, fontWeight: '900', flex: 1 }}>{s.title}</AppText>
                    <Badge text={s.difficulty} tone={s.difficulty === '进阶' ? 'amber' : 'teal'} />
                  </View>
                  <AppText style={{ fontSize: 11.5, color: colors.sub, marginTop: 5, lineHeight: 18 }} numberOfLines={2}>{s.summary}</AppText>
                  <AppText style={{ fontSize: 10, color: colors.faint, marginTop: 6 }}>预计 {s.minutes} 分钟 · 逐轮决策评分</AppText>
                </View>
                <Ionicons name="chevron-forward" size={17} color={colors.faint} />
              </Card>
            </Pressable>
          ))}
          {sims.length === 0 && <Empty icon="game-controller-outline" title="暂无演练" />}
        </>
      ) : (
        <>
          <Pressable onPress={() => router.push('/quiz')}>
            <LinearGradient colors={['#FFF4F5', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.quizCard}>
              <View style={styles.quizIcon}><Ionicons name="clipboard" size={22} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '900' }}>急救知识考核</Text>
                <Text style={{ fontSize: 11, color: colors.sub, marginTop: 4 }}>随机 10 题 · 80 分合格 · 即时解析</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.faint} />
            </LinearGradient>
          </Pressable>
          <Text style={styles.sectionTitle}>线下培训</Text>
          {sessions.length === 0 ? <Empty icon="school-outline" title="暂无开放培训" desc="辖区发布培训后会显示在这里" /> : sessions.map((s) => (
            <Card key={s.id} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <View style={styles.dateBox}>
                  <Text style={{ fontSize: 17, fontWeight: '900', color: colors.primary }}>{new Date(s.startsAt).getDate() || '—'}</Text>
                  <Text style={{ fontSize: 9, color: colors.faint }}>{new Date(s.startsAt).getMonth() + 1} 月</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontSize: 14, fontWeight: '900' }}>{s.title}</AppText>
                  <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 4 }}>{dateTime(s.startsAt)} · {s.location || s.place}</AppText>
                  <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 3 }}>剩余 {s.remaining} / {s.quota} 名额</AppText>
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 8 }}>
                <Badge text={s.category || '急救培训'} tone="teal" />
                <View style={{ flex: 1 }} />
                <Btn small label={s.mine ? '取消报名' : (s.remaining <= 0 ? '已满员' : '报名')} variant={s.mine ? 'ghost' : 'primary'}
                  disabled={!s.mine && s.remaining <= 0} loading={enrolling === s.id} onPress={() => enroll(s)} />
              </View>
            </Card>
          ))}
          <Pressable onPress={() => router.push('/training')} style={styles.moreLink}>
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>查看我的培训记录</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.primary} />
          </Pressable>
        </>
      )}

      <View style={{ alignItems: 'center', marginTop: 24 }}>
        <Text style={{ fontSize: 9.5, color: colors.faint, letterSpacing: 0.8 }}>智护方舟 · SMART RESCUE ACADEMY</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4, paddingBottom: 10 },
  badge: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow.card },
  title: { fontSize: 24, fontWeight: '900', letterSpacing: 1 },
  sub: { fontSize: 11.5, color: colors.faint, marginTop: 5 },
  hero: { borderRadius: 22, padding: 18, marginTop: 14, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', ...shadow.float },
  heroOrb: { position: 'absolute', right: -26, top: -40, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.09)' },
  heroNum: { color: '#fff', fontSize: 19, fontWeight: '900' },
  heroLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 9, marginTop: 2 },
  heroIcon: { width: 70, height: 70, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 14, padding: 4, marginTop: 16, marginBottom: 12, ...shadow.card },
  segItem: { flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.primarySoft },
  segText: { fontSize: 12, color: colors.sub, fontWeight: '700' },
  courseIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: '#F0F1F3', marginTop: 9, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: colors.primary },
  stepRow: { flexDirection: 'row', gap: 9, marginBottom: 9 },
  stepNum: { width: 20, height: 20, borderRadius: 7, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  simIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#F7F8F9', alignItems: 'center', justifyContent: 'center' },
  quizCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 15, borderWidth: 1, borderColor: colors.line },
  quizIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 15.5, fontWeight: '900', marginTop: 20, marginBottom: 9 },
  dateBox: { width: 48, height: 52, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  moreLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 8 }
});
