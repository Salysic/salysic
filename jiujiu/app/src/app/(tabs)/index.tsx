import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, errorMessage } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Button, Card, ConfirmDialog, Note, Row, StatTile } from '../../components/UI';
import { careScale, colors, fontSize, radius, spacing } from '../../theme';

const HOLD_MS = 2000;

type QuickEntry = {
  key: string;
  title: string;
  subtitle: string;
  accent: string;
  onPress: () => void;
};

export default function HomeScreen() {
  const { user, care } = useAuth();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState('当前辖区');
  const [counts, setCounts] = useState({ aeds: 0, vehicles: 0 });
  const [resourcesError, setResourcesError] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [sending, setSending] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);

  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdFired = useRef(false);

  const stopHold = useCallback(() => {
    if (holdTimer.current) {
      clearInterval(holdTimer.current);
      holdTimer.current = null;
    }
  }, []);

  useEffect(() => stopHold, [stopHold]);

  const loadResources = useCallback(async () => {
    try {
      const [aedRes, vehicleRes] = await Promise.all([api.aeds(), api.vehicles()]);
      setCounts({ aeds: aedRes.items.length, vehicles: vehicleRes.items.length });
      const nextPlace = vehicleRes.items[0]?.place || aedRes.items[0]?.place;
      if (nextPlace) setPlace(nextPlace);
      setResourcesError(false);
    } catch {
      setResourcesError(true);
    }
  }, []);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const submitSos = async () => {
    setConfirmVisible(false);
    setSending(true);
    try {
      let coords: { lat: number; lng: number } | null = null;
      try {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (permission.granted) {
          const position = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
        }
      } catch {
        coords = null;
      }

      const result = await api.createIncident({
        placeId: user?.roles[0]?.place_id || 'p-ty',
        ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
        symptoms: [],
        contactName: user?.name || '呼救用户',
        contactPhone: user?.phone || '',
      });

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
      router.push(`/incident/${result.incident.id}`);
      if (result.warning) {
        Alert.alert('调度提示', result.warning.message);
      }
    } catch (err) {
      Alert.alert(
        '呼救失败',
        `${errorMessage(err)}\n\n如情况紧急，请使用手机直接拨打 120（本应用不代拨）。`,
      );
    } finally {
      setSending(false);
      setHoldProgress(0);
    }
  };

  const startHold = () => {
    if (sending) return;
    stopHold();
    holdFired.current = false;
    setHoldProgress(0);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    const startedAt = Date.now();
    holdTimer.current = setInterval(() => {
      const ratio = Math.min(1, (Date.now() - startedAt) / HOLD_MS);
      setHoldProgress(ratio);
      if (ratio >= 1) {
        stopHold();
        holdFired.current = true;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
          () => undefined,
        );
        setConfirmVisible(true);
      }
    }, 80);
  };

  const endHold = () => {
    stopHold();
    if (!holdFired.current) setHoldProgress(0);
  };

  const scale = careScale(care);
  const quickEntries: QuickEntry[] = [
    {
      key: 'map',
      title: '急救地图',
      subtitle: 'AED 与急救车位置',
      accent: colors.red,
      onPress: () => router.push('/map'),
    },
    {
      key: 'volunteer',
      title: '志愿者',
      subtitle: '值守、接单与工时',
      accent: colors.blue,
      onPress: () => router.push('/volunteer'),
    },
    {
      key: 'health',
      title: '健康档案',
      subtitle: '血型、过敏与用药',
      accent: colors.green,
      onPress: () => router.push('/health'),
    },
    {
      key: 'legal',
      title: '协议授权',
      subtitle: '隐私与信息授权',
      accent: colors.amber,
      onPress: () => router.push('/legal'),
    },
  ];

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.hero, { paddingTop: insets.top + spacing.lg }]}>
          <View style={styles.heroCircleLarge} pointerEvents="none" />
          <View style={styles.heroCircleSmall} pointerEvents="none" />

          <Row style={styles.brandRow}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>救</Text>
            </View>
            <View>
              <Text style={styles.brand}>救在身边</Text>
              <Text style={styles.place}>{place}</Text>
            </View>
          </Row>

          <Pressable
            onPressIn={startHold}
            onPressOut={endHold}
            disabled={sending}
            accessibilityRole="button"
            accessibilityLabel="长按两秒呼救"
            accessibilityHint="按住圆形按钮两秒后弹出呼救确认"
            style={({ pressed }) => [
              styles.sosOuter,
              {
                transform: [{ scale: 1 + holdProgress * 0.04 }],
                opacity: pressed || sending ? 0.9 : 1,
              },
            ]}
          >
            <View style={styles.sosInner}>
              <Text style={styles.sosText}>长按呼救</Text>
              <Text style={styles.sosHint}>按住 2 秒</Text>
            </View>
          </Pressable>

          {holdProgress > 0 ? (
            <View style={styles.holdTrack}>
              <View
                style={[
                  styles.holdFill,
                  { width: `${Math.round(holdProgress * 100)}%` },
                ]}
              />
            </View>
          ) : (
            <Text style={styles.heroHint}>长按上方按钮，或使用下方“单击呼救”</Text>
          )}
        </View>

        <View style={styles.body}>
          <Button
            title={sending ? '正在发起呼救' : '单击呼救'}
            variant="secondary"
            onPress={() => setConfirmVisible(true)}
            disabled={sending}
            loading={sending}
            accessibilityHint="立即打开呼救确认弹窗"
          />
          <Note>
            呼救会向属地平台发送位置与联系方式。拒绝定位权限时，将按辖区中心位置派车。
          </Note>

          <Card>
            <Row style={styles.statRow}>
              <StatTile label="附近 AED" value={String(counts.aeds)} />
              <StatTile label="急救车辆" value={String(counts.vehicles)} />
            </Row>
            {resourcesError ? (
              <Note tone="red">资源信息暂时无法加载，请下拉刷新或稍后重试。</Note>
            ) : (
              <Text style={styles.cardHint}>资源数量来自属地急救平台实时数据</Text>
            )}
          </Card>

          <Text style={styles.sectionTitle}>快捷入口</Text>
          <View style={styles.quickGrid}>
            {quickEntries.map((entry) => (
              <Pressable
                key={entry.key}
                onPress={entry.onPress}
                accessibilityRole="button"
                accessibilityLabel={`${entry.title}，${entry.subtitle}`}
                style={({ pressed }) => [styles.quick, pressed && styles.quickPressed]}
              >
                <View style={[styles.quickAccent, { backgroundColor: entry.accent }]} />
                <Text style={[styles.quickTitle, { fontSize: Math.round(fontSize.body * scale) }]}>
                  {entry.title}
                </Text>
                <Text style={styles.quickSubtitle}>{entry.subtitle}</Text>
              </Pressable>
            ))}
          </View>

          <Note>
            本应用的视频指导、可穿戴设备告警为模拟能力；呼救车辆与志愿者调度以属地实际资源为准。
          </Note>
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirmVisible}
        title="确认发起紧急呼救？"
        message="将立即通知属地调度平台，并派出急救车辆与志愿者。请确认现场确有紧急情况。"
        confirmLabel="立即呼救"
        cancelLabel="取消"
        danger
        onCancel={() => {
          setConfirmVisible(false);
          setHoldProgress(0);
        }}
        onConfirm={() => void submitSos()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingBottom: spacing.xxl },
  hero: {
    backgroundColor: '#5A1510',
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    alignItems: 'center',
    gap: spacing.lg,
    overflow: 'hidden',
  },
  heroCircleLarge: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    top: -80,
    right: -80,
  },
  heroCircleSmall: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(210,36,27,0.22)',
    bottom: -60,
    left: -40,
  },
  brandRow: { alignSelf: 'stretch', gap: spacing.md },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { color: colors.white, fontSize: 22, fontWeight: '800' },
  brand: { color: colors.white, fontSize: fontSize.h3, fontWeight: '700' },
  place: { color: 'rgba(255,255,255,0.72)', fontSize: fontSize.small },
  sosOuter: {
    width: 188,
    height: 188,
    borderRadius: 94,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  sosInner: {
    width: 156,
    height: 156,
    borderRadius: 78,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    shadowColor: colors.red,
    shadowOpacity: 0.55,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  sosText: { color: colors.white, fontSize: 27, fontWeight: '800' },
  sosHint: { color: 'rgba(255,255,255,0.82)', fontSize: fontSize.small },
  holdTrack: {
    width: 220,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  holdFill: { height: '100%', backgroundColor: colors.white, borderRadius: radius.pill },
  heroHint: { color: 'rgba(255,255,255,0.68)', fontSize: fontSize.small },
  body: { padding: spacing.lg, gap: spacing.md },
  statRow: { gap: spacing.md },
  cardHint: { color: colors.faint, fontSize: fontSize.tiny, textAlign: 'center' },
  sectionTitle: { color: colors.text, fontSize: fontSize.h3, fontWeight: '700' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  quick: {
    width: '47.6%',
    flexGrow: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    paddingLeft: spacing.xl,
    gap: spacing.xs,
    overflow: 'hidden',
  },
  quickPressed: { opacity: 0.8 },
  quickAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  quickTitle: { color: colors.text, fontWeight: '700' },
  quickSubtitle: { color: colors.muted, fontSize: fontSize.tiny },
});
