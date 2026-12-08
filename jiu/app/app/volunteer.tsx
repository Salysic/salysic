import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { AppText, Badge, Btn, Card, Confirm, Empty, Loading, Screen, Section, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { dateTime } from '../lib/format';
import { getFix } from '../lib/location';
import { colors, radius, shadow } from '../theme';

type Place = { id: string; name: string };

type Task = {
  id: string;
  title: string;
  place?: string;
  start?: string;
  hours?: number;
  status?: string;
};

type Volunteer = {
  place?: string;
  level?: string;
  hours?: number;
  pending?: boolean;
  duty?: boolean;
  tasks?: Task[];
};

const BENEFITS = ['接收附近呼救与调度任务', '参与社区急救培训与演练', '累计志愿服务时长与资质认证'];

function errMsg(e: unknown) {
  return e instanceof Error && e.message ? e.message : '操作失败，请稍后重试';
}

function taskLabel(status?: string) {
  if (status === 'completed') return '已完成';
  if (status === 'checked_in') return '已签到';
  return '已接单';
}

export default function VolunteerScreen() {
  const router = useRouter();
  const [me, setMe] = useState<Volunteer | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [placeId, setPlaceId] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [acceptTarget, setAcceptTarget] = useState<Task | null>(null);

  const load = useCallback(async () => {
    const [volunteer, placeList, taskList] = await Promise.all([
      api<Volunteer | null>('/volunteers/me').catch(() => null),
      api<{ items?: Place[] }>('/places').catch((): { items: Place[] } => ({ items: [] })),
      api<{ items?: Task[] }>('/tasks').catch((): { items: Task[] } => ({ items: [] })),
    ]);
    setMe(volunteer);
    setPlaces(placeList.items || []);
    setTasks(taskList.items || []);
    setPlaceId((prev) => prev || placeList.items?.[0]?.id || '');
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

  const apply = async () => {
    if (!placeId) return;
    setBusy(true);
    try {
      await api<unknown>('/volunteers/apply', { method: 'POST', body: { placeId } });
      await load();
      Alert.alert('申请已提交', '管理员审核通过后，您就可以接收附近呼救任务。');
    } catch (e) {
      Alert.alert('提交失败', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const setDuty = async (next: boolean) => {
    setBusy(true);
    try {
      const fix = await getFix();
      const volunteer = await api<Volunteer>('/volunteers/me/duty', {
        method: 'POST',
        body: { duty: next, lat: fix.lat, lng: fix.lng },
      });
      setMe(volunteer);
    } catch (e) {
      Alert.alert('操作失败', errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const accept = async (task: Task) => {
    try {
      await api<unknown>(`/tasks/${task.id}/accept`, { method: 'POST' });
      Alert.alert('已接单', '请按任务时间到达现场并签到。');
      await load();
    } catch (e) {
      Alert.alert('接单失败', errMsg(e));
    }
  };

  if (loading) {
    return (
      <Screen>
        <TopBar title="救护员" />
        <Loading />
      </Screen>
    );
  }

  if (me) {
    const myTasks = me.tasks || [];
    return (
      <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
        <TopBar title="救护员工作台" subtitle={me.place || ''} />

        <LinearGradient colors={[colors.teal, colors.tealDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.panel}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={s.panelIcon}>
              <Ionicons name="shield-checkmark" size={28} color="#fff" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <AppText style={s.panelTitle}>{me.level || '救护员'}</AppText>
              <AppText style={s.panelSub}>
                {me.place || ''} · 累计服务 {me.hours || 0} 小时
              </AppText>
            </View>
            <Badge text={me.pending ? '待审核' : me.duty ? '值守中' : '离线'} tone={me.pending ? 'amber' : me.duty ? 'green' : 'gray'} />
          </View>

          {me.pending ? (
            <View style={s.dutyRow}>
              <Ionicons name="time-outline" size={16} color="rgba(255,255,255,0.86)" />
              <AppText style={s.dutyDesc}>申请审核通过后，即可开启值守接收附近呼救。</AppText>
            </View>
          ) : (
            <View style={s.dutyRow}>
              <View style={{ flex: 1 }}>
                <AppText style={s.dutyTitle}>接收呼救任务</AppText>
                <AppText style={s.dutyDesc}>开启后上报位置，接收附近 500 米呼救</AppText>
              </View>
              <Switch
                value={!!me.duty}
                onValueChange={setDuty}
                disabled={busy}
                trackColor={{ true: 'rgba(255,255,255,0.5)', false: 'rgba(255,255,255,0.18)' }}
                thumbColor="#fff"
              />
            </View>
          )}
        </LinearGradient>

        <Section title="我的服务任务">
          {myTasks.length ? (
            myTasks.map((task) => (
              <Card key={task.id} style={{ marginBottom: 9 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <Badge text={taskLabel(task.status)} tone={task.status === 'completed' ? 'green' : 'teal'} />
                  <AppText style={{ flex: 1, fontSize: 14, fontWeight: '800' }}>{task.title}</AppText>
                  <AppText style={s.taskHours}>{task.hours || 0}h</AppText>
                </View>
                <AppText style={s.taskMeta}>
                  {task.place || '—'} · {dateTime(task.start)}
                </AppText>
              </Card>
            ))
          ) : (
            <Card>
              <Empty icon="clipboard-outline" title="暂无服务任务" desc="接单后的任务会显示在这里" />
            </Card>
          )}
        </Section>

        <Section title="可接任务">
          {tasks.length === 0 ? (
            <Card>
              <Empty icon="calendar-outline" title="暂无开放任务" desc="辖区发布任务后会显示在这里" />
            </Card>
          ) : (
            tasks.map((task) => (
              <Card key={task.id} style={{ marginBottom: 9 }}>
                <AppText style={{ fontSize: 14, fontWeight: '800' }}>{task.title}</AppText>
                <AppText style={s.taskMeta}>
                  {task.place || '—'} · {dateTime(task.start)} · {task.hours || 1} 小时
                </AppText>
                <Btn
                  small
                  label="接受任务"
                  variant="teal"
                  icon="checkmark"
                  onPress={() => setAcceptTarget(task)}
                  style={{ marginTop: 10, alignSelf: 'flex-start' }}
                />
              </Card>
            ))
          )}
        </Section>

        <Btn label="查看救护员资质" variant="ghost" icon="ribbon" onPress={() => router.push('/rescuer')} style={{ marginTop: 8 }} />

        <Confirm
          visible={!!acceptTarget}
          title="接受任务？"
          message="接单后请按任务时间到达现场并签到，确认接受该任务？"
          confirmLabel="接受任务"
          cancelLabel="取消"
          onCancel={() => setAcceptTarget(null)}
          onConfirm={() => {
            const target = acceptTarget;
            setAcceptTarget(null);
            if (target) accept(target);
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar title="成为救护员" subtitle="用专业与勇气守护身边人" />

      <LinearGradient colors={[colors.teal, colors.tealDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
        <View style={s.heroIcon}>
          <Ionicons name="shield-checkmark" size={38} color="#fff" />
        </View>
        <AppText style={s.heroTitle}>社区守护者计划</AppText>
        <AppText style={s.heroDesc}>
          加入持证救护员队伍，接收 500 米内呼救任务，{'\n'}在专业救援到达前为生命争取时间。
        </AppText>
      </LinearGradient>

      <Card style={{ marginTop: 14 }}>
        <AppText style={s.cardTitle}>选择所属辖区</AppText>
        {places.length === 0 ? (
          <AppText style={s.emptyPlaces}>暂无可选辖区，请稍后重试</AppText>
        ) : (
          <View style={s.chipRow}>
            {places.map((place) => (
              <Pressable
                key={place.id}
                onPress={() => setPlaceId(place.id)}
                style={[s.chip, placeId === place.id && s.chipOn]}
              >
                <AppText style={[s.chipText, placeId === place.id && { color: '#fff' }]}>{place.name}</AppText>
              </Pressable>
            ))}
          </View>
        )}

        <View style={{ marginTop: 14 }}>
          {BENEFITS.map((item) => (
            <View key={item} style={s.benefit}>
              <Ionicons name="checkmark-circle" size={15} color={colors.teal} />
              <AppText style={s.benefitText}>{item}</AppText>
            </View>
          ))}
        </View>

        <Btn label={busy ? '提交中…' : '申请加入救护员队伍'} variant="teal" loading={busy} disabled={!placeId} onPress={apply} />
      </Card>

      <Card style={s.certCard}>
        <View style={s.certIcon}>
          <Ionicons name="ribbon" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <AppText style={{ fontSize: 12.5, fontWeight: '800' }}>已有救护员证书？</AppText>
          <AppText style={s.certDesc}>提交资质认证，审核通过后获得派单资格</AppText>
        </View>
        <Pressable onPress={() => router.push('/rescuer')} hitSlop={8}>
          <AppText style={s.certLink}>去认证</AppText>
        </Pressable>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: 22, alignItems: 'center', ...shadow.float },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: radius.xxl,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 12 },
  heroDesc: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, lineHeight: 19, textAlign: 'center', marginTop: 8 },
  panel: { borderRadius: radius.xl, padding: 18, ...shadow.float },
  panelIcon: {
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelTitle: { color: '#fff', fontSize: 19, fontWeight: '900' },
  panelSub: { color: 'rgba(255,255,255,0.76)', fontSize: 11, marginTop: 4 },
  dutyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: radius.md,
    padding: 12,
    marginTop: 14,
  },
  dutyTitle: { color: '#fff', fontSize: 13, fontWeight: '800' },
  dutyDesc: { flex: 1, color: 'rgba(255,255,255,0.72)', fontSize: 10.5, marginTop: 3, lineHeight: 16 },
  taskHours: { fontSize: 10.5, color: colors.faint },
  taskMeta: { fontSize: 11, color: colors.faint, marginTop: 6 },
  cardTitle: { fontSize: 15.5, fontWeight: '800', marginBottom: 10 },
  emptyPlaces: { fontSize: 12, color: colors.faint },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: colors.teal, borderColor: colors.teal },
  chipText: { fontSize: 12, color: colors.ink, fontWeight: '700' },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  benefitText: { fontSize: 12, color: colors.sub },
  certCard: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  certIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  certDesc: { fontSize: 10.5, color: colors.faint, marginTop: 2 },
  certLink: { color: colors.primary, fontSize: 12, fontWeight: '800' },
});
