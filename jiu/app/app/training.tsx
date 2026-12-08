import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { AppText, Badge, Btn, Card, Confirm, Empty, Loading, Screen, Segmented, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { dateTime } from '../lib/format';
import { colors, radius } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Session = {
  id: string;
  title?: string;
  category?: string;
  description?: string;
  startsAt?: string;
  location?: string;
  place?: string;
  teacher?: string;
  quota?: number;
  remaining?: number;
  mine?: boolean;
};

type Enrollment = {
  id?: string;
  enrollmentId?: string;
  title?: string;
  startsAt?: string;
  location?: string;
  place?: string;
  status?: string;
};

type Tab = 'open' | 'mine';

function errMsg(e: unknown) {
  return e instanceof Error && e.message ? e.message : '操作失败，请稍后重试';
}

function Meta({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={s.meta}>
      <Ionicons name={icon} size={12} color={colors.faint} />
      <AppText style={s.metaText}>{text}</AppText>
    </View>
  );
}

export default function TrainingScreen() {
  const [tab, setTab] = useState<Tab>('open');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [mine, setMine] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Session | null>(null);

  const load = useCallback(async () => {
    const [open, my] = await Promise.all([
      api<{ items?: Session[] }>('/training/sessions').catch((): { items: Session[] } => ({ items: [] })),
      api<{ items?: Enrollment[] }>('/training/my').catch((): { items: Enrollment[] } => ({ items: [] })),
    ]);
    setSessions(open.items || []);
    setMine(my.items || []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const toggle = async (session: Session) => {
    setBusy(session.id);
    try {
      if (session.mine) {
        await api<unknown>(`/training/sessions/${session.id}/cancel`, { method: 'POST' });
      } else {
        await api<unknown>(`/training/sessions/${session.id}/enroll`, { method: 'POST' });
      }
      await load();
    } catch (e) {
      Alert.alert('操作失败', errMsg(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar title="培训与报名" subtitle="线下急救培训 · 持证救护员课程" />

      <Segmented<Tab>
        items={[
          { label: '开放报名', value: 'open' },
          { label: mine.length ? `我的报名 (${mine.length})` : '我的报名', value: 'mine' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {loading ? (
        <Loading />
      ) : tab === 'open' ? (
        sessions.length === 0 ? (
          <Empty icon="school-outline" title="暂无开放培训" desc="辖区发布培训后会显示在这里" />
        ) : (
          <View style={{ marginTop: 13 }}>
            {sessions.map((session) => {
              const full = typeof session.remaining === 'number' && session.remaining <= 0;
              const hasQuota = typeof session.remaining === 'number' || typeof session.quota === 'number';
              return (
                <Card key={session.id} style={{ marginBottom: 10 }}>
                  <View style={s.head}>
                    <Badge text={session.category || '急救培训'} tone="teal" />
                    {!!session.mine && <Badge text="已报名" tone="green" />}
                    <View style={{ flex: 1 }} />
                    {hasQuota && (
                      <AppText style={s.quota}>
                        剩余 {session.remaining ?? '—'}/{session.quota ?? '—'}
                      </AppText>
                    )}
                  </View>
                  <AppText style={s.title}>{session.title || '培训课程'}</AppText>
                  <AppText style={s.desc}>{session.description || '急救技能培训'}</AppText>
                  <View style={s.metaRow}>
                    <Meta icon="time" text={dateTime(session.startsAt)} />
                    <Meta icon="location" text={session.location || session.place || '—'} />
                    <Meta icon="person" text={session.teacher || '待定'} />
                  </View>
                  <Btn
                    small
                    label={session.mine ? '取消报名' : full ? '名额已满' : '立即报名'}
                    variant={session.mine ? 'ghost' : 'primary'}
                    disabled={!session.mine && full}
                    loading={busy === session.id}
                    onPress={() => (session.mine ? setCancelTarget(session) : toggle(session))}
                    style={{ marginTop: 12 }}
                  />
                </Card>
              );
            })}
          </View>
        )
      ) : mine.length === 0 ? (
        <Empty icon="school-outline" title="还没有报名记录" desc="报名参加线下培训，提升急救能力" />
      ) : (
        <View style={{ marginTop: 13 }}>
          {mine.map((item, i) => (
            <Card key={item.enrollmentId || item.id || `mine-${i}`} style={s.mineCard}>
              <View style={s.mineIcon}>
                <Ionicons name="ribbon" size={19} color={colors.teal} />
              </View>
              <View style={{ flex: 1 }}>
                <AppText style={{ fontSize: 14, fontWeight: '800' }}>{item.title || '培训课程'}</AppText>
                <AppText style={s.mineMeta}>
                  {dateTime(item.startsAt)} · {item.location || item.place || ''}
                </AppText>
              </View>
              <Badge text={item.status === 'enrolled' ? '已报名' : item.status || '已报名'} tone={item.status === 'enrolled' ? 'green' : 'gray'} />
            </Card>
          ))}
        </View>
      )}

      <Confirm
        visible={!!cancelTarget}
        title="取消报名？"
        message="取消后名额将释放给其他居民，确认取消该培训报名？"
        confirmLabel="取消报名"
        cancelLabel="再想想"
        danger
        loading={!!cancelTarget && busy === cancelTarget.id}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          const target = cancelTarget;
          setCancelTarget(null);
          if (target) toggle(target);
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  quota: { fontSize: 10.5, color: colors.faint },
  title: { fontSize: 15.5, fontWeight: '800', marginTop: 9 },
  desc: { fontSize: 12, color: colors.sub, marginTop: 6, lineHeight: 18 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 11, color: colors.sub },
  mineCard: { marginBottom: 9, flexDirection: 'row', alignItems: 'center', gap: 11 },
  mineIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mineMeta: { fontSize: 11, color: colors.faint, marginTop: 4 },
});
