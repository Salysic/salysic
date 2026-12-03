import React, { useState } from 'react';
import { View, Switch, Linking, Alert, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useAuth, useIsAdmin } from '../../auth/AuthContext';
import { Screen, Card, Row, Txt, Button, Badge, Spinner } from '../../components/UI';
import { palette, spacing } from '../../theme';

const ADMIN_URL = 'https://37n983lc1g4c79i4awn.traesite.cn/admin/';

function RowLink({ label, hint, onPress }: { label: string; hint?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: palette.border }}>
      <Row>
        <Txt variant="body">{label}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {!!hint && <Txt variant="caption" style={{ color: palette.muted, marginRight: spacing.xs }}>{hint}</Txt>}
          <Txt style={{ color: palette.muted }}>›</Txt>
        </View>
      </Row>
    </Pressable>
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

  return (
    <Screen care={care}>
      <Card>
        <Row>
          <View style={{ flex: 1 }}>
            <Txt variant="h2">{user?.name || '用户'}</Txt>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
              {user?.phone || user?.email || '未绑定联系方式'}
            </Txt>
          </View>
          {isAdmin && <Badge label="管理" tone="primary" />}
        </Row>
        <View style={{ flexDirection: 'row', marginTop: spacing.sm, flexWrap: 'wrap' }}>
          {user?.roles.map((r) => (
            <Badge key={r.role} label={r.role} tone="muted" />
          ))}
        </View>
      </Card>

      <Card>
        <Row>
          <View style={{ flex: 1 }}>
            <Txt variant="bold">关怀模式</Txt>
            <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
              放大字号与按钮，适合老人
            </Txt>
          </View>
          <Switch value={care} onValueChange={setCare} trackColor={{ false: '#E5E7EB', true: palette.primary }} />
        </Row>
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          我的服务
        </Txt>
        <RowLink label="通知中心" onPress={() => router.push('/notifications')} />
        <RowLink label="培训报名" hint="查看期次" onPress={() => router.push('/training')} />
        <RowLink label="急救知识考核" hint="在线自测" onPress={() => router.push('/quiz')} />
        <RowLink label="急救助手" hint="12 类场景" onPress={() => router.push('/assistant')} />
        <RowLink label="志愿者中心" hint={user?.volunteer ? (user.volunteer.duty ? '值守中' : '已认证') : '未加入'} onPress={() => router.push('/volunteer')} />
        <RowLink label="救护员认证" hint={user?.volunteer ? (user.volunteer.pending ? '审核中' : '已认证') : '上传证件申请'} onPress={() => router.push('/rescuer-apply')} />
        <RowLink label="健康档案" onPress={() => router.push('/health')} />
        <RowLink label="紧急联系人" onPress={() => router.push('/contacts')} />
        <RowLink label="协议与授权" onPress={() => router.push('/legal')} />
        <RowLink label="同步中心" onPress={() => router.push('/sync')} />
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          管理与支持
        </Txt>
        {isAdmin && (
          <RowLink
            label="管理后台（Web）"
            hint="打开浏览器"
            onPress={() => Linking.openURL(ADMIN_URL).catch(() => Alert.alert('提示', '无法打开管理后台链接'))}
          />
        )}
      </Card>

      {busy && <Spinner label="处理中…" />}
      <Button title="退出登录" variant="danger" style={{ marginTop: spacing.md }} onPress={doLogout} />
      <Txt variant="caption" style={{ textAlign: 'center', marginTop: spacing.md, color: palette.muted }}>
        救在身边 · v1.0
      </Txt>
    </Screen>
  );
}
