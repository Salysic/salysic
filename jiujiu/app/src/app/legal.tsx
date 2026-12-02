import React, { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../auth/AuthContext';
import { api, showApiError, ApiError } from '../api/client';
import { Screen, Card, Txt, Button, Badge, Spinner } from '../components/UI';
import { palette, spacing } from '../theme';
import { formatDateTime } from '../format';

const DEFAULT_SCOPE = ['location', 'health', 'contacts'];

export default function Legal() {
  const { care } = useAuth();
  const [legal, setLegal] = useState<{ version: string; published_at: string; body: string } | null>(null);
  const [consent, setConsent] = useState<{ currentVersion: string | null; agreed: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [l, c] = await Promise.all([api.legalCurrent(), api.consentGet()]);
      setLegal(l);
      setConsent(c);
    } catch (e) {
      showApiError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const accept = async () => {
    if (!legal) return;
    setAccepting(true);
    try {
      await api.consentAccept(legal.version, DEFAULT_SCOPE);
      Alert.alert('已同意', '感谢授权，现在可以正常使用全部功能。');
      router.replace('/(tabs)');
    } catch (e) {
      if (e instanceof ApiError && e.code === 'LEGAL_VERSION_MISMATCH') {
        Alert.alert('版本已更新', '协议有新版本，正在刷新，请重新阅读。');
        await load();
      } else {
        showApiError(e);
      }
    } finally {
      setAccepting(false);
    }
  };

  if (loading || !legal) {
    return (
      <Screen care={care}>
        <Spinner label="加载协议…" />
      </Screen>
    );
  }

  const agreed = consent?.agreed;

  return (
    <Screen care={care}>
      <Card>
        <Txt variant="h2">协议与授权</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          版本 {legal.version} · 发布于 {formatDateTime(legal.published_at)}
        </Txt>
        {agreed ? (
          <Badge label="已同意当前版本" tone="success" />
        ) : (
          <Badge label="待同意" tone="warning" />
        )}
      </Card>

      <Card>
        <Txt variant="body" style={{ lineHeight: 22 }}>
          {legal.body}
        </Txt>
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
          授权范围
        </Txt>
        {['location:位置信息（呼救定位）', 'health:健康档案（救援参考）', 'contacts:紧急联系人（同步通知）'].map((s) => (
          <Txt variant="caption" key={s} style={{ color: palette.muted, marginBottom: spacing.xs }}>
            ✓ {s}
          </Txt>
        ))}
      </Card>

      {!agreed && (
        <Button title={accepting ? '提交中…' : '我已阅读并同意'} onPress={accept} loading={accepting} style={{ marginTop: spacing.md }} />
      )}
      {agreed && (
        <Button title="返回首页" variant="outline" onPress={() => router.replace('/(tabs)')} style={{ marginTop: spacing.md }} />
      )}
    </Screen>
  );
}
