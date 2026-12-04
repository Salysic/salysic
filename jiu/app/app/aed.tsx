import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Badge, Btn, Card, Confirm, Empty, Loading, Pill, Screen, Section, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { dateOnly } from '../lib/format';
import { DEFAULT_FIX, distanceMeters, distanceText, getFix, type Fix } from '../lib/location';
import { colors, radius } from '../theme';

type AedItem = {
  id: string;
  name: string;
  status?: string;
  address?: string;
  place?: string;
  location?: { lat: number; lng: number } | null;
  battery?: number | null;
  hours?: string;
  electrodeExpiry?: string | null;
  manager?: string;
  lastInspectionAt?: string | null;
};

type Inspection = { id: string; at?: string | null; volunteer?: string; result?: string };
type AedDetail = { inspections?: Inspection[] };

const errText = (err: unknown) => (err instanceof Error ? err.message : '');

export default function AedScreen() {
  const [items, setItems] = useState<AedItem[]>([]);
  const [fix, setFix] = useState<Fix | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AedDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [inspecting, setInspecting] = useState<AedItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const [res, pos] = await Promise.all([
      api<{ items: AedItem[] }>('/aeds').catch(() => ({ items: [] as AedItem[] })),
      getFix(),
    ]);
    setItems(res.items || []);
    setFix(pos);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const list = useMemo(() => {
    const origin = fix || DEFAULT_FIX;
    return items
      .filter((it) => !onlyAvailable || it.status === 'available')
      .map((it) => ({ ...it, distance: distanceMeters(origin, it.location) }))
      .sort((a, b) => (a.distance ?? 1e12) - (b.distance ?? 1e12));
  }, [items, fix, onlyAvailable]);

  const availableCount = useMemo(() => items.filter((it) => it.status === 'available').length, [items]);

  const records = detail?.inspections || [];

  const toggle = async (item: AedItem) => {
    if (openId === item.id) {
      setOpenId(null);
      setDetail(null);
      return;
    }
    setOpenId(item.id);
    setDetail(null);
    try {
      setDetail(await api<AedDetail>(`/aeds/${item.id}`));
    } catch {
      setDetail(null);
    }
  };

  const submitInspection = async () => {
    if (!inspecting) return;
    setSubmitting(true);
    try {
      await api(`/aeds/${inspecting.id}/inspections`, {
        method: 'POST',
        body: { result: 'normal', items: ['外观完好', '电极片有效', '电量正常'] },
      });
      setInspecting(null);
      await load();
      Alert.alert('已提交', '巡检记录已保存，感谢您的守护。');
    } catch (err) {
      Alert.alert('提交失败', errText(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
      }
    >
      <TopBar
        title="AED 地图"
        subtitle={`${items.length} 台设备 · ${availableCount} 台可用`}
        right={
          <Pill
            icon="filter"
            label="仅看可用"
            tone={onlyAvailable ? 'red' : 'gray'}
            onPress={() => setOnlyAvailable((v) => !v)}
          />
        }
      />

      <View style={s.tip}>
        <Ionicons name="medkit" size={16} color={colors.primary} />
        <AppText style={s.tipText}>
          AED 可被非专业人员使用，开机后按语音提示操作。取到设备后请尽快前往患者身边。
        </AppText>
      </View>

      {loading ? (
        <Loading />
      ) : list.length === 0 ? (
        <Empty icon="medkit-outline" title="暂无 AED 点位" desc="辖区登记 AED 后会显示在这里" />
      ) : (
        <Section title="附近设备" action={<AppText style={s.count}>{list.length} 台</AppText>}>
          {list.map((item) => {
            const open = openId === item.id;
            const available = item.status === 'available';
            return (
              <Card key={item.id} onPress={() => toggle(item)} style={s.card}>
                <View style={s.head}>
                  <View style={[s.icon, { backgroundColor: available ? colors.primarySoft : '#F3F4F6' }]}>
                    <Ionicons name="medkit" size={22} color={available ? colors.primary : colors.faint} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={s.titleRow}>
                      <AppText style={s.name} numberOfLines={1}>
                        {item.name}
                      </AppText>
                      <Badge
                        text={available ? '可用' : item.status === 'fault' ? '故障' : item.status || '未知'}
                        tone={available ? 'green' : 'amber'}
                      />
                    </View>
                    <AppText style={s.addr} numberOfLines={1}>
                      {item.address || item.place || '—'}
                    </AppText>
                    <AppText style={s.meta}>
                      {item.distance != null ? distanceText(item.distance) : '距离未知'} · 电量 {item.battery ?? '—'}% · 开放{' '}
                      {item.hours || '—'}
                    </AppText>
                  </View>
                  <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={17} color={colors.faint} />
                </View>

                {open ? (
                  <View style={s.detail}>
                    <KV label="电极片有效期" value={item.electrodeExpiry ? dateOnly(item.electrodeExpiry) : '—'} />
                    <KV label="管理单位" value={item.manager || '—'} />
                    <KV label="最近巡检" value={item.lastInspectionAt ? dateOnly(item.lastInspectionAt) : '暂无记录'} />
                    {records.length > 0 ? (
                      <View style={{ marginTop: 6 }}>
                        <AppText style={s.subTitle}>巡检记录</AppText>
                        {records.slice(0, 3).map((rec) => (
                          <AppText key={rec.id} style={s.record}>
                            · {dateOnly(rec.at)} {rec.volunteer || ''} · {rec.result === 'normal' ? '正常' : rec.result}
                          </AppText>
                        ))}
                      </View>
                    ) : null}
                    <Btn
                      small
                      label="上报巡检"
                      icon="checkmark-circle-outline"
                      onPress={() => setInspecting(item)}
                      style={{ marginTop: 12, alignSelf: 'flex-start' }}
                    />
                  </View>
                ) : null}
              </Card>
            );
          })}
        </Section>
      )}

      <Confirm
        visible={!!inspecting}
        title="上报巡检"
        message="确认设备外观完好、电极片在有效期内、电量正常？"
        confirmLabel="确认正常"
        cancelLabel="取消"
        loading={submitting}
        onConfirm={submitInspection}
        onCancel={() => setInspecting(null)}
      />
    </Screen>
  );
}

function KV({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.kv}>
      <AppText style={s.kvLabel}>{label}</AppText>
      <AppText style={s.kvValue}>{value}</AppText>
    </View>
  );
}

const s = StyleSheet.create({
  tip: {
    flexDirection: 'row',
    gap: 7,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: 11,
    marginBottom: 4,
  },
  tipText: { flex: 1, fontSize: 11, color: colors.sub, lineHeight: 17 },
  count: { fontSize: 11.5, color: colors.faint },
  card: { marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: 14, fontWeight: '800', flex: 1 },
  addr: { fontSize: 10.5, color: colors.faint, marginTop: 4 },
  meta: { fontSize: 10.5, color: colors.sub, marginTop: 3 },
  detail: { marginTop: 13, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  kvLabel: { fontSize: 11.5, color: colors.faint },
  kvValue: { fontSize: 11.5, color: colors.ink, fontWeight: '600' },
  subTitle: { fontSize: 11, color: colors.faint, marginBottom: 5 },
  record: { fontSize: 10.5, color: colors.sub, marginBottom: 3 },
});
