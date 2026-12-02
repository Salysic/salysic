import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';

import { api, errorMessage, isNetworkError, type VolunteerMe, type VolunteerTask } from '../api/client';
import { enqueue } from '../api/queue';
import {
  Button,
  Card,
  Empty,
  Loading,
  Note,
  Pill,
  Row,
  Screen,
  SectionTitle,
  StatTile,
} from '../components/UI';
import { formatDateTime } from '../format';
import {
  colors,
  fontSize,
  spacing,
  statusText,
  statusTone,
} from '../theme';

type TaskAction = 'accept' | 'checkin' | 'complete';

const actionLabels: Record<TaskAction, string> = {
  accept: '接单',
  checkin: '到场签到',
  complete: '完成任务',
};

export default function VolunteerScreen() {
  const [me, setMe] = useState<VolunteerMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dutyBusy, setDutyBusy] = useState(false);
  const [busyTask, setBusyTask] = useState<string | null>(null);
  const [queuedTasks, setQueuedTasks] = useState<Set<string>>(new Set());

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const data = await api.volunteerMe();
      setMe(data);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleDuty = async (value: boolean) => {
    if (!me) return;
    const previous = me.duty;
    setMe({ ...me, duty: value });
    setDutyBusy(true);
    try {
      await api.setDuty(value);
    } catch (err) {
      setMe((current) => (current ? { ...current, duty: previous } : current));
      Alert.alert('值守状态更新失败', errorMessage(err));
    } finally {
      setDutyBusy(false);
    }
  };

  const runTaskAction = async (task: VolunteerTask, action: TaskAction) => {
    setBusyTask(task.id);
    try {
      if (action === 'accept') await api.acceptTask(task.id);
      else if (action === 'checkin') await api.checkinTask(task.id);
      else await api.completeTask(task.id, task.hours);
      await load();
    } catch (err) {
      if (action !== 'checkin' && isNetworkError(err)) {
        await enqueue(
          action === 'accept' ? 'volunteer.task.accepted' : 'volunteer.task.completed',
          action === 'accept'
            ? { taskId: task.id }
            : { taskId: task.id, hours: task.hours },
        );
        setQueuedTasks((prev) => new Set(prev).add(task.id));
        Alert.alert(
          '已离线保存',
          '操作已加入同步队列，联网后可前往“离线同步”立即同步。',
        );
      } else if (action === 'checkin' && isNetworkError(err)) {
        Alert.alert('签到需要联网', '请确认网络后重试签到。');
      } else {
        Alert.alert('操作失败', errorMessage(err));
      }
    } finally {
      setBusyTask(null);
    }
  };

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在加载志愿者信息" />
      </Screen>
    );
  }

  if (!me) {
    return (
      <Screen>
        <Empty
          title="当前账号不是志愿者"
          hint={error ?? '志愿者信息暂不可用，请稍后重试。'}
        />
        <Button title="重新加载" variant="secondary" onPress={() => void load()} />
      </Screen>
    );
  }

  const openTasks = me.tasks.filter((task) => task.status === 'open').length;

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(true)}>
      {me.pending ? (
        <Note tone="amber">志愿者资质正在审核中，审核通过前不能开启值守或接单。</Note>
      ) : null}

      <Row gap={spacing.sm}>
        <StatTile label="累计工时" value={`${me.hours}`} />
        <StatTile label="服务等级" value={me.level} />
        <StatTile label="可接任务" value={`${openTasks}`} />
      </Row>

      <Card style={styles.dutyCard}>
        <Row style={styles.between}>
          <View style={styles.dutyText}>
            <Text style={styles.dutyTitle}>值守状态</Text>
            <Text style={styles.dutyHint}>
              {me.duty ? '已开启，可接收属地任务' : '已关闭，暂不接收任务'}
            </Text>
          </View>
          <Switch
            value={me.duty}
            onValueChange={(value) => void toggleDuty(value)}
            disabled={me.pending || dutyBusy}
            trackColor={{ false: colors.border, true: colors.red }}
            thumbColor={colors.white}
            accessibilityLabel="切换志愿者值守状态"
          />
        </Row>
        {me.pending ? <Pill label="资质待审核" tone="amber" /> : null}
        <Text style={styles.certs}>资质：{me.certs.join('、') || '暂无'}</Text>
      </Card>

      <SectionTitle title="任务列表" right={<Text style={styles.count}>{me.tasks.length} 项</Text>} />
      {me.tasks.length === 0 ? (
        <Empty title="暂无任务" hint="开启值守后，属地任务会出现在这里。" />
      ) : (
        me.tasks.map((task) => {
          const queued = queuedTasks.has(task.id);
          const action: TaskAction | null =
            task.status === 'open'
              ? 'accept'
              : task.status === 'accepted'
                ? 'checkin'
                : task.status === 'checked_in'
                  ? 'complete'
                  : null;
          return (
            <Card key={task.id} style={styles.taskCard}>
              <Row style={styles.between}>
                <Text style={styles.taskTitle}>{task.title}</Text>
                <Pill
                  label={queued ? '待同步' : statusText[task.status] ?? task.status}
                  tone={queued ? 'amber' : statusTone[task.status] ?? 'muted'}
                />
              </Row>
              <Text style={styles.taskDesc}>{task.description}</Text>
              <Text style={styles.taskMeta}>
                {task.place} · {formatDateTime(task.start)} 至 {formatDateTime(task.end)}
              </Text>
              <Row style={styles.between}>
                <Text style={styles.taskMeta}>预计工时 {task.hours} 小时</Text>
                {action ? (
                  <Button
                    title={queued ? '等待同步' : actionLabels[action]}
                    size="sm"
                    variant={action === 'accept' ? 'primary' : 'secondary'}
                    disabled={queued || busyTask === task.id}
                    loading={busyTask === task.id}
                    onPress={() => void runTaskAction(task, action)}
                  />
                ) : null}
              </Row>
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dutyCard: { gap: spacing.md },
  between: { justifyContent: 'space-between', gap: spacing.md },
  dutyText: { flex: 1, gap: 2 },
  dutyTitle: { color: colors.text, fontSize: fontSize.h3, fontWeight: '700' },
  dutyHint: { color: colors.muted, fontSize: fontSize.small },
  certs: { color: colors.faint, fontSize: fontSize.tiny },
  count: { color: colors.muted, fontSize: fontSize.small },
  taskCard: { gap: spacing.sm },
  taskTitle: { color: colors.text, fontSize: fontSize.body, fontWeight: '700', flex: 1 },
  taskDesc: { color: colors.muted, fontSize: fontSize.small, lineHeight: 20 },
  taskMeta: { color: colors.faint, fontSize: fontSize.tiny },
});
