import React, { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { Screen, AppText, Badge, Btn, Card, Row } from '@/components/ui';
import { BrandMark } from '@/components/BrandLogo';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { colors, shadow } from '@/theme';

export default function Profile() {
  const router = useRouter();
  const { user, logout, refresh } = useAuth();
  const [volunteer, setVolunteer] = useState<any>(null);
  const [training, setTraining] = useState(0);
  const [best, setBest] = useState<string>('—');
  const [devices, setDevices] = useState(0);
  const [contacts, setContacts] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [vol, tr, quiz, dev, con] = await Promise.all([
      api<any>('/volunteers/me').catch(() => null),
      api<{ items: any[] }>('/training/my').catch(() => ({ items: [] })),
      api<{ items: any[] }>('/quiz/attempts/mine').catch(() => ({ items: [] })),
      api<{ mine: any[]; shared: any[] }>('/devices').catch(() => ({ mine: [], shared: [] })),
      api<{ items: any[] }>('/contacts').catch(() => ({ items: [] }))
    ]);
    setVolunteer(vol);
    setTraining(tr.items?.length || 0);
    const attempts = quiz.items || [];
    const top = attempts.reduce((m: any, a: any) => (!m || a.score / a.total > m.score / m.total ? a : m), null);
    setBest(top ? `${Math.round((top.score / top.total) * 100)}` : '—');
    setDevices(dev.mine?.length || 0);
    setContacts(con.items?.length || 0);
    refresh();
  }, [refresh]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const out = () => {
    Alert.alert('退出登录', '确定要退出当前账号吗？', [
      { text: '取消', style: 'cancel' },
      { text: '退出', style: 'destructive', onPress: async () => { await logout(); router.replace('/login'); } }
    ]);
  };

  const roleLabel = user?.isAdmin ? '平台管理员' : volunteer ? (volunteer.pending ? '救护员（待审核）' : '社区救护员') : '社区居民';

  return (
    <Screen edges={['top']} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor="#fff" />}>
      <LinearGradient colors={['#C8102E', '#960A22']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
        <View style={styles.orb} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <View style={styles.avatarWrap}><View style={styles.avatar}><Text style={{ color: colors.primary, fontSize: 24, fontWeight: '900' }}>{(user?.name || '·').slice(0, 1)}</Text></View></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '900' }}>{user?.name || '居民'}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.76)', fontSize: 11.5, marginTop: 5 }}>{user?.phone || ''}</Text>
            <View style={styles.roleBadge}>
              <Ionicons name={user?.isAdmin ? 'shield-checkmark' : volunteer ? 'medkit' : 'person'} size={11} color="#fff" />
              <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{roleLabel}</Text>
            </View>
          </View>
          <BrandMark size={54} ring />
        </View>

        <View style={styles.stats}>
          <PStat value={training} label="我的培训" />
          <View style={styles.statDivider} />
          <PStat value={volunteer?.hours ?? 0} label="服务时长" suffix="h" />
          <View style={styles.statDivider} />
          <PStat value={best} label="考核最佳" suffix={best === '—' ? '' : '分'} />
        </View>
      </LinearGradient>

      <View style={{ marginTop: 16 }}>
        <Card style={{ paddingVertical: 4 }}>
          <Row icon="heart" title="健康档案" desc="血型、过敏史与用药信息，救援时可授权查看" onPress={() => router.push('/health')} />
          <View style={styles.divider} />
          <Row icon="call" title="紧急联系人" desc={contacts ? `已添加 ${contacts} 位联系人` : '呼救时同步通知家人'} onPress={() => router.push('/contacts')} />
          <View style={styles.divider} />
          <Row icon="watch" title="智能设备" desc={devices ? `已绑定 ${devices} 台设备` : '绑定手环、AED 物联网设备'} onPress={() => router.push('/devices')} />
        </Card>

        <Card style={{ paddingVertical: 4, marginTop: 12 }}>
          <Row icon="notifications" title="消息通知" desc="呼救、调度与系统消息" onPress={() => router.push('/notifications')} />
          <View style={styles.divider} />
          <Row icon="school" title="我的培训" desc="报名记录与学习进度" onPress={() => router.push('/training')} />
          <View style={styles.divider} />
          <Row icon="clipboard" title="考核记录" desc="急救知识考核与成绩" onPress={() => router.push('/quiz')} />
        </Card>

        <Text style={styles.section}>守护者服务</Text>
        <Card style={{ paddingVertical: 4 }}>
          <Row icon="shield" title={volunteer ? '救护员工作台' : '申请成为救护员'} desc={volunteer ? `${volunteer.level || '救护员'} · ${volunteer.duty ? '值守中' : '未值守'}` : '持证救护员可接收附近呼救任务'}
            onPress={() => router.push('/volunteer')} />
          <View style={styles.divider} />
          <Row icon="ribbon" title="救护员资质认证" desc="提交证书，审核通过后参与救援" onPress={() => router.push('/rescuer')} />
        </Card>

        <Text style={styles.section}>更多</Text>
        <Card style={{ paddingVertical: 4 }}>
          <Row icon="document-text" title="用户协议与隐私政策" onPress={() => router.push('/legal')} />
          <View style={styles.divider} />
          <Row icon="information-circle" title="关于智护方舟" desc="青心守护 · SMART RESCUE" onPress={() => Alert.alert('智护方舟', '社区急救互助平台\n青心守护 · SMART RESCUE\n\n平台提供呼救调度与急救信息辅助，紧急情况请第一时间拨打 120。')} />
        </Card>

        <Btn label="退出登录" variant="ghost" onPress={out} style={{ marginTop: 18 }} />
        <View style={{ alignItems: 'center', marginTop: 18 }}>
          <Text style={{ fontSize: 9.5, color: colors.faint, letterSpacing: 1 }}>智护方舟 v1.0.0 · 青心守护</Text>
        </View>
      </View>
    </Screen>
  );
}

function PStat({ value, label, suffix }: any) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={{ color: '#fff', fontSize: 21, fontWeight: '900' }}>{value}<Text style={{ fontSize: 10, fontWeight: '600' }}>{suffix || ''}</Text></Text>
      <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 9.5, marginTop: 3 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { borderRadius: 24, padding: 20, marginTop: 8, overflow: 'hidden', ...shadow.float },
  orb: { position: 'absolute', right: -40, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.07)' },
  avatarWrap: { width: 70, height: 70, borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  roleBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.18)', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginTop: 8 },
  stats: { flexDirection: 'row', alignItems: 'center', marginTop: 18, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 15, paddingVertical: 11 },
  statDivider: { width: 1, height: 24, backgroundColor: 'rgba(255,255,255,0.18)' },
  divider: { height: 1, backgroundColor: colors.line, marginLeft: 62 },
  section: { fontSize: 12.5, fontWeight: '800', color: colors.faint, marginTop: 20, marginBottom: 8, marginLeft: 4, letterSpacing: 0.5 }
});
