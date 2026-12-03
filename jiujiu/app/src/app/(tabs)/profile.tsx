import React, { useState } from 'react';
import { View, Switch, Linking, Alert, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useAuth, useIsAdmin } from '../../auth/AuthContext';
import { Screen, Card, Row, Txt, Badge, Spinner } from '../../components/UI';
import { Icon, IconName, BrandMark } from '../../components/Icons';
import { palette, spacing } from '../../theme';

const ADMIN_URL = 'https://37n983lc1g4c79i4awn.traesite.cn/admin/';

const ROLE_LABEL: Record<string, string> = {
  citizen: '市民',
  volunteer: '志愿者',
  platform_admin: '平台管理员',
  region_admin: '区域管理员',
  org_admin: '机构管理员',
  dispatcher: '调度员'
};

function RowLink({ label, hint, icon, onPress }: { label: string; hint?: string; icon: IconName; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 13 }}>
        <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md }}>
          <Icon name={icon} size={18} color={palette.primary} />
        </View>
        <Txt style={{ flex: 1, fontSize: 15 }}>{label}</Txt>
        {!!hint && <Txt variant="caption" style={{ color: palette.muted, marginRight: 6 }}>{hint}</Txt>}
        <Icon name="chevron" size={16} color={palette.muted} />
      </View>
    </Pressable>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card style={{ paddingVertical: spacing.sm }}>
      <Txt variant="label" style={{ color: palette.muted, marginBottom: 2, marginLeft: 2 }}>{title}</Txt>
      {children}
    </Card>
  );
}

export default function Profile() {
  const { user, care, setCare, logout } = useAuth();
  const isAdmin = useIsAdmin();
  const [busy, setBusy] = useState(false);

  const doLogout = async () => {
    setBusy(true);
    await logout();
    router.replace('/(auth)/login');
  };

  const initial = (user?.name || '救').slice(0, 1);

  return (
    <Screen care={care} style={{ paddingBottom: 110 }}>
      <View style={styles.header}>
        <Row>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View style={styles.avatar}>
              <Txt style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800' }}>{initial}</Txt>
            </View>
            <View style={{ marginLeft: spacing.md, flex: 1 }}>
              <Txt style={{ color: '#FFFFFF', fontSize: 21, fontWeight: '800', letterSpacing: -0.3 }} numberOfLines={1}>
                {user?.name || '用户'}
              </Txt>
              <Txt style={{ color: '#9AA0AC', fontSize: 12, marginTop: 3 }}>
                {user?.phone || user?.email || '未绑定联系方式'}
              </Txt>
            </View>
          </View>
          {isAdmin && <Badge label="管理员" tone="success" />}
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.lg }}>
          {user?.roles.map((r) => (
            <View key={r.role} style={styles.roleChip}>
              <Txt style={{ color: '#FFD9D5', fontSize: 11, fontWeight: '600' }}>{ROLE_LABEL[r.role] || r.role}</Txt>
            </View>
          ))}
        </View>
        <View style={styles.headerFoot}>
          <BrandMark size={22} />
          <Txt style={{ color: '#8B919D', fontSize: 11, marginLeft: 8 }}>你的急救身份与记录均在此账户下</Txt>
        </View>
      </View>

      <Card>
        <Row>
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: palette.warningSoft, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md }}>
              <Icon name="user" size={18} color={palette.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="bold">关怀模式</Txt>
              <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>放大字号与按钮，方便长辈使用</Txt>
            </View>
          </View>
          <Switch value={care} onValueChange={setCare} trackColor={{ false: '#E3E5EA', true: palette.primary }} thumbColor="#FFFFFF" />
        </Row>
      </Card>

      <Group title="救援服务">
        <RowLink label="智能设备" icon="pulse" hint="手表 · AED · 车载" onPress={() => router.push('/devices')} />
        <RowLink label="志愿者中心" icon="shield" hint={user?.volunteer ? (user.volunteer.duty ? '值守中' : '已认证') : '未加入'} onPress={() => router.push('/volunteer')} />
        <RowLink label="救护员认证" icon="heart" hint={user?.volunteer ? (user.volunteer.pending ? '审核中' : '已认证') : '待申请'} onPress={() => router.push('/rescuer-apply')} />
        <RowLink label="培训报名" icon="training" hint="查看期次" onPress={() => router.push('/training')} />
        <RowLink label="急救考核" icon="quiz" hint="在线自测" onPress={() => router.push('/quiz')} />
        <RowLink label="急救助手" icon="assistant" hint="12 类场景" onPress={() => router.push('/assistant')} />
      </Group>

      <Group title="个人资料">
        <RowLink label="通知中心" icon="bell" onPress={() => router.push('/notifications')} />
        <RowLink label="健康档案" icon="health" onPress={() => router.push('/health')} />
        <RowLink label="紧急联系人" icon="contacts" onPress={() => router.push('/contacts')} />
        <RowLink label="同步中心" icon="pulse" onPress={() => router.push('/sync')} />
        <RowLink label="协议与授权" icon="clipboard" onPress={() => router.push('/legal')} />
      </Group>

      {isAdmin && (
        <Group title="管理与支持">
          <RowLink
            label="管理后台（Web）"
            icon="shield"
            hint="浏览器打开"
            onPress={() => Linking.openURL(ADMIN_URL).catch(() => Alert.alert('提示', '无法打开管理后台链接'))}
          />
        </Group>
      )}

      {busy && <Spinner label="处理中…" />}

      <Pressable onPress={doLogout} style={({ pressed }) => [styles.logout, { opacity: pressed ? 0.7 : 1 }]}>
        <Icon name="logout" size={18} color={palette.danger} />
        <Txt style={{ color: palette.danger, fontWeight: '700', marginLeft: 8 }}>退出登录</Txt>
      </Pressable>

      <Txt variant="caption" style={{ textAlign: 'center', marginTop: spacing.md, color: palette.muted }}>
        救在身边 · v1.0
      </Txt>
    </Screen>
  );
}

const styles = {
  header: {
    backgroundColor: palette.night,
    borderRadius: 28,
    padding: spacing.xl,
    marginBottom: spacing.md,
    shadowColor: '#141821',
    shadowOpacity: 0.2,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 7
  },
  avatar: {
    width: 54, height: 54, borderRadius: 27,
    backgroundColor: palette.primary,
    alignItems: 'center' as const, justifyContent: 'center' as const
  },
  roleChip: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 6
  },
  headerFoot: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    marginTop: spacing.md,
    paddingTop: spacing.md
  },
  logout: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.dangerSoft,
    backgroundColor: '#FFF5F4',
    marginTop: spacing.sm
  }
};
