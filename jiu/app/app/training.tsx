import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Screen, AppText, Badge, Btn, Card, Empty, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { colors } from '@/theme';

export default function Training() {
  const [tab, setTab] = useState<'open' | 'mine'>('open');
  const [sessions, setSessions] = useState<any[]>([]);
  const [mine, setMine] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const [s, m] = await Promise.all([
      api<{ items: any[] }>('/training/sessions').catch(() => ({ items: [] })),
      api<{ items: any[] }>('/training/my').catch(() => ({ items: [] }))
    ]);
    setSessions(s.items || []); setMine(m.items || []); setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const act = async (s: any) => {
    setBusy(s.id);
    try {
      if (s.mine) await api(`/training/sessions/${s.id}/cancel`, { method: 'POST' });
      else await api(`/training/sessions/${s.id}/enroll`, { method: 'POST' });
      await load();
    } finally { setBusy(''); }
  };

  return (
    <Screen>
      <TopBar title="培训与报名" subtitle="线下急救培训 · 持证救护员课程" />
      <View style={styles.segment}>
        {([['open', '开放报名'], ['mine', '我的报名']] as const).map(([k, l]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[styles.segItem, tab === k && styles.segOn]}>
            <Text style={[styles.segText, tab === k && { color: colors.primary, fontWeight: '800' }]}>{l}{k === 'mine' && mine.length ? ` (${mine.length})` : ''}</Text>
          </Pressable>
        ))}
      </View>
      {loading ? <Loading /> : tab === 'open' ? (
        sessions.length === 0 ? <Empty icon="school-outline" title="暂无开放培训" desc="辖区发布培训后会显示在这里" /> : sessions.map((s) => (
          <Card key={s.id} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Badge text={s.category || '急救培训'} tone="teal" />
              {s.mine && <Badge text="已报名" tone="green" />}
              <View style={{ flex: 1 }} />
              <Text style={{ fontSize: 10, color: colors.faint }}>剩余 {s.remaining}/{s.quota}</Text>
            </View>
            <AppText style={{ fontSize: 15.5, fontWeight: '900', marginTop: 9 }}>{s.title}</AppText>
            <AppText style={{ fontSize: 11.5, color: colors.sub, marginTop: 6 }}>{s.description || '急救技能培训'}</AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              <Meta icon="time" text={dateTime(s.startsAt)} />
              <Meta icon="location" text={s.location || s.place || '—'} />
              <Meta icon="person" text={s.teacher || '待定'} />
            </View>
            <Btn small label={s.mine ? '取消报名' : (s.remaining <= 0 ? '名额已满' : '立即报名')} variant={s.mine ? 'ghost' : 'primary'}
              disabled={!s.mine && s.remaining <= 0} loading={busy === s.id} onPress={() => act(s)} style={{ marginTop: 12 }} />
          </Card>
        ))
      ) : (
        mine.length === 0 ? <Empty icon="school-outline" title="还没有报名记录" desc="报名参加线下培训，提升急救能力" /> : mine.map((m) => (
          <Card key={m.enrollmentId || m.id} style={{ marginBottom: 9, flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <View style={styles.icon}><Ionicons name="ribbon" size={19} color={colors.teal} /></View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontSize: 14, fontWeight: '800' }}>{m.title || '培训课程'}</AppText>
              <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 4 }}>{dateTime(m.startsAt)} · {m.location || m.place || ''}</AppText>
            </View>
            <Badge text={m.status === 'enrolled' ? '已报名' : m.status} tone={m.status === 'enrolled' ? 'green' : 'gray'} />
          </Card>
        ))
      )}
    </Screen>
  );
}

function Meta({ icon, text }: any) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name={icon} size={12} color={colors.faint} />
      <Text style={{ fontSize: 10.5, color: colors.sub }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 13, padding: 4, marginBottom: 13 },
  segItem: { flex: 1, height: 35, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  segOn: { backgroundColor: colors.primarySoft },
  segText: { fontSize: 12, color: colors.sub, fontWeight: '700' },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' }
});
