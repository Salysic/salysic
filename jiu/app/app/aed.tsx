import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, AppText, Badge, Btn, Card, Empty, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { getFix, distanceMeters, distanceText, Fix } from '@/lib/location';
import { dateOnly } from '@/lib/format';
import { colors, shadow } from '@/theme';

export default function AedList() {
  const [items, setItems] = useState<any[]>([]);
  const [fix, setFix] = useState<Fix | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [only, setOnly] = useState(false);

  const load = useCallback(async () => {
    const [a, f] = await Promise.all([api<{ items: any[] }>('/aeds').catch(() => ({ items: [] })), getFix()]);
    setItems(a.items || []); setFix(f); setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => {
    const center = fix || { lat: 38.04276, lng: 114.51486 };
    return items.filter((a) => !only || a.status === 'available').map((a) => ({
      ...a, distance: distanceMeters(center, a.location)
    })).sort((a, b) => (a.distance ?? 1e12) - (b.distance ?? 1e12));
  }, [items, fix, only]);

  const toggle = async (a: any) => {
    if (open === a.id) { setOpen(null); setDetail(null); return; }
    setOpen(a.id);
    setDetail(null);
    try { setDetail(await api(`/aeds/${a.id}`)); } catch (e) { /* ignore */ }
  };

  const inspect = async (a: any) => {
    Alert.alert('上报巡检', '确认设备外观完好、电极片在有效期内、电量正常？', [
      { text: '取消', style: 'cancel' },
      { text: '确认正常', onPress: async () => {
        await api(`/aeds/${a.id}/inspections`, { method: 'POST', body: { result: 'normal', items: ['外观完好', '电极片有效', '电量正常'] } }).catch(() => { });
        await load();
        Alert.alert('已提交', '巡检记录已保存，感谢您的守护。');
      } }
    ]);
  };

  return (
    <Screen>
      <TopBar title="AED 地图" subtitle={`${items.length} 台设备 · ${items.filter((a) => a.status === 'available').length} 台可用`}
        right={<Pressable onPress={() => setOnly(!only)} style={[styles.filter, only && { backgroundColor: colors.primary }]}>
          <Text style={{ fontSize: 11, color: only ? '#fff' : colors.sub, fontWeight: '700' }}>仅看可用</Text>
        </Pressable>} />
      <View style={styles.tip}>
        <Ionicons name="medkit" size={16} color={colors.primary} />
        <Text style={{ flex: 1, fontSize: 11, color: colors.sub, lineHeight: 17 }}>AED 可被非专业人员使用，开机后按语音提示操作。取到设备后请尽快前往患者身边。</Text>
      </View>
      {loading ? <Loading /> : list.length === 0 ? <Empty icon="medkit-outline" title="暂无 AED 点位" desc="辖区登记 AED 后会显示在这里" /> : list.map((a) => {
        const expanded = open === a.id;
        return (
          <Pressable key={a.id} onPress={() => toggle(a)} style={{ marginBottom: 9 }}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={[styles.icon, { backgroundColor: a.status === 'available' ? colors.primarySoft : '#F3F4F6' }]}>
                  <Ionicons name="medkit" size={22} color={a.status === 'available' ? colors.primary : colors.faint} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <AppText style={{ fontSize: 14, fontWeight: '900', flex: 1 }}>{a.name}</AppText>
                    <Badge text={a.status === 'available' ? '可用' : a.status === 'fault' ? '故障' : (a.status || '未知')} tone={a.status === 'available' ? 'green' : 'amber'} />
                  </View>
                  <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 4 }}>{a.address || a.place}</AppText>
                  <AppText style={{ fontSize: 10.5, color: colors.sub, marginTop: 3 }}>
                    {a.distance != null ? distanceText(a.distance) : '距离未知'} · 电量 {a.battery ?? '—'}% · 开放 {a.hours || '—'}
                  </AppText>
                </View>
                <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={colors.faint} />
              </View>
              {expanded && (
                <View style={{ marginTop: 13, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
                  <Info label="电极片有效期" value={a.electrodeExpiry ? dateOnly(a.electrodeExpiry) : '—'} />
                  <Info label="管理单位" value={a.manager || '—'} />
                  <Info label="最近巡检" value={a.lastInspectionAt ? dateOnly(a.lastInspectionAt) : '暂无记录'} />
                  {!!detail?.inspections?.length && (
                    <View style={{ marginTop: 6 }}>
                      <Text style={{ fontSize: 11, color: colors.faint, marginBottom: 5 }}>巡检记录</Text>
                      {detail.inspections.slice(0, 3).map((i: any) => (
                        <Text key={i.id} style={{ fontSize: 10.5, color: colors.sub, marginBottom: 3 }}>· {dateOnly(i.at)} {i.volunteer || ''} · {i.result === 'normal' ? '正常' : i.result}</Text>
                      ))}
                    </View>
                  )}
                  <Btn small label="上报巡检" icon="checkmark-circle-outline" onPress={() => inspect(a)} style={{ marginTop: 11 }} />
                </View>
              )}
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text style={{ fontSize: 11.5, color: colors.faint }}>{label}</Text>
      <Text style={{ fontSize: 11.5, color: colors.ink, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  filter: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line },
  tip: { flexDirection: 'row', gap: 7, backgroundColor: colors.primarySoft, borderRadius: 12, padding: 11, marginBottom: 13 },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }
});
