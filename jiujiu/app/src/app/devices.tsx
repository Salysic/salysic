import React, { useCallback, useState } from 'react';
import { View, Pressable, TextInput, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useAuth } from '../auth/AuthContext';
import { api, showApiError, DeviceItem } from '../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner, EmptyState } from '../components/UI';
import { Icon, IconName } from '../components/Icons';
import { palette, spacing, tints } from '../theme';

const TYPE_ICON: Record<string, IconName> = { wearable: 'heart', aed: 'health', vehicle: 'van', gateway: 'pulse' };
const TYPE_TINT: Record<string, keyof typeof tints> = { wearable: 'red', aed: 'green', vehicle: 'blue', gateway: 'violet' };
const STATUS_TONE: Record<string, 'success' | 'warning' | 'danger' | 'muted'> = {
  online: 'success', alarm: 'danger', maintenance: 'warning', offline: 'muted'
};

function deviceTone(status: string) {
  return STATUS_TONE[status] || 'muted';
}

export default function Devices() {
  const { care } = useAuth();
  const [mine, setMine] = useState<DeviceItem[] | null>(null);
  const [shared, setShared] = useState<DeviceItem[]>([]);
  const [code, setCode] = useState('');
  const [binding, setBinding] = useState(false);

  const load = async () => {
    try {
      const d = await api.devices();
      setMine(d.mine);
      setShared(d.shared);
    } catch {
      setMine([]);
    }
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const bind = async () => {
    const c = code.trim();
    if (!c || binding) return;
    setBinding(true);
    try {
      await api.deviceBind(c);
      setCode('');
      await load();
    } catch (e) {
      showApiError(e, '绑定失败');
    } finally {
      setBinding(false);
    }
  };

  const renderDevice = (d: DeviceItem) => {
    const tint = tints[TYPE_TINT[d.type] || 'red'];
    return (
      <Pressable key={d.id} onPress={() => router.push('/devices/' + d.id)} style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}>
        <Card>
          <Row>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <View style={[styles.icon, { backgroundColor: tint.bg }]}>
                <Icon name={TYPE_ICON[d.type] || 'pulse'} size={20} color={tint.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="bold" style={{ fontSize: 15 }} numberOfLines={1}>{d.name}</Txt>
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 3 }}>
                  {d.typeLabel}{d.place ? ' · ' + d.place : ''}
                </Txt>
              </View>
            </View>
            <Badge label={d.statusLabel} tone={deviceTone(d.status)} />
          </Row>
          <Row style={{ marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: palette.line }}>
            <Txt variant="caption" style={{ color: palette.muted }}>
              电量 {d.battery == null ? '—' : d.battery + '%'}
              {d.lastSeenAt ? ' · ' + d.lastSeenAt.slice(5, 16).replace('T', ' ') : ''}
            </Txt>
            <Txt variant="caption" style={{ color: palette.primary, fontWeight: '700' }}>查看详情 ›</Txt>
          </Row>
        </Card>
      </Pressable>
    );
  };

  return (
    <Screen care={care} style={{ paddingBottom: 40 }}>
      <View style={{ marginBottom: spacing.md }}>
        <Txt variant="label" style={{ color: palette.primary }}>CONNECTED CARE</Txt>
        <Txt variant="display" style={{ marginTop: 2 }}>智能设备</Txt>
        <Txt variant="caption" style={{ marginTop: 4 }}>可穿戴设备、AED 物联网与车载终端统一接入</Txt>
      </View>

      <Card>
        <Txt variant="bold">绑定新设备</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 3, marginBottom: spacing.sm }}>
          输入设备背面的绑定码，例如演示设备 JJ-DEMO-8888
        </Txt>
        <Row>
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder="JJ-XXXX-XXXX"
            placeholderTextColor="#A8AEBA"
            autoCapitalize="characters"
            style={styles.input}
          />
          <Button title="绑定" style={{ marginLeft: spacing.sm, paddingHorizontal: spacing.lg }} loading={binding} onPress={bind} />
        </Row>
      </Card>

      <Row style={{ marginTop: spacing.sm, marginBottom: spacing.sm }}>
        <Txt variant="bold" style={{ fontSize: 16 }}>我的设备</Txt>
        <Txt variant="caption" style={{ color: palette.muted }}>{mine ? mine.length + ' 台' : ''}</Txt>
      </Row>
      {mine === null ? (
        <Spinner label="加载设备…" />
      ) : mine.length === 0 ? (
        <EmptyState title="还没有绑定设备" hint="使用上面的绑定码接入智能手表、健康手环等设备" />
      ) : mine.map(renderDevice)}

      <Row style={{ marginTop: spacing.sm, marginBottom: spacing.sm }}>
        <Txt variant="bold" style={{ fontSize: 16 }}>辖区公共设备</Txt>
        <Txt variant="caption" style={{ color: palette.muted }}>AED 网关 · 车载终端</Txt>
      </Row>
      {shared.length === 0 ? (
        <Card><Txt variant="caption" style={{ color: palette.muted }}>本辖区暂无公共设备</Txt></Card>
      ) : shared.map(renderDevice)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  input: {
    flex: 1, height: 44, borderWidth: 1, borderColor: palette.border, borderRadius: 12,
    paddingHorizontal: spacing.md, backgroundColor: '#fff', fontSize: 15, color: palette.ink, letterSpacing: 1
  }
});
