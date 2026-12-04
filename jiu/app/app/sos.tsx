import React, { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SosButton } from '@/components/SosButton';
import { BrandLockup } from '@/components/BrandLogo';
import { AppText } from '@/components/ui';
import { api } from '@/lib/api';
import { getFix } from '@/lib/location';
import { colors, shadow } from '@/theme';

type Contact = { id: string; name: string; phone: string; relation?: string; primary?: boolean };

export default function Sos() {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const sent = useRef(false);

  useEffect(() => {
    api<{ items: Contact[] }>('/contacts').then((d) => setContacts(d.items || [])).catch(() => { });
  }, []);

  const fire = async () => {
    if (sent.current || sending) return;
    sent.current = true;
    setSending(true);
    try {
      const fix = await getFix();
      const data = await api<{ incident: { id: string } }>('/incidents', {
        method: 'POST',
        body: { lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, source: 'app' },
        headers: { 'x-idempotency-key': `sos-${Date.now()}` }
      });
      router.replace(`/incident/${data.incident.id}?fresh=1`);
    } catch (e: any) {
      sent.current = false;
      setSending(false);
      Alert.alert('呼救发送失败', e?.message || '请立即拨打 120', [
        { text: '取消', style: 'cancel' },
        { text: '拨打 120', onPress: () => Linking.openURL('tel:120').catch(() => { }) }
      ]);
    }
  };

  const primary = contacts.filter((c) => c.phone).slice(0, 2);

  return (
    <LinearGradient colors={['#C8102E', '#8F0A20']} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 1 }} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <View style={styles.top}>
          <Pressable onPress={() => router.back()} style={styles.close} hitSlop={10}>
            <Ionicons name="close" size={22} color="#fff" />
          </Pressable>
          <BrandLockup compact light />
          <View style={{ width: 38 }} />
        </View>

        <View style={styles.head}>
          <Text style={styles.title}>紧急呼救</Text>
          <Text style={styles.sub}>按住下方按钮 2 秒，自动发送定位并通知附近救援力量</Text>
        </View>

        <View style={styles.sheet}>
          <View style={{ alignItems: 'center' }}>
            {sending ? (
              <View style={{ height: 246, alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator color={colors.primary} size="large" />
                <Text style={{ marginTop: 14, fontSize: 15, fontWeight: '800' }}>正在发出呼救…</Text>
                <Text style={{ marginTop: 5, fontSize: 11.5, color: colors.sub }}>正在获取定位并通知救援力量</Text>
              </View>
            ) : (
              <SosButton onComplete={fire} size={206} label="长按 2 秒呼救" sub="SOS" />
            )}
          </View>

          <View style={styles.tip}>
            <Ionicons name="information-circle" size={15} color={colors.teal} />
            <Text style={{ flex: 1, fontSize: 11.5, color: colors.sub, lineHeight: 18 }}>
              发送后，平台会就近调度急救车辆与持证救护员，并向您的紧急联系人发送通知。
            </Text>
          </View>

          <Pressable style={styles.call120} onPress={() => Linking.openURL('tel:120').catch(() => { })}>
            <View style={styles.call120Icon}><Ionicons name="call" size={19} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: '900', color: '#fff' }}>直接拨打 120</Text>
              <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.78)', marginTop: 2 }}>危及生命时请优先拨打急救电话</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.8)" />
          </Pressable>

          <View style={{ marginTop: 14 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.ink, marginBottom: 4 }}>紧急联系人</Text>
            {primary.length === 0 ? (
              <Pressable onPress={() => router.push('/contacts')} style={styles.addContact}>
                <Ionicons name="add-circle-outline" size={17} color={colors.primary} />
                <Text style={{ color: colors.primary, fontSize: 12.5, fontWeight: '700' }}>添加紧急联系人，呼救时同步通知</Text>
              </Pressable>
            ) : primary.map((c) => (
              <Pressable key={c.id} style={styles.contact} onPress={() => Linking.openURL(`tel:${c.phone}`).catch(() => { })}>
                <View style={styles.contactAvatar}><Text style={{ color: colors.teal, fontWeight: '900' }}>{c.name.slice(0, 1)}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '800' }}>{c.name}</Text>
                  <Text style={{ fontSize: 10.5, color: colors.faint, marginTop: 2 }}>{c.relation || '紧急联系人'} · {c.phone}</Text>
                </View>
                <Ionicons name="call-outline" size={18} color={colors.teal} />
              </Pressable>
            ))}
          </View>

          <Text style={styles.disclaimer}>智护方舟提供急救信息与调度辅助，不替代 120 专业急救</Text>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 6 },
  close: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  head: { alignItems: 'center', paddingTop: 22, paddingBottom: 20 },
  title: { color: '#fff', fontSize: 27, fontWeight: '900', letterSpacing: 4 },
  sub: { color: 'rgba(255,255,255,0.76)', fontSize: 11.5, marginTop: 8, textAlign: 'center', paddingHorizontal: 44, lineHeight: 18 },
  sheet: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 18, ...shadow.card },
  tip: { flexDirection: 'row', gap: 7, backgroundColor: colors.tealSoft, borderRadius: 12, padding: 11, marginTop: 4 },
  call120: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: colors.primary, borderRadius: 16, padding: 13, marginTop: 14 },
  call120Icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.17)', alignItems: 'center', justifyContent: 'center' },
  addContact: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 12 },
  contact: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10 },
  contactAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.tealSoft, alignItems: 'center', justifyContent: 'center' },
  disclaimer: { textAlign: 'center', color: colors.faint, fontSize: 10, marginTop: 16 }
});
