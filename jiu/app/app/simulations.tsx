import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppText, Badge, Btn, Card, Empty, Loading, Screen, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { colors, radius } from '../theme';

type Sim = {
  id: string;
  title: string;
  icon?: string;
  difficulty?: string;
  minutes?: number;
  summary?: string;
};

function errText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function SimulationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<Sim[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api<{ items?: Sim[] }>('/assistant/simulations');
      setItems(data.items || []);
      setErr('');
    } catch (e) {
      setErr(errText(e, '演练列表加载失败'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
      <TopBar title="情景演练" subtitle="在真实场景中练习急救决策" />

      <View style={s.tip}>
        <Ionicons name="bulb" size={17} color={colors.teal} />
        <AppText style={{ flex: 1, fontSize: 11.5, color: colors.sub, lineHeight: 18 }}>
          每个演练包含多个关键决策点，系统会即时反馈并给出综合评分。
        </AppText>
      </View>

      {loading ? (
        <Loading text="正在加载演练" />
      ) : err ? (
        <Empty
          icon="warning-outline"
          title="加载失败"
          desc={err}
          action={<Btn label="重新加载" variant="soft" small onPress={load} />}
        />
      ) : items.length === 0 ? (
        <Empty icon="game-controller-outline" title="暂无演练" desc="稍后再来看看新的急救情景演练" />
      ) : (
        items.map((it) => (
          <Card
            key={it.id}
            onPress={() => router.push(`/simulation/${it.id}`)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}
          >
            <View style={s.icon}>
              <Text style={{ fontSize: 27 }}>{it.icon}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <AppText style={{ fontSize: 15, fontWeight: '800', flex: 1 }}>{it.title}</AppText>
                {it.difficulty ? <Badge text={it.difficulty} tone={it.difficulty === '进阶' ? 'amber' : 'teal'} /> : null}
              </View>
              <AppText style={{ fontSize: 11.5, color: colors.sub, lineHeight: 18, marginTop: 5 }} numberOfLines={2}>
                {it.summary}
              </AppText>
              <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 6 }}>约 {it.minutes} 分钟</AppText>
            </View>
            <Ionicons name="chevron-forward" size={17} color={colors.faint} />
          </Card>
        ))
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  tip: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.tealSoft,
    borderRadius: radius.md,
    padding: 11,
    marginBottom: 14,
  },
  icon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#F7F8F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
