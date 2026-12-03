import React, { useCallback, useEffect, useState } from 'react';
import { View, Switch, Alert, Linking } from 'react-native';
import * as Location from 'expo-location';
import { useAuth } from '../auth/AuthContext';
import { api, showApiError, ApiError, VolunteerMe, VolunteerTask, NearbyIncident } from '../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner, EmptyState, Chip } from '../components/UI';
import { palette, spacing } from '../theme';
import { statusLabel, formatDateTime } from '../format';

const APPLY_PLACES = [
  { id: 'p-ty', name: '塔元庄村' },
  { id: 'p-yg', name: '阳光社区' },
  { id: 'p-jm', name: '河北经贸大学' }
];

function errHint(e: unknown): string {
  if (e instanceof ApiError) {
    switch (e.code) {
      case 'NOT_ON_DUTY':
        return '请先开启值守再接单';
      case 'PENDING_VERIFY':
        return '志愿者资质待审核，暂不能操作';
      case 'CONFLICT_TASK_STATE':
        return '任务状态已变化，请刷新';
      case 'NOT_VOLUNTEER':
        return '请先申请成为志愿者';
      default:
        return e.message;
    }
  }
  return (e as Error)?.message || '操作失败';
}

export default function VolunteerCenter() {
  const { user, care } = useAuth();
  const [me, setMe] = useState<VolunteerMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [isVol, setIsVol] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [applyPlace, setApplyPlace] = useState(APPLY_PLACES[0].id);
  const [nearby, setNearby] = useState<NearbyIncident[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.volunteerMe();
      setMe(d);
      setIsVol(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setIsVol(false);
      } else {
        showApiError(e);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (isVol !== true || !me || me.pending) return;
    let alive = true;
    const fetchNearby = async () => {
      try {
        const d = await api.incidentsNearby();
        if (alive) setNearby(d.items);
      } catch { /* 忽略轮询错误 */ }
    };
    fetchNearby();
    const t = setInterval(fetchNearby, 5000);
    return () => { alive = false; clearInterval(t); };
  }, [isVol, me?.id, me?.pending]);

  const refreshNearby = async () => {
    try { const d = await api.incidentsNearby(); setNearby(d.items); } catch { /* ignore */ }
  };
  const respondIncident = async (id: string) => {
    setBusy(true);
    try {
      await api.incidentRespond(id);
      Alert.alert('已响应', '已通知求救者，请尽快前往现场。');
      await refreshNearby();
      await load();
    } catch (e) {
      Alert.alert('提示', errHint(e));
    } finally {
      setBusy(false);
    }
  };
  const declineIncident = async (id: string) => {
    setBusy(true);
    try {
      await api.incidentDecline(id, '当前无法前往');
      await refreshNearby();
    } catch (e) {
      Alert.alert('提示', errHint(e));
    } finally {
      setBusy(false);
    }
  };
  const callReporter = async (id: string) => {
    try {
      const c = await api.incidentCall(id);
      if (c.mode === 'privacy') {
        Alert.alert(
          '隐私号呼叫',
          `已分配隐私号 ${c.virtualNumber}，拨打后接通求救者，双方真实号码不显示。${c.recording ? '本次通话将录音。' : ''}`,
          [{ text: '取消', style: 'cancel' }, { text: '立即拨打', onPress: () => Linking.openURL(c.telUrl) }]
        );
      } else {
        if (c.warning) Alert.alert('已回退直接拨号', c.warning);
        await Linking.openURL(c.telUrl);
      }
    } catch (e) {
      Alert.alert('提示', errHint(e));
    }
  };

  const toggleDuty = async (on: boolean) => {
    setBusy(true);
    try {
      let lat: number | undefined;
      let lng: number | undefined;
      if (on) {
        try {
          const perm = await Location.requestForegroundPermissionsAsync();
          if (perm.status === 'granted') {
            const loc = await Location.getCurrentPositionAsync({});
            lat = loc.coords.latitude;
            lng = loc.coords.longitude;
          }
        } catch {
          /* 定位失败仍允许开启值守，由辖区兜底通知 */
        }
      }
      await api.volunteerDuty(on, lat, lng);
      await load();
    } catch (e) {
      Alert.alert('提示', errHint(e));
      await load();
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    setBusy(true);
    try {
      await api.volunteerApply(applyPlace);
      Alert.alert('已提交申请', '志愿者资质正在审核，通过后即可值守接单。');
      await load();
    } catch (e) {
      Alert.alert('提示', errHint(e));
    } finally {
      setBusy(false);
    }
  };

  const taskAction = async (t: VolunteerTask, kind: 'accept' | 'checkin' | 'complete') => {
    setBusy(true);
    try {
      if (kind === 'accept') {
        await api.taskAccept(t.id);
      } else if (kind === 'checkin') {
        await api.taskCheckin(t.id);
      } else {
        const r = await api.taskComplete(t.id, t.hours);
        Alert.alert('任务完成', `本次服务 ${r.hours} 小时，累计 ${r.totalHours} 小时。`);
      }
      await load();
    } catch (e) {
      Alert.alert('提示', errHint(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading && isVol === null) {
    return (
      <Screen care={care}>
        <Spinner label="加载中…" />
      </Screen>
    );
  }

  if (isVol === false) {
    return (
      <Screen care={care}>
        <Card>
          <Txt variant="h2">成为志愿者</Txt>
          <Txt variant="muted" style={{ marginTop: spacing.sm }}>
            加入急救志愿者队伍，值守待命、参与任务，关键时刻挽救生命。
          </Txt>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.lg, marginBottom: spacing.xs }}>
            选择服务辖区
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {APPLY_PLACES.map((p) => (
              <Chip key={p.id} label={p.name} active={applyPlace === p.id} onPress={() => setApplyPlace(p.id)} />
            ))}
          </View>
          <Button title={busy ? '提交中…' : '提交申请'} onPress={apply} loading={busy} style={{ marginTop: spacing.lg }} />
        </Card>
      </Screen>
    );
  }

  if (!me) {
    return (
      <Screen care={care}>
        <EmptyState title="加载失败" hint="请下拉或稍后重试" />
      </Screen>
    );
  }

  return (
    <Screen care={care}>
      <Card>
        <Row>
          <Txt variant="h2">{me.level}</Txt>
          <Badge
            label={me.pending ? '待审核' : me.status === 'rejected' ? '未通过' : me.duty ? '值守中' : '已认证'}
            tone={me.pending ? 'warning' : me.status === 'rejected' ? 'danger' : me.duty ? 'success' : 'muted'}
          />
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          {me.place} · 累计服务 {me.hours} 小时
        </Txt>
        {me.certs.length > 0 && (
          <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.xs }}>
            资质：{me.certs.join('、')}
          </Txt>
        )}
      </Card>

      <Card>
        <Row>
          <View style={{ flex: 1 }}>
            <Txt variant="bold">值守状态</Txt>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
              {me.pending ? '资质审核中，暂不能值守' : me.duty ? '正在值守，可接派单与任务' : '未值守，开启后可接单'}
            </Txt>
          </View>
          <Switch
            value={me.duty}
            onValueChange={toggleDuty}
            disabled={me.pending || busy}
            trackColor={{ false: '#E5E7EB', true: palette.success }}
          />
        </Row>
      </Card>

      <Card>
        <Row>
          <Txt variant="bold">附近求助（{nearby.length}）</Txt>
          <Txt variant="caption" style={{ color: palette.primary }} onPress={refreshNearby}>
            刷新
          </Txt>
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          {me.pending ? '资质审核中，暂不能响应' : me.duty ? '值守中，每 5 秒自动刷新附近求救' : '开启值守后可实时接收附近求救'}
        </Txt>
        <View style={{ height: spacing.sm }} />
        {nearby.length === 0 ? (
          <EmptyState title="暂无进行中的求助" hint="有人呼救时会自动出现在这里" />
        ) : (
          nearby.map((n) => (
            <Card key={n.id} style={{ backgroundColor: n.respondedByMe ? '#EDF8F2' : '#FFF7F5', marginBottom: spacing.sm }}>
              <Row>
                <Txt variant="bold" style={{ flex: 1 }} numberOfLines={1}>{n.publicNo}</Txt>
                <Badge
                  label={n.respondedByMe ? '已响应' : n.declinedByMe ? '已反馈无法前往' : '待响应'}
                  tone={n.respondedByMe ? 'success' : n.declinedByMe ? 'muted' : 'danger'}
                />
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                {n.place}
                {n.distanceMeters != null ? ` · 约 ${n.distanceMeters} 米` : ''}
                {` · ${formatDateTime(n.createdAt)}`}
              </Txt>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }} numberOfLines={2}>
                症状：{n.symptoms.join('、') || '紧急求助'}
                {n.primaryResponder ? ` · ${n.primaryResponder} 已响应` : ''}
              </Txt>
              <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
                {!n.respondedByMe && !n.declinedByMe && (
                  <>
                    <Button title="立即响应" style={{ flex: 1 }} loading={busy} onPress={() => respondIncident(n.id)} />
                    <View style={{ width: spacing.sm }} />
                    <Button title="无法前往" variant="outline" style={{ flex: 1 }} loading={busy} onPress={() => declineIncident(n.id)} />
                  </>
                )}
                {n.respondedByMe && (
                  <Button title="呼叫求救者" variant="primary" style={{ flex: 1 }} onPress={() => callReporter(n.id)} />
                )}
                {!n.respondedByMe && n.declinedByMe && (
                  <Button title="呼叫求救者" variant="outline" style={{ flex: 1 }} onPress={() => callReporter(n.id)} />
                )}
              </View>
            </Card>
          ))
        )}
      </Card>

      <Card>
        <Row>
          <Txt variant="bold">我的任务（{me.tasks.length}）</Txt>
          <Txt variant="caption" style={{ color: palette.primary }} onPress={load}>
            刷新
          </Txt>
        </Row>
        <View style={{ height: spacing.sm }} />
        {me.tasks.length === 0 ? (
          <EmptyState title="暂无任务" hint="开启值守后，新任务会出现在这里" />
        ) : (
          me.tasks.map((t) => (
            <Card key={t.id} style={{ backgroundColor: '#FAFBFD', marginBottom: spacing.sm }}>
              <Row>
                <Txt variant="bold" style={{ flex: 1 }} numberOfLines={1}>
                  {t.title}
                </Txt>
                <Badge
                  label={statusLabel(t.status)}
                  tone={t.status === 'completed' ? 'success' : t.status === 'checked_in' ? 'primary' : t.status === 'accepted' ? 'warning' : 'muted'}
                />
              </Row>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }} numberOfLines={2}>
                {t.description}
              </Txt>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                {t.place} · {t.hours} 小时 · {formatDateTime(t.start)}
              </Txt>
              <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
                {t.status === 'open' && (
                  <Button title="接单" variant="primary" style={{ flex: 1 }} loading={busy} onPress={() => taskAction(t, 'accept')} />
                )}
                {t.status === 'accepted' && (
                  <Button title="到场签到" variant="primary" style={{ flex: 1 }} loading={busy} onPress={() => taskAction(t, 'checkin')} />
                )}
                {t.status === 'checked_in' && (
                  <Button title="完成任务" variant="primary" style={{ flex: 1 }} loading={busy} onPress={() => taskAction(t, 'complete')} />
                )}
                {t.status === 'completed' && (
                  <Txt variant="caption" style={{ color: palette.success, marginTop: spacing.xs }}>
                    ✓ 已完成，{t.hours} 小时已计入
                  </Txt>
                )}
              </View>
            </Card>
          ))
        )}
      </Card>
    </Screen>
  );
}
