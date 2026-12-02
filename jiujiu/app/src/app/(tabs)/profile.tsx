import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { api, errorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Button, Card, Note, Pill, Row, Screen, SectionTitle } from '../../components/UI';
import { careScale, colors, fontSize, spacing } from '../../theme';

const roleLabels: Record<string, string> = {
  citizen: '市民',
  volunteer: '志愿者',
  platform_admin: '平台管理员',
  region_admin: '区域管理员',
  org_admin: '机构管理员',
  dispatcher: '调度员',
};

type MenuItem = { title: string; subtitle: string; path: string };

const MENU: MenuItem[] = [
  { title: '健康档案', subtitle: '血型、过敏与长期用药', path: '/health' },
  { title: '紧急联系人', subtitle: '呼救时接收通知', path: '/contacts' },
  { title: '志愿者中心', subtitle: '值守、任务与工时', path: '/volunteer' },
  { title: '离线同步', subtitle: '查看并提交离线操作', path: '/sync' },
  { title: '用户协议与授权', subtitle: '协议版本与授权范围', path: '/legal' },
];

export default function ProfileScreen() {
  const { user, care, setCareMode, signOut, refreshUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [sendingAlert, setSendingAlert] = useState(false);

  const scale = careScale(care);
  const displayName = user?.name || '未登录用户';
  const initial = displayName.slice(0, 1);
  const account = user?.phone || user?.email || '暂无联系方式';

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refreshUser();
    } catch (err) {
      Alert.alert('刷新失败', errorMessage(err));
    } finally {
      setRefreshing(false);
    }
  };

  const sendDeviceAlert = async () => {
    setSendingAlert(true);
    try {
      const result = await api.deviceAlert('heart_rate', 138);
      Alert.alert(
        '设备告警（模拟）',
        `已向平台上报模拟心率 138 次/分，记录编号 ${result.id}。该告警不会触发真实救援。`,
      );
    } catch (err) {
      Alert.alert('上报失败', errorMessage(err));
    } finally {
      setSendingAlert(false);
    }
  };

  const doLogout = async () => {
    await signOut();
    router.replace('/(auth)/login');
  };

  const confirmLogout = () => {
    Alert.alert('退出登录', '退出后将清除本机登录状态，紧急呼救需重新登录后使用。', [
      { text: '取消', style: 'cancel' },
      { text: '退出', style: 'destructive', onPress: () => void doLogout() },
    ]);
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void refresh()}>
      <Card style={styles.userCard}>
        <Row style={styles.userRow}>
          <View style={styles.avatar}>
            <Text style={[styles.avatarText, { fontSize: Math.round(24 * scale) }]}>
              {initial}
            </Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={[styles.name, { fontSize: Math.round(fontSize.h2 * scale) }]}>
              {displayName}
            </Text>
            <Text style={styles.account}>{account}</Text>
          </View>
        </Row>
        <View style={styles.pillRow}>
          {(user?.roles ?? []).map((role) => (
            <Pill
              key={`${role.role}-${role.place_id}`}
              label={roleLabels[role.role] ?? role.role}
              tone="blue"
            />
          ))}
          {user?.volunteer ? <Pill label={user.volunteer.level} tone="green" /> : null}
        </View>
      </Card>

      <Card style={styles.careCard}>
        <Row style={styles.between}>
          <View style={styles.careText}>
            <Text style={[styles.careTitle, { fontSize: Math.round(fontSize.h3 * scale) }]}>
              关怀模式
            </Text>
            <Text style={styles.careHint}>放大主要按钮与文字，便于长辈使用。</Text>
          </View>
          <Switch
            value={care}
            onValueChange={setCareMode}
            trackColor={{ false: colors.border, true: colors.red }}
            thumbColor={colors.white}
            accessibilityLabel="切换关怀模式"
          />
        </Row>
      </Card>

      <SectionTitle title="我的服务" />
      <Card style={styles.menuCard}>
        {MENU.map((item, index) => (
          <Pressable
            key={item.path}
            onPress={() => router.push(item.path)}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}，${item.subtitle}`}
            style={({ pressed }) => [
              styles.menuItem,
              index < MENU.length - 1 && styles.menuBorder,
              pressed && styles.menuPressed,
            ]}
          >
            <View style={styles.menuText}>
              <Text style={[styles.menuTitle, { fontSize: Math.round(fontSize.body * scale) }]}>
                {item.title}
              </Text>
              <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
      </Card>

      <SectionTitle title="模拟设备" />
      <Note tone="amber">
        以下为可穿戴设备告警模拟，仅用于演示数据链路，不会触发真实救援或 120 呼叫。
      </Note>
      <Button
        title="模拟设备告警"
        variant="secondary"
        onPress={() => void sendDeviceAlert()}
        loading={sendingAlert}
        disabled={sendingAlert}
      />

      <Button title="退出登录" variant="danger" onPress={confirmLogout} />
      <Text style={styles.version}>救在身边 · Expo 客户端 v1.0.0</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  userCard: { gap: spacing.md },
  userRow: { gap: spacing.lg },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.redSoft,
    borderWidth: 1,
    borderColor: colors.redDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFB4AE', fontWeight: '800' },
  userInfo: { flex: 1, gap: 2 },
  name: { color: colors.text, fontWeight: '800' },
  account: { color: colors.muted, fontSize: fontSize.small },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  careCard: { gap: spacing.md },
  between: { justifyContent: 'space-between', gap: spacing.md },
  careText: { flex: 1, gap: 2 },
  careTitle: { color: colors.text, fontWeight: '700' },
  careHint: { color: colors.muted, fontSize: fontSize.small },
  menuCard: { paddingVertical: 0, paddingHorizontal: 0 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  menuBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  menuPressed: { backgroundColor: colors.cardAlt },
  menuText: { flex: 1, gap: 2 },
  menuTitle: { color: colors.text, fontWeight: '600' },
  menuSubtitle: { color: colors.muted, fontSize: fontSize.tiny },
  chevron: { color: colors.faint, fontSize: 22 },
  version: { color: colors.faint, fontSize: fontSize.tiny, textAlign: 'center' },
});
