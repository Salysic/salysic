import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { BrandLockup } from '../../components/BrandLogo';
import { AppText, Badge, Btn, Card, Empty, IconBtn, Loading, Screen, Section, Segmented } from '../../components/ui';
import { api } from '../../lib/api';
import { dateTime } from '../../lib/format';
import { colors, radius, shadow } from '../../theme';

type Tab = 'course' | 'sim' | 'train';

type Course = {
  id?: string;
  title?: string;
  category?: string;
  minutes?: number;
  steps?: string[];
  progress?: number;
};

type Simulation = {
  id?: string;
  title?: string;
  icon?: string;
  difficulty?: string;
  minutes?: number;
  summary?: string;
};

type Session = {
  id?: string;
  title?: string;
  startsAt?: string;
  location?: string;
  place?: string;
  remaining?: number;
  quota?: number;
  category?: string;
  mine?: boolean;
};

const TABS: { label: string; value: Tab }[] = [
  { label: '急救课程', value: 'course' },
  { label: '情景演练', value: 'sim' },
  { label: '培训与考核', value: 'train' },
];

function HeroStat({ value, label }: { value: number; label: string }) {
  return (
    <View>
      <AppText style={s.heroNum}>{value}</AppText>
      <AppText style={s.heroLabel}>{label}</AppText>
    </View>
  );
}

