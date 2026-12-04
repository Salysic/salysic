import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, AppText, Badge, Btn, Card, Empty, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { getFix } from '@/lib/location';
import { dateTime } from '@/lib/format';
import { colors, shadow } from '@/theme';

export default function Volunteer() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [places, setPlaces] = useState<any[]>([]);
  const [placeId, setPlaceId] = useState('');
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [v, p, t] = await Promise.all([
      api<any>('/volunteers/me').catch(() => null),
      api<{ items: any[] }>('/places').catch(() => ({ items: [] })),
      api<{ items: any[] }>('/tasks').catch(() => ({ items: [] }))
    ]);
    setMe(v); setPlaces(p.items || []); setTasks(t.items || []);
    if (!placeId && p.items?.length) setPlaceId(p.items[0].id);
    setLoading(false);
  }, [placeId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const apply = async () => {
    setBusy(true);
    try {
      await api('/volunteers/apply', { method: 'POST', body: { placeId } });
      await load();
      Alert.alert('申请已提交', '管理员审核通过后，您就可以接收附近呼救任务。');
    } catch (e: any) { Alert.alert('提交失败', e?.message || ''); }
    finally { setBusy(false); }
  };

  const toggleDuty = async (duty: boolean) => {
    setBusy(true);
    try {
      const fix = await getFix();
      const v = await api<any>('/volunteers/me/duty', { method: 'POST', body: { duty, lat: fix.lat, lng: fix.lng } });
      setMe(v);
    } catch (e: any) { Alert.alert('操作失败', e?.message || ''); }
    finally { setBusy(false); }
  };

  const accept = async (t: any) => {
    try { await api(`/tasks/${t.id}/accept`, { method: 'POST' }); Alert.alert('已接单', '请按任务时间到达现场并签到。'); await load(); }
    catch (e: any) { Alert.alert('接单失败', e?.message || ''); }
  };

  if (loading) return <Screen><TopBar title="救护员" /><Loading /></Screen>;

  if (!me) {
    return (
      <Screen>
        <TopBar title="成为救护员" subtitle="用专业与勇气守护身边人" />
        <LinearGradient colors={['#149C98', '#0B615E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.heroIcon}><Ionicons name="shield-checkmark" size={38} color="#fff" /></View>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 12 }}>社区守护者计划</Text>
          <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11.5, lineHeight: 19, textAlign: 'center', marginTop: 8 }}>
            加入持证救护员队伍，接收 500 米内呼救任务，{'\n'}在专业救援到达前为生命争取时间。
          </Text>
        </LinearGradient>
        <Card style={{ marginTop: 14 }}>
          <Text style={{ fontSize: 14, fontWeight: '900', marginBottom: 10 }}>选择所属辖区</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {places.map((p) => (
              <Pressable key={p.id} onPress={() => setPlaceId(p.id)} style={[styles.place, placeId === p.id && styles.placeOn]}>
                <Text style={{ fontSize: 12, color: placeId === p.id ? '#fff' : colors.ink, fontWeight: '700' }}>{p.name}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ marginTop: 14 }}>
            {['接收附近呼救与调度任务', '参与社区急救培训与演练', '累计志愿服务时长与资质认证'].map((t) => (
              <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Ionicons name="checkmark-circle" size={15} color={colors.teal} />
                <Text style={{ fontSize: 12, color: colors.sub }}>{t}</Text>
              </View>
            ))}
          </View>
          <Btn label={busy ? '提交中…' : '申请加入救护员队伍'} variant="teal" onPress={apply} loading={busy} disabled={!placeId} />
        </Card>
        <Card style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name="ribbon" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}><AppText style={{ fontSize: 12.5, fontWeight: '800' }}>已有救护员证书？</AppText><AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 2 }}>提交资质认证，审核通过后获得派单资格</AppText></View>
          <Pressable onPress={() => router.push('/rescuer')}><Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>去认证</Text></Pressable>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <TopBar title="救护员工作台" subtitle={me.place || ''} />
      <LinearGradient colors={['#149C98', '#0B615E']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.panel}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={styles.panelIcon}><Ionicons name="shield-checkmark" size={28} color="#fff" /></View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ color: '#fff', fontSize: 19, fontWeight: '900' }}>{me.level || '救护员'}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.76)', fontSize: 11, marginTop: 4 }}>{me.place || ''} · 累计服务 {me.hours || 0} 小时</Text>
          </View>
          <Badge text={me.pending ? '待审核' : me.duty ? '值守中' : '离线'} tone={me.pending ? 'amber' : me.duty ? 'green' : 'gray'} />
        </View>
        {!me.pending && (
          <View style={styles.dutyRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>接收呼救任务</Text>
              <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, marginTop: 3 }}>开启后上报位置，接收附近 500 米呼救</Text>
            </View>
            <Switch value={!!me.duty} onValueChange={toggleDuty} disabled={busy}
              trackColor={{ true: 'rgba(255,255,255,0.5)', false: 'rgba(255,255,255,0.18)' }} thumbColor="#fff" />
          </View>
        )}
      </LinearGradient>

      <Text style={styles.section}>我的服务任务</Text>
      {me.tasks?.length ? me.tasks.map((t: any) => (
        <Card key={t.id} style={{ marginBottom: 9 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Badge text={t.status === 'completed' ? '已完成' : t.status === 'checked_in' ? '已签到' : '已接单'} tone={t.status === 'completed' ? 'green' : 'teal'} />
            <AppText style={{ flex: 1, fontSize: 14, fontWeight: '900' }}>{t.title}</AppText>
            <Text style={{ fontSize: 10, color: colors.faint }}>{t.hours || 0}h</Text>
          </View>
          <AppText style={{ fontSize: 11, color: colors.faint, marginTop: 6 }}>{t.place} · {dateTime(t.start)}</AppText>
        </Card>
      )) : <Card><Empty icon="clipboard-outline" title="暂无服务任务" desc="接单后的任务会显示在这里" /></Card>}

      <Text style={styles.section}>可接任务</Text>
      {tasks.length === 0 ? <Card><Empty icon="calendar-outline" title="暂无开放任务" /></Card> : tasks.map((t) => (
        <Card key={t.id} style={{ marginBottom: 9 }}>
          <AppText style={{ fontSize: 14, fontWeight: '900' }}>{t.title}</AppText>
          <AppText style={{ fontSize: 11, color: colors.faint, marginTop: 5 }}>{t.place} · {dateTime(t.start)} · {t.hours || 1} 小时</AppText>
          <Btn small label="接受任务" variant="teal" onPress={() => accept(t)} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Card>
      ))}

      <Btn label="查看救护员资质" variant="ghost" onPress={() => router.push('/rescuer')} style={{ marginTop: 8 }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 22, padding: 22, alignItems: 'center', ...shadow.float },
  heroIcon: { width: 72, height: 72, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  place: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff' },
  placeOn: { backgroundColor: colors.teal, borderColor: colors.teal },
  panel: { borderRadius: 20, padding: 18, ...shadow.float },
  panelIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  dutyRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 13, padding: 12, marginTop: 14 },
  section: { fontSize: 15, fontWeight: '900', marginTop: 20, marginBottom: 9 }
});
