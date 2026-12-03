import React, { useEffect, useState } from 'react';
import { View, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../auth/AuthContext';
import { api, showApiError, PlaceOption, RescuerApplication } from '../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Spinner, Field, Chip } from '../components/UI';
import { palette, spacing } from '../theme';
import { formatDateTime } from '../format';

const CERT_TYPES = ['红十字救护员证', '护士执业证', '医师执业证', '急救培训证明', '其他'];

export default function RescuerApply() {
  const { user, care, refresh } = useAuth();
  const [app, setApp] = useState<RescuerApplication | null>(null);
  const [certified, setCertified] = useState(false);
  const [certVol, setCertVol] = useState<{ place: string; level: string; certs: string[]; certifiedAt: string | null } | null>(null);
  const [places, setPlaces] = useState<PlaceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    realName: user?.name || '',
    phone: user?.phone || '',
    placeId: '',
    certType: CERT_TYPES[0],
    certNo: '',
    certIssuer: ''
  });
  const [image, setImage] = useState<string>('');

  const load = async () => {
    try {
      const [a, p] = await Promise.all([api.rescuerApplication(), api.places()]);
      setApp(a.application);
      setCertified(a.certified);
      setCertVol(a.volunteer);
      setPlaces(p.items.filter((x) => x.level >= 4));
      setForm((f) => ({
        ...f,
        placeId: f.placeId || a.application?.placeId || (p.items.find((x) => x.level >= 4)?.id || '')
      }));
    } catch (e) {
      showApiError(e, '加载认证信息失败');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.45,
        base64: true,
        allowsEditing: false
      });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const asset = res.assets[0];
      if (!asset.base64) { Alert.alert('提示', '未能读取图片数据，请重试'); return; }
      const mime = asset.mimeType || 'image/jpeg';
      const dataUrl = `data:${mime};base64,${asset.base64}`;
      if (dataUrl.length > 900000) {
        Alert.alert('图片过大', '请选择更小的证件照片（建议小于 600KB）');
        return;
      }
      setImage(dataUrl);
    } catch (e) {
      showApiError(e, '选择图片失败');
    }
  };

  const submit = async () => {
    if (!form.realName.trim() || !form.phone.trim() || !form.certNo.trim()) {
      Alert.alert('信息不完整', '请填写姓名、手机号与证件编号');
      return;
    }
    if (!form.placeId) { Alert.alert('请选择辖区'); return; }
    setBusy(true);
    try {
      const created = await api.rescuerApply({ ...form, certImage: image || undefined });
      setApp(created);
      setImage('');
      refresh();
      Alert.alert('提交成功', '认证申请已提交，审核结果将通过通知告知。');
    } catch (e) {
      showApiError(e, '提交失败');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Screen care={care}><Spinner label="加载认证信息…" /></Screen>;

  if (app && app.status === 'pending' && !certified) {
    return (
      <Screen care={care}>
        <Card>
          <Row>
            <Txt variant="h2">认证审核中</Txt>
            <Badge label="待审核" tone="warning" />
          </Row>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
            认证状态：待审核
          </Txt>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
            提交时间：{formatDateTime(app.createdAt)}
          </Txt>
          <Info app={app} />
          <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.md }}>
            审核结果会通过站内通知与系统推送告知，请耐心等待。
          </Txt>
        </Card>
      </Screen>
    );
  }

  if (certified || (app && app.status === 'approved')) {
    return (
      <Screen care={care}>
        <Card style={{ backgroundColor: palette.successSoft }}>
          <Row>
            <Txt variant="h2" style={{ color: palette.success }}>已认证</Txt>
            <Badge label="已认证" tone="success" />
          </Row>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
            认证状态：已认证
          </Txt>
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
            你已具备辖区救护员资质，可在「志愿者中心」开启值守并接收附近求救信息。
          </Txt>
        </Card>
        <Card>
          <Txt variant="bold" style={{ marginBottom: spacing.sm }}>认证信息</Txt>
          {app && app.status === 'approved' ? <Info app={app} /> : certVol ? (
            <View>
              <Line label="所属辖区" value={certVol.place || '—'} />
              <Line label="救护员等级" value={certVol.level || '—'} />
              <Line label="认证资质" value={certVol.certs.filter((c) => c !== '待审核').join('、') || '—'} />
              <Line label="认证时间" value={certVol.certifiedAt ? formatDateTime(certVol.certifiedAt) : '—'} />
            </View>
          ) : null}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen care={care}>
      <Card style={{ backgroundColor: palette.warningSoft }}>
        <Txt variant="bold" style={{ color: palette.warning }}>救护员认证</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          提交真实证件信息，审核通过后可参与辖区急救响应。请确保资料真实有效。
        </Txt>
      </Card>

      {app && app.status === 'rejected' && (
        <Card style={{ backgroundColor: palette.dangerSoft }}>
          <Txt variant="bold" style={{ color: palette.danger }}>上次申请未通过</Txt>
          {!!app.reviewNote && (
            <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>原因：{app.reviewNote}</Txt>
          )}
          <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>可修改资料后重新提交。</Txt>
        </Card>
      )}

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>基本信息</Txt>
        <Field label="真实姓名" value={form.realName} onChangeText={(v) => setForm({ ...form, realName: v })} placeholder="请输入真实姓名" />
        <Field label="手机号" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} placeholder="用于审核联系" keyboardType="phone-pad" />
        <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>所属辖区</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.xs }}>
          {places.map((p) => (
            <Chip key={p.id} label={p.name} active={form.placeId === p.id} onPress={() => setForm({ ...form, placeId: p.id })} />
          ))}
        </View>
      </Card>

      <Card>
        <Txt variant="bold" style={{ marginBottom: spacing.sm }}>证件信息</Txt>
        <Txt variant="caption" style={{ color: palette.muted, marginBottom: spacing.xs }}>证件类型</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm }}>
          {CERT_TYPES.map((t) => (
            <Chip key={t} label={t} active={form.certType === t} onPress={() => setForm({ ...form, certType: t })} />
          ))}
        </View>
        <Field label="证件编号" value={form.certNo} onChangeText={(v) => setForm({ ...form, certNo: v })} placeholder="请输入证件编号" />
        <Field label="发证机构" value={form.certIssuer} onChangeText={(v) => setForm({ ...form, certIssuer: v })} placeholder="如：石家庄市红十字会" />

        <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>证件照片（可选）</Txt>
        {image ? (
          <View style={{ marginTop: spacing.sm }}>
            <Image source={{ uri: image }} style={{ width: '100%', height: 170, borderRadius: 10 }} resizeMode="cover" />
            <Button title="重新选择" variant="outline" style={{ marginTop: spacing.sm }} onPress={pickImage} />
          </View>
        ) : (
          <Button title="上传证件照片" variant="outline" style={{ marginTop: spacing.sm }} onPress={pickImage} />
        )}
      </Card>

      <Card>
        <Button title="提交认证申请" loading={busy} onPress={submit} />
        <Txt variant="caption" style={{ color: palette.muted, marginTop: spacing.sm }}>
          平台仅将证件信息用于资质审核，审核通过后自动纳入辖区救护员调度。
        </Txt>
      </Card>
    </Screen>
  );
}

function Info({ app }: { app: RescuerApplication }) {
  return (
    <View style={{ marginTop: spacing.sm }}>
      <Line label="姓名" value={app.realName} />
      <Line label="手机号" value={app.phone || '—'} />
      <Line label="辖区" value={app.place} />
      <Line label="证件类型" value={app.certType || '—'} />
      <Line label="证件编号" value={app.certNo || '—'} />
      <Line label="发证机构" value={app.certIssuer || '—'} />
      {!!app.reviewedAt && <Line label="审核时间" value={formatDateTime(app.reviewedAt)} />}
      {!!app.reviewNote && <Line label="审核意见" value={app.reviewNote} />}
    </View>
  );
}
function Line({ label, value }: { label: string; value: string }) {
  return (
    <Row style={{ paddingVertical: 4 }}>
      <Txt variant="caption" style={{ color: palette.muted, width: 84 }}>{label}</Txt>
      <Txt variant="body" style={{ flex: 1 }}>{value}</Txt>
    </Row>
  );
}
