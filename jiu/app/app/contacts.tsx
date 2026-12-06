import React, { useCallback, useState } from 'react';
import { Alert, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { AppText, Avatar, Btn, Card, Confirm, Empty, Field, IconBtn, Loading, Pill, Screen, Sheet, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { colors } from '../theme';

type Contact = { id: string; name: string; phone: string; relation?: string };
type Form = { id: string; name: string; phone: string; relation: string };

const EMPTY_FORM: Form = { id: '', name: '', phone: '', relation: '' };

const errText = (err: unknown) => (err instanceof Error ? err.message : '');

export default function ContactsScreen() {
  const [items, setItems] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [sheet, setSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<Contact | null>(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    const res = await api<{ items: Contact[] }>('/contacts').catch(() => ({ items: [] as Contact[] }));
    setItems(res.items || []);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setSheet(true);
  };

  const openEdit = (c: Contact) => {
    setForm({ id: c.id, name: c.name, phone: c.phone, relation: c.relation || '' });
    setSheet(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      Alert.alert('请填写完整', '需要姓名与电话');
      return;
    }
    setSaving(true);
    try {
      const body = { name: form.name, phone: form.phone, relation: form.relation };
      if (form.id) await api(`/contacts/${form.id}`, { method: 'PUT', body });
      else await api('/contacts', { method: 'POST', body });
      setSheet(false);
      setForm(EMPTY_FORM);
      await load();
    } catch (err) {
      Alert.alert('保存失败', errText(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!pending) return;
    setRemoving(true);
    try {
      await api(`/contacts/${pending.id}`, { method: 'DELETE' });
      setPending(null);
      await load();
    } catch (err) {
      Alert.alert('删除失败', errText(err));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
      }
    >
      <TopBar
        title="紧急联系人"
        subtitle="呼救时同步通知并支持一键拨号"
        right={<Pill icon="add" label="添加" tone="red" onPress={openAdd} />}
      />

      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty
          icon="people-outline"
          title="还没有紧急联系人"
          desc="添加家人或朋友，紧急呼救时可快速联系"
          action={<Btn small label="添加联系人" icon="add" onPress={openAdd} />}
        />
      ) : (
        items.map((c) => (
          <Card key={c.id} style={s.card}>
            <View style={s.row}>
              <Avatar name={c.name} size={44} />
              <View style={{ flex: 1 }}>
                <AppText style={s.name}>{c.name}</AppText>
                <AppText style={s.meta}>
                  {c.relation || '联系人'} · {c.phone}
                </AppText>
              </View>
              <IconBtn
                icon="call"
                size={34}
                bg="#F6F7F9"
                color={colors.teal}
                onPress={() => {
                  Linking.openURL(`tel:${c.phone}`).catch(() => {});
                }}
              />
              <IconBtn icon="create-outline" size={34} bg="#F6F7F9" color={colors.sub} onPress={() => openEdit(c)} />
              <IconBtn icon="trash-outline" size={34} bg="#F6F7F9" color={colors.primary} onPress={() => setPending(c)} />
            </View>
          </Card>
        ))
      )}

      <Sheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title={form.id ? '编辑联系人' : '添加联系人'}
        footer={
          <View style={s.sheetFooter}>
            <Btn label="取消" variant="ghost" onPress={() => setSheet(false)} style={{ flex: 1 }} />
            <Btn label={form.id ? '保存修改' : '添加联系人'} onPress={save} loading={saving} style={{ flex: 2 }} />
          </View>
        }
      >
        <Field
          label="姓名"
          placeholder="联系人姓名"
          value={form.name}
          onChangeText={(v) => setForm({ ...form, name: v })}
        />
        <Field
          label="手机号"
          placeholder="用于紧急联系"
          keyboardType="phone-pad"
          value={form.phone}
          onChangeText={(v) => setForm({ ...form, phone: v })}
        />
        <Field
          label="关系"
          placeholder="如：父亲、配偶、邻居"
          value={form.relation}
          onChangeText={(v) => setForm({ ...form, relation: v })}
        />
      </Sheet>

      <Confirm
        visible={!!pending}
        title="删除联系人"
        message={pending ? `确定删除 ${pending.name}？` : undefined}
        confirmLabel="删除"
        cancelLabel="取消"
        danger
        loading={removing}
        onConfirm={remove}
        onCancel={() => setPending(null)}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontSize: 14.5, fontWeight: '800' },
  meta: { fontSize: 11, color: colors.faint, marginTop: 3 },
  sheetFooter: { flexDirection: 'row', gap: 9, marginTop: 12 },
});
