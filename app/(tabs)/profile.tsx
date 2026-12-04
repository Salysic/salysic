import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { BrandMark } from '../../components/BrandLogo';
import { AppText, Btn, Card, Confirm, Divider, Row, Screen, Section } from '../../components/ui';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { colors, radius, shadow } from '../../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type VolunteerMe = {
  pending?: boolean;
  level?: string;
  duty?: boolean;
  hours?: number | null;
};

type QuizAttempt = { score?: number; total?: number };

function Stat({ value, label, suffix }: { value: number | string; label: string; suffix?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <AppText style={s.statNum}>
        {value}
        <AppText style={{ fontSize: 10, fontWeight: '600' }}>{suffix || ''}</AppText>
      </AppText>
      <AppText style={s.statLabel}>{label}</AppText>
    </View>
  );
}

export default function ProfileTab() {
  const router = useRouter();
  const { user, logout, refresh } = useAuth();
  const [volunteer, setVolunteer] = useState<VolunteerMe | null>(null);
  const [trainCount, setTrainCount] = useState(0);
  const [best, setBest] = useState('—');
  const [deviceCount, setDeviceCount] = useState(0);
  const [contactCount, setContactCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const load = useCallback(async () => {
    const [v, t, q, d, c] = await Promise.all([
      api<VolunteerMe | null>('/volunteers/me').catch(() => null),
      api<{ items?: unknown[] }>('/training/my').catch(() => ({ items: [] as unknown[] })),
      api<{ items?: QuizAttempt[] }>('/quiz/attempts/mine').catch(() => ({ items: [] as QuizAttempt[] })),
      api<{ mine?: unknown[]; shared?: unknown[] }>('/devices').catch(() => ({
        mine: [] as unknown[],
        shared: [] as unknown[],
      })),
      api<{ items?: unknown[] }>('/contacts').catch(() => ({ items: [] as unknown[] })),
    ]);
    setVolunteer(v || null);
    setTrainCount(t.items?.length || 0);
    const top = (q.items || []).reduce<QuizAttempt | null>((acc, cur) => {
      if (!cur || !cur.total) return acc;
      if (!acc || !acc.total) return cur;
      return (cur.score ?? 0) / cur.total > (acc.score ?? 0) / acc.total ? cur : acc;
    }, null);
    setBest(top && top.total ? String(Math.round(((top.score ?? 0) / top.total) * 100)) : '—');
    setDeviceCount(d.mine?.length || 0);
    setContactCount(c.items?.length || 0);
    await refresh();
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const doLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setLogoutOpen(false);
    }
    router.replace('/login');
  }, [logout, router]);

  const role = user?.isAdmin
    ? '平台管理员'
    : volunteer
      ? volunteer.pending
        ? '救护员（待审核）'
        : '社区救护员'
      : '社区居民';
  const roleIcon: IconName = user?.isAdmin ? 'shield-checkmark' : volunteer ? 'medkit' : 'person';

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={colors.primary}
        />
      }
    >
      <LinearGradient colors={[colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.header}>
        <View style={s.orb} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <View style={s.avatarWrap}>
            <View style={s.avatar}>
              <Text style={s.avatarText}>{(user?.name || '·').slice(0, 1)}</Text>
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <AppText style={s.name}>{user?.name || '居民'}</AppText>
            <AppText style={s.phone}>{user?.phone || '未绑定手机号'}</AppText>
            <View style={s.roleBadge}>
              <Ionicons name={roleIcon} size={11} color="#fff" />
              <AppText style={s.roleText}>{role}</AppText>
            </View>
          </View>
          <BrandMark size={54} ring />
        </View>

        <View style={s.stats}>
          <Stat value={trainCount} label="我的培训" />
          <View style={s.statDivider} />
          <Stat value={volunteer?.hours ?? 0} label="服务时长" suffix="h" />
          <View style={s.statDivider} />
          <Stat value={best} label="考核最佳" suffix={best === '—' ? '' : '分'} />
        </View>
      </LinearGradient>

      <View style={{ marginTop: 16 }}>
        <Card style={{ paddingVertical: 4 }}>
          <Row
            icon="heart"
            title="健康档案"
            desc="血型、过敏史与用药信息，救援时可授权查看"
            onPress={() => router.push('/health')}
          />
          <Divider style={s.divider} />
          <Row
            icon="call"
            title="紧急联系人"
            desc={contactCount ? `已添加 ${contactCount} 位联系人` : '呼救时同步通知家人'}
            onPress={() => router.push('/contacts')}
          />
          <Divider style={s.divider} />
          <Row
            icon="watch"
            title="智能设备"
            desc={deviceCount ? `已绑定 ${deviceCount} 台设备` : '绑定手环、AED 物联网设备'}
            onPress={() => router.push('/devices')}
          />
        </Card>

        <Card style={{ paddingVertical: 4, marginTop: 12 }}>
          <Row icon="notifications" title="消息通知" desc="呼救、调度与系统消息" onPress={() => router.push('/notifications')} />
          <Divider style={s.divider} />
          <Row icon="school" title="我的培训" desc="报名记录与学习进度" onPress={() => router.push('/training')} />
          <Divider style={s.divider} />
          <Row icon="clipboard" title="考核记录" desc="急救知识考核与成绩" onPress={() => router.push('/quiz')} />
        </Card>

        <Section title="守护者服务">
          <Card style={{ paddingVertical: 4 }}>
            <Row
              icon="shield"
              title={volunteer ? '救护员工作台' : '申请成为救护员'}
              desc={
                volunteer
                  ? `${volunteer.level || '救护员'} · ${volunteer.duty ? '值守中' : '未值守'}`
                  : '持证救护员可接受附近呼救任务'
              }
              onPress={() => router.push('/volunteer')}
            />
            <Divider style={s.divider} />
            <Row icon="ribbon" title="救护员资质认证" desc="提交证书，审核通过后参与救援" onPress={() => router.push('/rescuer')} />
          </Card>
        </Section>

        <Section title="更多">
          <Card style={{ paddingVertical: 4 }}>
            <Row icon="document-text" title="用户协议与隐私政策" onPress={() => router.push('/legal')} />
            <Divider style={s.divider} />
            <Row
              icon="information-circle"
              title="关于智护方舟"
              desc="青心守护 · SMART RESCUE"
              onPress={() =>
                Alert.alert(
                  '智护方舟',
                  '社区急救互助平台\n青心守护 · SMART RESCUE\n\n平台提供呼救调度与急救信息辅助，紧急情况请第一时间拨打 120。'
                )
              }
            />
          </Card>
        </Section>

        <Btn label="退出登录" variant="ghost" onPress={() => setLogoutOpen(true)} style={{ marginTop: 18 }} />

        <View style={{ alignItems: 'center', marginTop: 18 }}>
          <AppText style={{ fontSize: 9.5, color: colors.faint, letterSpacing: 1 }}>智护方舟 v1.0.0 · 青心守护</AppText>
        </View>
      </View>

      <Confirm
        visible={logoutOpen}
        title="退出登录"
        message="确定要退出当前账号吗？"
        confirmLabel="退出"
        cancelLabel="取消"
        danger
        loading={loggingOut}
        onConfirm={doLogout}
        onCancel={() => setLogoutOpen(false)}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  header: {
    borderRadius: radius.xxl,
    padding: 20,
    marginTop: 8,
    overflow: 'hidden',
    ...shadow.float,
  },
  orb: {
    position: 'absolute',
    right: -40,
    top: -50,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  avatarWrap: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.primary, fontSize: 24, fontWeight: '800' },
  name: { color: '#fff', fontSize: 22, fontWeight: '800' },
  phone: { color: 'rgba(255,255,255,0.76)', fontSize: 11.5, marginTop: 5 },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginTop: 8,
  },
  roleText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 15,
    paddingVertical: 11,
  },
  statDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.18)' },
  statNum: { color: '#fff', fontSize: 21, fontWeight: '800' },
  statLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 9.5, marginTop: 3 },
  divider: { marginLeft: 62 },
});
