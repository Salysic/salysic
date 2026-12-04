import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppText, Btn, Card, Empty, Loading, Screen, Section, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { dateOnly } from '../lib/format';
import { colors, radius } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Legal = { version?: string; body?: string; published_at?: string };

type Consent = { agreed?: boolean; version?: string; acceptedVersion?: string | null };

const POINTS: { icon: IconName; title: string; desc: string }[] = [
  {
    icon: 'call-outline',
    title: '紧急情况优先拨打 120',
    desc: '平台提供呼救调度与信息辅助服务，不替代专业急救。',
  },
  {
    icon: 'location-outline',
    title: '呼救即授权共享必要信息',
    desc: '向附近救护人员与志愿者展示必要的位置、联系方式与健康信息。',
  },
  {
    icon: 'lock-closed-outline',
    title: '个人信息仅用于急救',
    desc: '不会用于与急救无关的用途，可随时在「我的」中管理档案与联系人。',
  },
];

function errMsg(e: unknown) {
  return e instanceof Error && e.message ? e.message : '操作失败，请稍后重试';
}

export default function LegalScreen() {
  const router = useRouter();
  const [legal, setLegal] = useState<Legal | null>(null);
  const [consent, setConsent] = useState<Consent | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    const [current, mine] = await Promise.all([
      api<Legal>('/legal/current').catch(() => null),
      api<Consent>('/consent').catch(() => null),
    ]);
    setLegal(current);
    setConsent(mine);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const outdated =
    !!consent?.agreed &&
    !!consent?.acceptedVersion &&
    !!legal?.version &&
    consent.acceptedVersion !== legal?.version;
  const needAgree = !consent?.agreed || outdated;

  const agree = async () => {
    setSubmitting(true);
    try {
      await api<unknown>('/consent', {
        method: 'POST',
        body: { version: legal?.version || '1.0', agreed: true },
      });
      setConsent({ agreed: true, version: legal?.version, acceptedVersion: legal?.version });
      Alert.alert('已同意', '感谢您阅读并同意平台协议。');
    } catch (e) {
      Alert.alert('操作失败', errMsg(e));
    } finally {
      setSubmitting(false);
    }
  };

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const paragraphs = (legal?.body || '').split('\n');

  return (
    <Screen
      edges={['top', 'bottom']}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      footer={
        !loading && needAgree ? (
          <View style={s.footer}>
            <Btn
              label={submitting ? '提交中…' : outdated ? '同意新版协议' : '同意并继续'}
              icon="checkmark"
              loading={submitting}
              onPress={agree}
            />
            <Btn label="暂不使用" variant="ghost" onPress={leave} style={{ marginTop: 8 }} />
          </View>
        ) : undefined
      }
    >
      <TopBar
        title="用户协议与隐私政策"
        subtitle={legal ? `版本 ${legal.version || '—'} · ${dateOnly(legal.published_at)}` : ''}
      />

      {loading ? (
        <Loading />
      ) : (
        <>
          <Card>
            {POINTS.map((point, i) => (
              <View key={point.title} style={[s.point, i > 0 && { marginTop: 13 }]}>
                <View style={s.pointIcon}>
                  <Ionicons name={point.icon} size={17} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText style={s.pointTitle}>{point.title}</AppText>
                  <AppText style={s.pointDesc}>{point.desc}</AppText>
                </View>
              </View>
            ))}
          </Card>

          <Section title="协议正文">
            {legal?.body ? (
              <Card>
                {paragraphs.map((line, i) =>
                  line.trim() ? (
                    <AppText key={i} style={s.paragraph}>
                      {line}
                    </AppText>
                  ) : (
                    <View key={i} style={{ height: 10 }} />
                  )
                )}
              </Card>
            ) : (
              <Empty icon="document-text-outline" title="暂无协议内容" desc="协议发布后会显示在这里" />
            )}
          </Section>

          {!needAgree && (
            <View style={s.agreed}>
              <Ionicons name="checkmark-circle" size={15} color={colors.green} />
              <AppText style={s.agreedText}>已同意当前版本协议</AppText>
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  footer: {
    backgroundColor: '#fff',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  pointIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointTitle: { fontSize: 13.5, fontWeight: '800' },
  pointDesc: { fontSize: 11.5, color: colors.sub, marginTop: 3, lineHeight: 18 },
  paragraph: { fontSize: 13.5, lineHeight: 24, color: colors.ink },
  agreed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16 },
  agreedText: { color: colors.green, fontSize: 12, fontWeight: '800' },
});
