import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Alert, Linking } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAuth, useIsAdmin } from '../../auth/AuthContext';
import { api, showApiError, Incident, CallTarget } from '../../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner, Divider } from '../../components/UI';
import { palette, spacing } from '../../theme';
import { statusLabel, formatDateTime, durationMinutes, relativeTime } from '../../format';

const TIMELINE_LABEL: Record<string, string> = {
  created: '呼救创建',
  dispatched: '已派车',
  enroute: '车辆前往中',
  arrived: '已到达现场',
  closed: '事件关闭',
  cancelled: '事件取消',
  alerted: '已通知 500 米救护员',
  alert_escalated: '无人响应，已扩大至 2 公里',
  responded: '救护员响应',
  declined: '救护员无法前往',
  call: '发起通话'
};
const TIMELINE_ICON: Record<string, string> = {
  created: '🆘',
  dispatched: '🚑',
  enroute: '🛣️',
  arrived: '📍',
  closed: '✅',
  cancelled: '🚫',
  alerted: '📣',
  alert_escalated: '📢',
  responded: '🙋',
  declined: '🙅',
  call: '📞'
};

export default function IncidentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, care } = useAuth();
  const isAdmin = useIsAdmin();
  const [data, setData] = useState<Incident | null>(null);
  const [targets, setTargets] = useState<CallTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const d = await api.incident(id);
      setData(d);
    } catch (e) {
      // 静默：轮询期间不打扰
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    timer.current = setInterval(load, 3000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [load]);

  useEffect(() => {
    if (!data) return;
    let alive = true;
    api.callTargets(data.id)
      .then((d) => { if (alive) setTargets(d.items); })
      .catch(() => { if (alive) setTargets([]); });
    return () => { alive = false; };
  }, [data?.id]);

  const act = async (fn: () => Promise<any>, okMsg: string) => {
    setBusy(true);
    try {
      await fn();
      await load();
      Alert.alert('提示', okMsg);
    } catch (e) {
      showApiError(e);
    } finally {
      setBusy(false);
    }
  };

  const callTarget = async (t: CallTarget) => {
    if (!data) return;
    setBusy(true);
    try {
      const c = await api.incidentCall(data.id, t.userId || undefined);
      await load();
      if (c.mode === 'privacy') {
        Alert.alert(
          '隐私号呼叫',
          `已分配隐私号 ${c.virtualNumber}，拨打后接通 ${t.name}，双方真实号码不显示。${c.recording ? '本次通话将录音。' : ''}`,
          [{ text: '取消', style: 'cancel' }, { text: '立即拨打', onPress: () => Linking.openURL(c.telUrl) }]
        );
      } else {
        if (c.warning) Alert.alert('已回退直接拨号', c.warning);
        await Linking.openURL(c.telUrl);
      }
    } catch (e) {
      showApiError(e);
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) {
    return (
      <Screen care={care}>
        <Spinner label="加载事件…" />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen care={care}>
        <Card>
          <Txt variant="h2">事件不存在</Txt>
        </Card>
      </Screen>
    );
  }

  const ended = data.status === 'closed' || data.status === 'cancelled';
  const isReporter = !!user && user.id === data.reporterId;
  const alreadyResponded = !!user && (data.responses || []).some((r) => r.userId === user.id);
  const canRespond = !ended && !alreadyResponded && (isAdmin || !!user?.volunteer);
  const canCancel = !ended && (isReporter || isAdmin);
  const canArrive = ['dispatched', 'enroute'].includes(data.status);
  const canClose = ['arrived', 'dispatched', 'enroute'].includes(data.status);

  return (
    <Screen care={care}>
      <Card>
        <Row>
          <Txt variant="h2">{data.publicNo}</Txt>
          <Badge
            label={statusLabel(data.status)}
            tone={ended ? 'muted' : data.status === 'arrived' ? 'success' : 'primary'}
          />
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          {data.place} · {relativeTime(data.createdAt)} 创建
        </Txt>
        <View style={{ height: spacing.sm }} />
        <Txt variant="caption" style={{ color: palette.muted }}>
          联系人：{data.contact.name} {data.contact.phone}
        </Txt>
        {data.symptoms.length > 0 && (
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
            症状：{data.symptoms.join('、')}
          </Txt>
        )}
      </Card>

      {data.dispatch && (
        <Card>
          <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
            派单信息
          </Txt>
          {data.dispatch.vehicle ? (
            <>
              <Row>
                <Txt variant="body">🚑 {data.dispatch.vehicle.name}</Txt>
                <Badge label={statusLabel(data.dispatch.status)} tone="primary" />
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                电量 {data.dispatch.vehicle.battery}%
                {data.dispatch.etaMinutes != null ? ` · 预计 ${data.dispatch.etaMinutes} 分钟到达` : ''}
              </Txt>
              {Object.keys(data.dispatch.vehicle.supplies).length > 0 && (
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                  物资：{Object.entries(data.dispatch.vehicle.supplies).map(([k, n]) => `${k}×${n}`).join('，')}
                </Txt>
              )}
            </>
          ) : (
            <Txt variant="muted">暂无可用车辆，已通知属地志愿者</Txt>
          )}
          {data.dispatch.volunteer && (
            <>
              <Divider />
              <Txt variant="body">👤 志愿者：{data.dispatch.volunteer.name}（{data.dispatch.volunteer.level}）</Txt>
            </>
          )}
        </Card>
      )}

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          处置时间线
        </Txt>
        {data.timeline.map((t) => (
          <View key={t.seq} style={{ flexDirection: 'row', marginBottom: spacing.md }}>
            <Txt style={{ fontSize: 20, width: 28 }}>{TIMELINE_ICON[t.type] || '•'}</Txt>
            <View style={{ flex: 1 }}>
              <Row>
                <Txt variant="bold">{TIMELINE_LABEL[t.type] || t.type}</Txt>
                <Txt variant="caption" style={{ color: palette.muted }}>{formatDateTime(t.at)}</Txt>
              </Row>
              {t.payload.vehicle != null && (
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                  车辆：{t.payload.vehicle}
                  {t.payload.eta != null ? ` · ETA ${t.payload.eta} 分钟` : ''}
                </Txt>
              )}
              {t.payload.reason != null && (
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                  原因：{t.payload.reason}
                </Txt>
              )}
            </View>
          </View>
        ))}
        {!ended && data.dispatchedAt && (
          <Txt variant="caption" style={{ color: palette.muted }}>
            已处置 {durationMinutes(data.createdAt, data.arrivedAt || data.closedAt) || 0} 分钟
          </Txt>
        )}
      </Card>

      {canRespond && (
        <Card>
          <Row>
            <Txt variant="bold">求助响应</Txt>
            <Badge label={`${(data.responses || []).length} 人已响应`} tone={(data.responses || []).length > 0 ? 'success' : 'warning'} />
          </Row>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 4 }}>
            呼救已通知 500 米内救护员；15 秒无人响应将自动扩大到 2 公里。
          </Txt>
          {(data.responses || []).map((r) => (
            <Txt key={r.userId} variant="caption" style={{ color: palette.muted, marginTop: 4 }}>
              🙋 {r.name} · {r.kind === 'admin' ? '辖区管理员' : '救护员'} · {relativeTime(r.at)}
            </Txt>
          ))}
          {data.responder && (
            <Txt variant="caption" style={{ color: palette.success, marginTop: 4 }}>
              首位响应：{data.responder.name}
            </Txt>
          )}
          <Button
            title="我已前往，响应求助"
            style={{ marginTop: spacing.sm }}
            loading={busy}
            onPress={() => act(() => api.incidentRespond(data!.id), '已响应，请尽快前往现场')}
          />
        </Card>
      )}

      <Card>
        <Row>
          <Txt variant="bold">一键通话</Txt>
          <Badge label="电话直呼" tone="muted" />
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          点击呼叫将拉起系统拨号，呼叫记录会写入事件时间线。
        </Txt>
        <View style={{ height: spacing.sm }} />
        {targets.length === 0 ? (
          <Txt variant="caption" style={{ color: palette.muted }}>暂无可呼叫的联系人（对方未登记电话）</Txt>
        ) : (
          targets.map((t) => (
            <Row key={t.role + t.phone} style={{ marginBottom: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Txt variant="bold">{t.name}</Txt>
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                  {t.label} · {t.phone}
                </Txt>
              </View>
              <Button title="呼叫" variant="primary" loading={busy} onPress={() => callTarget(t)} />
            </Row>
          ))
        )}
        {data.calls.length > 0 && (
          <View style={{ marginTop: spacing.xs }}>
            <Divider />
            <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.xs }}>
              最近通话
            </Txt>
            {data.calls.slice(0, 3).map((c) => (
              <Txt key={c.id} variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                {c.callerName} → {c.calleeName} · {relativeTime(c.at)}
              </Txt>
            ))}
          </View>
        )}
      </Card>

      {!ended && (canCancel || (isAdmin && (canArrive || canClose))) && (
        <Card>
          <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
            操作
          </Txt>
          {canCancel && (
            <Button
              title="取消呼救"
              variant="danger"
              style={{ marginBottom: spacing.sm }}
              loading={busy}
              onPress={() =>
                Alert.alert('取消呼救', '确认取消本次呼救？', [
                  { text: '再想想', style: 'cancel' },
                  { text: '确认取消', style: 'destructive', onPress: () => act(() => api.incidentCancel(data!.id, 'user_cancelled'), '已取消呼救') }
                ])
              }
            />
          )}
          {isAdmin && canArrive && (
            <Button title="标记到达现场" variant="primary" style={{ marginBottom: spacing.sm }} loading={busy} onPress={() => act(() => api.incidentArrive(data!.id), '已标记到达')} />
          )}
          {isAdmin && canClose && (
            <Button title="关闭事件" variant="outline" loading={busy} onPress={() => act(() => api.incidentClose(data!.id), '事件已关闭')} />
          )}
          {!isAdmin && (
            <Txt variant="caption" style={{ color: palette.muted }}>
              到达 / 关闭操作由救援人员在管理后台执行。
            </Txt>
          )}
        </Card>
      )}
    </Screen>
  );
}
