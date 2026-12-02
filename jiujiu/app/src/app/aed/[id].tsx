import React, { useCallback, useEffect, useState } from 'react';
import { View, Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../auth/AuthContext';
import { api, showApiError, AedDetail } from '../../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner, Chip, Divider } from '../../components/UI';
import { palette, spacing } from '../../theme';
import { statusLabel, formatDateTime, relativeTime } from '../../format';

const ITEM_OPTIONS: { key: string; label: string }[] = [
  { key: 'device_present', label: '设备在位' },
  { key: 'battery_ok', label: '电量正常' },
  { key: 'electrode_ok', label: '电极片有效' },
  { key: 'access_clear', label: '取用通道畅通' }
];

export default function AedDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { care } = useAuth();
  const [data, setData] = useState<AedDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<'normal' | 'fault'>('normal');
  const [items, setItems] = useState<string[]>(ITEM_OPTIONS.map((i) => i.key));
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const d = await api.aed(id);
      setData(d);
    } catch (e) {
      showApiError(e);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleItem = (k: string) => {
    setItems((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  };

  const submit = async () => {
    if (!data) return;
    setSaving(true);
    try {
      await api.aedInspect(data.id, result, items);
      Alert.alert('巡检已提交', result === 'fault' ? '已标记为故障，将通知维护人员。' : '设备状态正常。');
      await load();
    } catch (e) {
      showApiError(e);
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return (
      <Screen care={care}>
        <Spinner label="加载 AED…" />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen care={care}>
        <Card>
          <Txt variant="h2">AED 不存在</Txt>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen care={care}>
      <Card>
        <Row>
          <Txt variant="h2">{data.name}</Txt>
          <Badge label={statusLabel(data.status)} tone={data.status === 'normal' ? 'success' : data.status === 'fault' ? 'danger' : 'warning'} />
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          {data.place} · {data.address}
        </Txt>
        <Divider />
        <Txt variant="caption" style={{ color: palette.muted }}>
          开放时间：{data.hours}
        </Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          管理员：{data.manager} · 电极片到期 {data.electrodeExpiry}
        </Txt>
        <Row style={{ marginTop: spacing.sm }}>
          <Badge label={`电量 ${data.battery}%`} tone={data.battery > 50 ? 'success' : 'warning'} />
          <Badge label={`坐标 ${data.location.lat.toFixed(4)}, ${data.location.lng.toFixed(4)}`} tone="muted" />
        </Row>
        {data.lastInspectionAt && (
          <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
            上次巡检：{relativeTime(data.lastInspectionAt)}（{formatDateTime(data.lastInspectionAt)}）
          </Txt>
        )}
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          巡检登记
        </Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginBottom: spacing.xs }}>
          检查结果
        </Txt>
        <View style={{ flexDirection: 'row' }}>
          <Chip label="正常" active={result === 'normal'} onPress={() => setResult('normal')} />
          <Chip label="故障" active={result === 'fault'} onPress={() => setResult('fault')} />
        </View>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.md, marginBottom: spacing.xs }}>
          巡检项（可多选）
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {ITEM_OPTIONS.map((it) => (
            <Chip key={it.key} label={it.label} active={items.includes(it.key)} onPress={() => toggleItem(it.key)} />
          ))}
        </View>
        <Button title={saving ? '提交中…' : '提交巡检'} onPress={submit} loading={saving} style={{ marginTop: spacing.lg }} />
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          巡检记录
        </Txt>
        {data.inspections.length === 0 ? (
          <Txt variant="muted">暂无巡检记录</Txt>
        ) : (
          data.inspections.map((i) => (
            <View key={i.id} style={{ paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: palette.border }}>
              <Row>
                <Badge label={i.result === 'normal' ? '正常' : '故障'} tone={i.result === 'normal' ? 'success' : 'danger'} />
                <Txt variant="caption" style={{ color: palette.muted }}>{formatDateTime(i.at)}</Txt>
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                {i.items.map((k) => ITEM_OPTIONS.find((o) => o.key === k)?.label || k).join('、') || '—'}
              </Txt>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}
