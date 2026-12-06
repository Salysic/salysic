import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppText, Confirm } from '../components/ui';
import { SosButton } from '../components/SosButton';
import { BrandLockup } from '../components/BrandLogo';
import { api } from '../lib/api';
import { getFix } from '../lib/location';
import { colors, radius, shadow } from '../theme';

type Contact = { id: string; name: string; phone?: string; relation?: string };
type Stage = 'idle' | 'locating' | 'sending';

function errText(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

export default function SosScreen() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>('idle');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [failMsg, setFailMsg] = useState<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    api<{ items?: Contact[] }>('/contacts')
      .then((data) => setContacts(data.items || []))
      .catch(() => {});
  }, []);

  const send = async () => {
    if (busy.current || stage !== 'idle') return;
    busy.current = true;
    setStage('locating');
    try {
      const fix = await getFix();
      setStage('sending');
      const res = await api<{ incident: { id: string } }>('/incidents', {
        method: 'POST',
        body: { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, source: 'app' },
        headers: { 'x-idempotency-key': `sos-${Date.now()}` },
      });
      router.replace(`/incident/${res.incident.id}?fresh=1`);
    } catch (err) {
      setFailMsg(errText(err, '请立即拨打 120'));
    } finally {
      busy.current = false;
      setStage('idle');
    }
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  const shown = contacts.filter((c) => !!c.phone).slice(0, 2);

  return (
    <LinearGradient colors={[colors.primary, colors.primaryDark]} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 1 }} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={s.top}>
          <Pressable onPress={close} style={s.close} hitSlop={10}>
            <Ionicons name="close" size={22} color="#fff" />
          </Pressable>
          <BrandLockup compact light />
          <View style={{ width: 38 }} />
        </View>

        <View style={s.head}>
          <Text style={s.title}>紧急呼救</Text>
          <Text style={s.sub}>按住下方按钮 2 秒，自动发送定位并通知附近救援力量</Text>
        </View>

        <View style={s.sheet}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 26 }}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ alignItems: 'center' }}>
              {stage === 'idle' ? (
                <SosButton onComplete={send} size={206} />
              ) : (
                <View style={s.sending}>
                  <ActivityIndicator color={colors.primary} size="large" />
                  <AppText style={{ marginTop: 14, fontSize: 15, fontWeight: '800' }}>正在发出呼救…</AppText>
                  <AppText style={{ marginTop: 5, fontSize: 11.5, color: colors.sub }}>
                    {stage === 'locating' ? '正在获取定位…' : '正在通知附近救援力量…'}
                  </AppText>
                </View>
              )}
            </View>

            <View style={s.tip}>
              <Ionicons name="information-circle" size={15} color={colors.teal} />
              <AppText style={{ flex: 1, fontSize: 11.5, color: colors.sub, lineHeight: 18 }}>
                发送后，平台会就近调度急救车辆与持证救护员，并向您的紧急联系人发送通知。
              </AppText>
            </View>

            <Pressable onPress={() => Linking.openURL('tel:120').catch(() => {})} style={s.call120}>
              <View style={s.call120Icon}>
                <Ionicons name="call" size={19} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: '#fff' }}>直接拨打 120</Text>
                <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.78)', marginTop: 2 }}>
                  危及生命时请优先拨打急救电话
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.8)" />
            </Pressable>

            <View style={{ marginTop: 14 }}>
              <AppText style={{ fontSize: 12, fontWeight: '800', color: colors.ink, marginBottom: 4 }}>紧急联系人</AppText>
              {shown.length === 0 ? (
                <Pressable onPress={() => router.push('/contacts')} style={s.addContact}>
                  <Ionicons name="add-circle-outline" size={17} color={colors.primary} />
                  <AppText style={{ color: colors.primary, fontSize: 12.5, fontWeight: '700' }}>
                    添加紧急联系人，呼救时同步通知
                  </AppText>
                </Pressable>
              ) : (
                shown.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => Linking.openURL(`tel:${c.phone}`).catch(() => {})}
                    style={s.contact}
                  >
                    <View style={s.contactAvatar}>
                      <Text style={{ color: colors.teal, fontWeight: '800' }}>{c.name.slice(0, 1)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppText style={{ fontSize: 13.5, fontWeight: '800' }}>{c.name}</AppText>
                      <AppText style={{ fontSize: 10.5, color: colors.faint, marginTop: 2 }}>
                        {c.relation || '紧急联系人'} · {c.phone}
                      </AppText>
                    </View>
                    <Ionicons name="call-outline" size={18} color={colors.teal} />
                  </Pressable>
                ))
              )}
            </View>

            <AppText style={s.disclaimer}>智护方舟提供急救信息与调度辅助，不替代 120 专业急救</AppText>
          </ScrollView>
        </View>
      </SafeAreaView>

      <Confirm
        visible={!!failMsg}
        title="呼救发送失败"
        message={failMsg || ''}
        confirmLabel="拨打 120"
        cancelLabel="取消"
        danger
        onConfirm={() => {
          setFailMsg(null);
          Linking.openURL('tel:120').catch(() => {});
        }}
        onCancel={() => setFailMsg(null)}
      />
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  close: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  head: { alignItems: 'center', paddingTop: 22, paddingBottom: 20 },
  title: { color: '#fff', fontSize: 27, fontWeight: '800', letterSpacing: 4 },
  sub: {
    color: 'rgba(255,255,255,0.76)',
    fontSize: 11.5,
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 44,
    lineHeight: 18,
  },
  sheet: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: '#fff',
    borderTopLeftRadius: radius.hero,
    borderTopRightRadius: radius.hero,
    overflow: 'hidden',
    ...shadow.card,
  },
  sending: { height: 246, alignItems: 'center', justifyContent: 'center' },
  tip: {
    flexDirection: 'row',
    gap: 7,
    backgroundColor: colors.tealSoft,
    borderRadius: radius.md,
    padding: 11,
    marginTop: 4,
  },
  call120: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: 13,
    marginTop: 14,
    ...shadow.btn,
  },
  call120Icon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.17)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addContact: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 12 },
  contact: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10 },
  contactAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disclaimer: { textAlign: 'center', color: colors.faint, fontSize: 10.5, marginTop: 16 },
});
