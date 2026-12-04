import React, { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Screen, AppText, Btn, Card, Empty, Field, Loading, TopBar } from '@/components/ui';
import { api } from '@/lib/api';
import { colors } from '@/theme';

type Contact = { id: string; name: string; phone: string; relation?: string };

export default function Contacts() {
  const [items, setItems] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ id: '', name: '', phone: '', relation: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const d = await api<{ items: Contact[] }>('/contacts').catch(() => ({ items: [] }));
    setItems(d.items || []); setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const save = async () => {
    if (!form.name.trim() || !form.phone.trim()) { Alert.alert('请填写完整', '需要姓名与电话'); return; }
    setSaving(true);
    try {
      if (form.id) await api(`/contacts/${form.id}`, { method: 'PUT', body: { name: form.name, phone: form.phone, relation: form.relation } });
      else await api('/contacts', { method: 'POST', body: { name: form.name, phone: form.phone, relation: form.relation } });
      setForm({ id: '', name: '', phone: '', relation: '' });
      await load();
    } catch (e: any) { Alert.alert('保存失败', e?.message || ''); }
    finally { setSaving(false); }
  };

  const remove = (c: Contact) => {
    Alert.alert('删除联系人', `确定删除 ${c.name}？`, [
      { text: '取消', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: async () => { await api(`/contacts/${c.id}`, { method: 'DELETE' }).catch(() => { }); await load(); } }
    ]);
  };

  return (
    <Screen>
      <TopBar title="紧急联系人" subtitle="呼救时同步通知并支持一键拨号" />
      {loading ? <Loading /> : (
        <>
          {items.length === 0 ? <Empty icon="people-outline" title="还没有紧急联系人" desc="添加家人或朋友，紧急呼救时可快速联系" /> : items.map((c) => (
            <Card key={c.id} style={{ marginBottom: 9 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={styles.avatar}><Text style={{ color: colors.primary, fontWeight: '900', fontSize: 16 }}>{c.name.slice(0, 1)}</Text></View>
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontSize: 14.5, fontWeight: '900' }}>{c.name}</AppText>
                  <AppText style={{ fontSize: 11, color: colors.faint, marginTop: 3 }}>{c.relation || '联系人'} · {c.phone}</AppText>
                </View>
                <Pressable onPress={() => Linking.openURL(`tel:${c.phone}`).catch(() => { })} style={styles.iconBtn}>
                  <Ionicons name="call" size={17} color={colors.teal} />
                </Pressable>
                <Pressable onPress={() => setForm({ id: c.id, name: c.name, phone: c.phone, relation: c.relation || '' })} style={styles.iconBtn}>
                  <Ionicons name="create-outline" size={17} color={colors.sub} />
                </Pressable>
                <Pressable onPress={() => remove(c)} style={styles.iconBtn}>
                  <Ionicons name="trash-outline" size={17} color={colors.primary} />
                </Pressable>
              </View>
            </Card>
          ))}

          <Card style={{ marginTop: 14 }}>
            <Text style={{ fontSize: 14.5, fontWeight: '900', marginBottom: 12 }}>{form.id ? '编辑联系人' : '添加联系人'}</Text>
            <Field label="姓名" placeholder="联系人姓名" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
            <Field label="手机号" placeholder="用于紧急联系" keyboardType="phone-pad" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} />
            <Field label="关系" placeholder="如：父亲、配偶、邻居" value={form.relation} onChangeText={(v) => setForm({ ...form, relation: v })} />
            <View style={{ flexDirection: 'row', gap: 9 }}>
              {!!form.id && <Btn label="取消" variant="ghost" onPress={() => setForm({ id: '', name: '', phone: '', relation: '' })} style={{ flex: 1 }} />}
              <Btn label={form.id ? '保存修改' : '添加联系人'} onPress={save} loading={saving} style={{ flex: 2 }} />
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#F6F7F9', alignItems: 'center', justifyContent: 'center' }
});
