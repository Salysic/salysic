import React, { useCallback, useState } from 'react';
import { View, Pressable, Alert } from 'react-native';
import { useLocalSearchParams, useFocusEffect, router } from 'expo-router';
import { useAuth } from '../../auth/AuthContext';
import { api, showApiError, DeviceDetail } from '../../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner } from '../../components/UI';
import { Icon, IconName } from '../../components/Icons';
import { palette, spacing, tints } from '../../theme';

const TYPE_ICON: Record<string, IconName> = { wearable: 'heart', aed: 'health', vehicle: 'van', gateway: 'pulse' };
const TYPE_TINT: Record<string, keyof typeof tints> = { wearable: 'red', aed: 'green', vehicle: 'blue', gateway: 'violet' };
const TONE: Record<string, 'success' | 'warning' | 'danger' | 'muted'> = {
  online: 'success', alarm: 'danger', maintenance: 'warning', offline: 'muted'
};
const LEVEL_COLOR: Record<string, string> = { critical: palette.danger, warning: palette.warning, info: palette.success };

function fmt(iso: string | null) {
  if (!iso) return '—';
  return iso.slice(5, 16).replace('T', ' ');
}

export default function DeviceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { care } = useAuth();
  const [data, setData] = useState<DeviceDetail | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setData(await api.device(String(id)));
    } catch (e) {
      showApiError(e, '加载设备失败');
    }
  };
  useFocusEffect(useCallback(() => { load(); }, [id]));

  if (!data) {
    return (
      <Screen care={care}><Spinner label="加载设备…" /></Screen>
    );
  }

  const d = data.device;
  const tint = tints[TYPE_TINT[d.type] || 'red'];
  const latest = data.telemetry[0];
  const hr = latest?.hr ?? d.meta?.hr ?? null;
  const spo2 = latest?.spo2 ?? d.meta?.spo2 ?? null;

  const testAlert = () => {
    Alert.alert('触发测试告警', '将写入一条紧急告警并推送通知，用于验证告警链路。', [
      { text: '取消', style: 'cancel' },
      {
        text: '触发',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await api.deviceTestAlert(d.id);
            await load();
            Alert.alert('已触发', '告警已记录，并已向你的账号推送通知。');
          } catch (e) {
            showApiError(e, '触发失败');
          } finally {
            setBusy(false);
          }
        }
      }
    ]);
  };

  const unbind = () => {
    Alert.alert('解绑设备', '解绑后将停止接收该设备的体征与告警数据。', [
      { text: '取消', style: 'cancel' },
      {
        text: '解绑',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await api.deviceUnbind(d.id);
            router.back();
          } catch (e) {
            showApiError(e, '解绑失败');
          } finally {
            setBusy(false);
          }
        }
      }
    ]);
  };

  return (
    <Screen care={care} style={{ paddingBottom: 40 }}>
      <Card>
        <Row>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: tint.bg, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md }}>
              <Icon name={TYPE_ICON[d.type] || 'pulse'} size={24} color={tint.fg} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bold" style={{ fontSize: 17 }} numberOfLines={1}>{d.name}</Txt>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 3 }}>{d.typeLabel} · {d.place || '未分配辖区'}</Txt>
            </View>
          </View>
          <Badge label={d.statusLabel} tone={TONE[d.status] || 'muted'} />
        </Row>
        <Row style={{ marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: palette.line }}>
          <Txt variant="caption" style={{ color: palette.muted }}>型号 {d.model || '—'}</Txt>
          <Txt variant="caption" style={{ color: palette.muted }}>SN {d.serialNo || '—'}</Txt>
        </Row>
      </Card>

      <View style={{ flexDirection: 'row', marginBottom: spacing.md }}>
        {[
          { label: '电量', value: d.battery == null ? '—' : d.battery + '%', color: (d.battery ?? 100) <= 20 ? palette.danger : palette.ink },
          { label: '心率', value: hr == null ? '—' : hr + '', unit: hr == null ? '' : 'bpm', color: palette.ink },
          { label: '血氧', value: spo2 == null ? '—' : spo2 + '', unit: spo2 == null ? '' : '%', color: palette.ink },
          { label: '最后在线', value: d.lastSeenAt ? fmt(d.lastSeenAt) : '—', color: palette.ink, small: true }
        ].map((m, i) => (
          <View key={m.label} style={{ flex: 1, backgroundColor: palette.card, borderRadius: 14, paddingVertical: 12, alignItems: 'center', marginLeft: i === 0 ? 0 : 8 }}>
            <Txt style={{ fontSize: m.small ? 11 : 18, fontWeight: '800', color: m.color, marginTop: m.small ? 4 : 0 }}>{m.value}</Txt>
            <Txt style={{ fontSize: 10, color: palette.muted, marginTop: 2 }}>{m.label}{m.unit ? ' / ' + m.unit : ''}</Txt>
          </View>
        ))}
      </View>

      {data.mine && (
        <Card>
          <Txt variant="bold" style={{ marginBottom: spacing.sm }}>设备操作</Txt>
          <Row>
            <Button title="触发测试告警" variant="outline" style={{ flex: 1, marginRight: spacing.sm }} loading={busy} onPress={testAlert} />
            <Button title="解绑设备" variant="ghost" style={{ flex: 1 }} onPress={unbind} />
          </Row>
          {d.hasToken && (
            <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
              设备接入令牌由管理员在后台轮换，App 不展示令牌。
            </Txt>
          )}
        </Card>
      )}

      {!!data.linked && (
        <Card>
          <Row>
            <Txt variant="bold">关联资源</Txt>
            <Badge label={data.linked.kind === 'aed' ? 'AED' : '救护车'} tone="primary" />
          </Row>
          <Txt style={{ marginTop: spacing.sm }}>{data.linked.name}</Txt>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 3 }}>
            状态 {data.linked.status}{data.linked.battery != null ? ' · 电量 ' + data.linked.battery + '%' : ''}
          </Txt>
          <Pressable onPress={() => router.push(data.linked.kind === 'aed' ? '/aed/' + data.linked.id : '/fleet')} style={{ marginTop: spacing.sm }}>
            <Txt variant="caption" style={{ color: palette.primary, fontWeight: '700' }}>查看资源详情 ›</Txt>
          </Pressable>
        </Card>
      )}

      <Card>
        <Row style={{ marginBottom: spacing.sm }}>
          <Txt variant="bold">最近遥测</Txt>
          <Txt variant="caption" style={{ color: palette.muted }}>{data.telemetry.length} 条</Txt>
        </Row>
        {data.telemetry.length === 0 ? (
          <Txt variant="caption" style={{ color: palette.muted }}>暂无上报数据，设备接入后将实时显示。</Txt>
        ) : data.telemetry.slice(0, 12).map((t) => (
          <Row key={t.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: palette.line }}>
            <Txt variant="caption" style={{ color: palette.muted }}>{fmt(t.at)}</Txt>
            <Txt variant="caption" style={{ color: palette.text }}>
              {t.hr != null ? '心率 ' + t.hr + ' bpm' : ''}{t.spo2 != null ? ' · 血氧 ' + t.spo2 + '%' : ''}{t.battery != null ? ' · 电量 ' + t.battery + '%' : ''}
            </Txt>
          </Row>
        ))}
      </Card>

      <Card>
        <Row style={{ marginBottom: spacing.sm }}>
          <Txt variant="bold">告警与事件</Txt>
          <Txt variant="caption" style={{ color: palette.muted }}>{data.events.length} 条</Txt>
        </Row>
        {data.events.length === 0 ? (
          <Txt variant="caption" style={{ color: palette.muted }}>暂无告警，设备运行正常。</Txt>
        ) : data.events.slice(0, 15).map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: palette.line }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: LEVEL_COLOR[e.level] || palette.muted, marginTop: 6, marginRight: 9 }} />
            <View style={{ flex: 1 }}>
              <Txt style={{ fontSize: 13, lineHeight: 19 }}>{e.message}</Txt>
              <Txt style={{ fontSize: 10, color: palette.muted, marginTop: 2 }}>{fmt(e.createdAt)} · {e.type}</Txt>
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
