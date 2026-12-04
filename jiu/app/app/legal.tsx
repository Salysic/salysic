import React, { useEffect, useState } from 'react';
import { Alert, View, Text } from 'react-native';
import { Screen, AppText, Btn, Card, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { dateOnly } from '@/lib/format';
import { colors } from '@/theme';

export default function Legal() {
  const [data, setData] = useState<{ version: string; body: string; published_at: string } | null>(null);
  const [consent, setConsent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<any>('/legal/current').catch(() => null),
      api<any>('/consent').catch(() => null)
    ]).then(([l, c]) => { setData(l); setConsent(c); }).finally(() => setLoading(false));
  }, []);

  const agree = async () => {
    setBusy(true);
    try {
      await api('/consent', { method: 'POST', body: { version: data?.version || '1.0', agreed: true } });
      setConsent({ agreed: true, version: data?.version });
      Alert.alert('已同意', '感谢您阅读并同意平台协议。');
    } catch (e: any) { Alert.alert('操作失败', e?.message || ''); }
    finally { setBusy(false); }
  };

  return (
    <Screen>
      <TopBar title="用户协议与隐私政策" subtitle={data ? `版本 ${data.version} · ${dateOnly(data.published_at)}` : ''} />
      {loading ? <Loading /> : (
        <>
          <Card>
            <AppText style={{ fontSize: 13.5, lineHeight: 24, color: colors.ink }}>{data?.body || '暂无协议内容'}</AppText>
          </Card>
          {consent && !consent.agreed && (
            <Btn label={busy ? '提交中…' : '我已阅读并同意'} onPress={agree} loading={busy} style={{ marginTop: 16 }} />
          )}
          {consent?.agreed && (
            <View style={{ alignItems: 'center', marginTop: 16 }}>
              <Text style={{ color: colors.green, fontSize: 12, fontWeight: '800' }}>已同意当前版本协议</Text>
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
