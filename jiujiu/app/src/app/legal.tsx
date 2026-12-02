import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import {
  api,
  errorMessage,
  isNetworkError,
  type ConsentState,
  type LegalDoc,
} from '../api/client';
import { enqueue, getQueue } from '../api/queue';
import {
  Button,
  Card,
  Empty,
  KeyValue,
  Loading,
  Note,
  Pill,
  Row,
  Screen,
  SectionTitle,
} from '../components/UI';
import { formatDateTime } from '../format';
import { colors, fontSize, spacing } from '../theme';

const SCOPE = ['location', 'health', 'contacts'];

const scopeLabels: Record<string, string> = {
  location: '位置信息',
  health: '健康档案',
  contacts: '紧急联系人',
};

export default function LegalScreen() {
  const [legal, setLegal] = useState<LegalDoc | null>(null);
  const [consent, setConsent] = useState<ConsentState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [agreeing, setAgreeing] = useState(false);
  const [localAgreed, setLocalAgreed] = useState(false);

  const load = useCallback(async () => {
    try {
      const [legalData, consentData, queued] = await Promise.all([
        api.legal(),
        api.consent(),
        getQueue(),
      ]);
      setLegal(legalData);
      setConsent(consentData);
      setLocalAgreed(
        queued.some(
          (op) =>
            op.type === 'consent.accepted' && op.payload.version === legalData.version,
        ),
      );
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const agree = async () => {
    if (!legal) return;
    setAgreeing(true);
    try {
      await api.acceptConsent(legal.version, SCOPE);
      setConsent({
        currentVersion: legal.version,
        agreed: true,
        record: {
          version: legal.version,
          scope: SCOPE,
          agreedAt: new Date().toISOString(),
        },
      });
      setLocalAgreed(false);
      Alert.alert('已同意', '授权记录已保存。');
    } catch (err) {
      if (isNetworkError(err)) {
        await enqueue('consent.accepted', {
          version: legal.version,
          scope: SCOPE,
          ts: new Date().toISOString(),
        });
        setLocalAgreed(true);
        Alert.alert('已离线保存', '授权记录已加入同步队列，联网后可在“离线同步”提交。');
      } else {
        Alert.alert('提交失败', errorMessage(err));
      }
    } finally {
      setAgreeing(false);
    }
  };

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在加载协议" />
      </Screen>
    );
  }

  if (!legal) {
    return (
      <Screen>
        <Empty title="无法加载协议" hint={error ?? '请稍后重试'} />
        <Button title="重新加载" variant="secondary" onPress={() => void load()} />
      </Screen>
    );
  }

  const agreed = !!consent?.agreed || localAgreed;

  return (
    <Screen>
      <Card style={styles.statusCard}>
        <Row style={styles.between}>
          <View style={styles.titleBlock}>
            <Text style={styles.title}>当前协议版本</Text>
            <Text style={styles.version}>{legal.version}</Text>
          </View>
          <Pill
            label={localAgreed ? '待同步' : agreed ? '已同意' : '未同意'}
            tone={localAgreed ? 'amber' : agreed ? 'green' : 'red'}
          />
        </Row>
        <KeyValue label="发布日期" value={formatDateTime(legal.published_at)} />
        <KeyValue
          label="授权范围"
          value={SCOPE.map((item) => scopeLabels[item] ?? item).join('、')}
        />
        {consent?.record ? (
          <KeyValue
            label="上次同意"
            value={`${consent.record.version} · ${formatDateTime(consent.record.agreedAt)}`}
          />
        ) : null}
      </Card>

      {localAgreed ? (
        <Note tone="amber">离线授权记录尚未提交，联网后可在“离线同步”页面立即同步。</Note>
      ) : null}

      {agreed ? (
        <Note>你已同意当前版本协议，可在下方查看完整内容。</Note>
      ) : (
        <>
          <Note tone="amber">
            为保障呼救时的定位、健康信息与联系人通知能力，需要你确认授权范围。
          </Note>
          <Button
            title="同意当前版本"
            onPress={() => void agree()}
            loading={agreeing}
            disabled={agreeing}
          />
        </>
      )}

      <SectionTitle title="协议正文" />
      <Card>
        <Text style={styles.body}>{legal.body}</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusCard: { gap: spacing.sm },
  between: { justifyContent: 'space-between', gap: spacing.md },
  titleBlock: { flex: 1, gap: 2 },
  title: { color: colors.muted, fontSize: fontSize.small },
  version: { color: colors.text, fontSize: fontSize.h2, fontWeight: '800' },
  body: { color: colors.text, fontSize: fontSize.small, lineHeight: 22 },
});
