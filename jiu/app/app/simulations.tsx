import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Screen, AppText, Badge, Card, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { colors } from '@/theme';

export default function Simulations() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api<{ items: any[] }>('/assistant/simulations').then((d) => setItems(d.items || [])).finally(() => setLoading(false));
  }, []);
  return (
    <Screen>
      <TopBar title="情景演练" subtitle="在真实场景中练习急救决策" />
      <View style={styles.tip}>
        <Ionicons name="bulb" size={17} color={colors.teal} />
        <Text style={{ flex: 1, fontSize: 11.5, color: colors.sub, lineHeight: 18 }}>每个演练包含多个关键决策点，系统会即时反馈并给出综合评分。</Text>
      </View>
      {loading ? <Loading /> : items.map((s) => (
        <Pressable key={s.id} onPress={() => router.push(`/simulation/${s.id}`)} style={{ marginBottom: 10 }}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={styles.icon}><Text style={{ fontSize: 27 }}>{s.icon}</Text></View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <AppText style={{ fontSize: 15, fontWeight: '900', flex: 1 }}>{s.title}</AppText>
                <Badge text={s.difficulty} tone={s.difficulty === '进阶' ? 'amber' : 'teal'} />
              </View>
              <AppText style={{ fontSize: 11.5, color: colors.sub, lineHeight: 18, marginTop: 5 }} numberOfLines={2}>{s.summary}</AppText>
              <AppText style={{ fontSize: 10, color: colors.faint, marginTop: 6 }}>约 {s.minutes} 分钟</AppText>
            </View>
            <Ionicons name="chevron-forward" size={17} color={colors.faint} />
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tip: { flexDirection: 'row', gap: 8, backgroundColor: colors.tealSoft, borderRadius: 12, padding: 11, marginBottom: 14 },
  icon: { width: 54, height: 54, borderRadius: 16, backgroundColor: '#F7F8F9', alignItems: 'center', justifyContent: 'center' }
});