export default function LearnTab() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('course');
  const [courses, setCourses] = useState<Course[]>([]);
  const [sims, setSims] = useState<Simulation[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    const [c, s, t] = await Promise.all([
      api<{ items?: Course[] }>('/courses').catch(() => ({ items: [] as Course[] })),
      api<{ items?: Simulation[] }>('/assistant/simulations').catch(() => ({ items: [] as Simulation[] })),
      api<{ items?: Session[] }>('/training/sessions').catch(() => ({ items: [] as Session[] })),
    ]);
    setCourses(c.items || []);
    setSims(s.items || []);
    setSessions(t.items || []);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const markDone = useCallback(async (c: Course) => {
    if (!c.id) return;
    setBusyId(c.id);
    try {
      await api(`/courses/${c.id}/progress`, { method: 'PUT', body: { progress: 100 } });
      setCourses((prev) => prev.map((x) => (x.id === c.id ? { ...x, progress: 100 } : x)));
    } catch (err: unknown) {
      Alert.alert('操作失败', err instanceof Error ? err.message : '请稍后重试');
    } finally {
      setBusyId('');
    }
  }, []);

  const toggleSession = useCallback(
    async (s: Session) => {
      if (!s.id) return;
      setBusyId(s.id);
      try {
        if (s.mine) await api(`/training/sessions/${s.id}/cancel`, { method: 'POST' });
        else await api(`/training/sessions/${s.id}/enroll`, { method: 'POST' });
        await load();
      } catch (err: unknown) {
        Alert.alert('操作失败', err instanceof Error ? err.message : '请稍后重试');
      } finally {
        setBusyId('');
      }
    },
    [load]
  );

  const done = courses.filter((c) => (c.progress ?? 0) >= 100).length;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={colors.primary}
        />
      }
    >
      <View style={s.header}>
        <BrandLockup compact />
        <IconBtn icon="ribbon" size={40} color={colors.teal} onPress={() => setTab('train')} style={shadow.soft} />
      </View>

      <AppText style={s.title}>急救学习</AppText>
      <AppText style={s.sub}>掌握关键技能，成为社区守护者</AppText>

      <LinearGradient colors={[colors.teal, colors.tealDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <View style={s.heroOrb} />
        <View style={{ flex: 1 }}>
          <AppText style={s.heroKicker}>SMART RESCUE ACADEMY</AppText>
          <AppText style={s.heroTitle}>学一门救命技能</AppText>
          <AppText style={s.heroSub}>课程 · 情景演练 · 持证考核</AppText>
          <View style={{ flexDirection: 'row', gap: 16, marginTop: 14 }}>
            <HeroStat value={courses.length} label="门课程" />
            <HeroStat value={done} label="已学完" />
            <HeroStat value={sims.length} label="个演练" />
          </View>
        </View>
        <View style={s.heroIcon}>
          <Ionicons name="medkit" size={34} color="rgba(255,255,255,0.9)" />
        </View>
      </LinearGradient>

      <View style={{ marginTop: 16, marginBottom: 12 }}>
        <Segmented<Tab> items={TABS} value={tab} onChange={setTab} />
      </View>

      {loading ? (
        <Loading />
      ) : tab === 'course' ? (
        courses.length === 0 ? (
          <Empty icon="book-outline" title="暂无课程" desc="管理员发布课程后会显示在这里" />
        ) : (
          courses.map((c, n) => {
            const id = c.id ?? `course-${n}`;
            const steps = c.steps || [];
            const finished = (c.progress ?? 0) >= 100;
            const expanded = open === id;
            return (
              <Card key={id} style={{ marginBottom: 10 }}>
                <Pressable onPress={() => setOpen(expanded ? null : id)}>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={[s.courseIcon, { backgroundColor: finished ? colors.greenSoft : colors.primarySoft }]}>
                      <Ionicons
                        name={finished ? 'checkmark-done' : 'heart'}
                        size={21}
                        color={finished ? colors.green : colors.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                        <AppText style={{ fontSize: 14.5, fontWeight: '800', flex: 1 }}>{c.title || '未命名课程'}</AppText>
                        <Badge text={finished ? '已完成' : `${c.progress ?? 0}%`} tone={finished ? 'green' : 'gray'} />
                      </View>
                      <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 5 }}>
                        {[
                          c.category,
                          c.minutes != null ? `${c.minutes} 分钟` : '',
                          steps.length ? `${steps.length} 个步骤` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </AppText>
                      <View style={s.progressTrack}>
                        <View style={[s.progressFill, { width: `${Math.min(100, Math.max(0, c.progress ?? 0))}%` }]} />
                      </View>
                    </View>
                    <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={colors.faint} />
                  </View>
                </Pressable>

                {expanded && (
                  <View style={{ marginTop: 14 }}>
                    {steps.map((st, i) => (
                      <View key={i} style={s.stepRow}>
                        <View style={s.stepNum}>
                          <AppText style={s.stepNumText}>{i + 1}</AppText>
                        </View>
                        <AppText style={s.stepText}>{st}</AppText>
                      </View>
                    ))}
                    {!finished && (
                      <Btn
                        small
                        label="标记为已学完"
                        variant="soft"
                        loading={busyId === c.id}
                        onPress={() => markDone(c)}
                        style={{ marginTop: 10 }}
                      />
                    )}
                  </View>
                )}
              </Card>
            );
          })
        )
      ) : tab === 'sim' ? (
        <>
          {sims.map((t, n) => (
            <Pressable
              key={t.id ?? n}
              onPress={() => {
                if (t.id) router.push(`/simulation/${t.id}`);
              }}
              style={{ marginBottom: 10 }}
            >
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={s.simIcon}>
                  {t.icon ? (
                    <Text style={{ fontSize: 25 }}>{t.icon}</Text>
                  ) : (
                    <Ionicons name="game-controller" size={22} color={colors.sub} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <AppText style={{ fontSize: 14.5, fontWeight: '800', flex: 1 }}>{t.title || '未命名演练'}</AppText>
                    {!!t.difficulty && <Badge text={t.difficulty} tone={t.difficulty === '进阶' ? 'amber' : 'teal'} />}
                  </View>
                  {!!t.summary && (
                    <AppText style={{ fontSize: 11.5, color: colors.sub, marginTop: 5, lineHeight: 18 }} numberOfLines={2}>
                      {t.summary}
                    </AppText>
                  )}
                  <AppText style={{ fontSize: 10, color: colors.faint, marginTop: 6 }}>
                    {t.minutes != null ? `预计 ${t.minutes} 分钟` : '预计时长未知'} · 逐轮决策评分
                  </AppText>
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
            <LinearGradient
              colors={[colors.primarySoft, colors.white]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={s.quizCard}
            >
              <View style={s.quizIcon}>
                <Ionicons name="clipboard" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText style={{ fontSize: 15, fontWeight: '800' }}>急救知识考核</AppText>
                <AppText style={{ fontSize: 11, color: colors.sub, marginTop: 4 }}>随机 10 题 · 80 分合格 · 即时解析</AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.faint} />
            </LinearGradient>
          </Pressable>

          <Section title="线下培训">
            {sessions.length === 0 ? (
              <Empty icon="school-outline" title="暂无开放培训" desc="辖区发布培训后会显示在这里" />
            ) : (
              sessions.map((e, n) => {
                const start = e.startsAt ? new Date(e.startsAt) : null;
                const valid = !!start && Number.isFinite(start.getTime());
                const day = valid && start ? String(start.getDate()) : '—';
                const month = valid && start ? `${start.getMonth() + 1} 月` : '待定';
                const full = !e.mine && (e.remaining ?? 0) <= 0;
                return (
                  <Card key={e.id ?? n} style={{ marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <View style={s.dateBox}>
                        <AppText style={s.dateDay}>{day}</AppText>
                        <AppText style={s.dateMonth}>{month}</AppText>
                      </View>
                      <View style={{ flex: 1 }}>
                        <AppText style={{ fontSize: 14, fontWeight: '800' }}>{e.title || '急救培训'}</AppText>
                        <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 4 }}>
                          {[dateTime(e.startsAt), e.location || e.place].filter(Boolean).join(' · ')}
                        </AppText>
                        <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 3 }}>
                          {e.remaining != null || e.quota != null
                            ? `剩余 ${e.remaining ?? 0} / ${e.quota ?? 0} 名额`
                            : '名额待公布'}
                        </AppText>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 8 }}>
                      <Badge text={e.category || '急救培训'} tone="teal" />
                      <View style={{ flex: 1 }} />
                      <Btn
                        small
                        label={e.mine ? '取消报名' : full ? '已满员' : '报名'}
                        variant={e.mine ? 'ghost' : 'primary'}
                        disabled={full}
                        loading={busyId === e.id}
                        onPress={() => toggleSession(e)}
                      />
                    </View>
                  </Card>
                );
              })
            )}

            <Pressable onPress={() => router.push('/training')} style={s.moreLink}>
              <AppText style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>查看我的培训记录</AppText>
              <Ionicons name="arrow-forward" size={14} color={colors.primary} />
            </Pressable>
          </Section>
        </>
      )}

      <View style={{ alignItems: 'center', marginTop: 24 }}>
        <AppText style={{ fontSize: 9.5, color: colors.faint, letterSpacing: 0.8 }}>智护方舟 · SMART RESCUE ACADEMY</AppText>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    paddingBottom: 10,
  },
  title: { fontSize: 19, fontWeight: '800', letterSpacing: 0.2 },
  sub: { fontSize: 11.5, color: colors.faint, marginTop: 3 },
  hero: {
    borderRadius: radius.xl,
    padding: 18,
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    ...shadow.card,
  },
  heroOrb: {
    position: 'absolute',
    right: -26,
    top: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  heroKicker: { color: 'rgba(255,255,255,0.82)', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  heroTitle: { color: '#fff', fontSize: 21, fontWeight: '800', marginTop: 7 },
  heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 11, marginTop: 6 },
  heroNum: { color: '#fff', fontSize: 19, fontWeight: '800' },
  heroLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 9, marginTop: 2 },
  heroIcon: {
    width: 66,
    height: 66,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  courseIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: colors.line, marginTop: 9, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: colors.primary },
  stepRow: { flexDirection: 'row', gap: 9, marginBottom: 9 },
  stepNum: {
    width: 20,
    height: 20,
    borderRadius: 7,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: { fontSize: 10, color: colors.primary, fontWeight: '800' },
  stepText: { flex: 1, fontSize: 12.5, color: colors.sub, lineHeight: 20 },
  simIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quizCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.line,
  },
  quizIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBox: {
    width: 48,
    height: 52,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateDay: { fontSize: 17, fontWeight: '800', color: colors.primary },
  dateMonth: { fontSize: 9, color: colors.faint },
  moreLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 8 },
});
