import React, { useCallback, useEffect, useState } from 'react';
import { View, Alert, Pressable } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { api, showApiError, Contact } from '../api/client';
import { Screen, Card, Row, Txt, Button, Badge, Field, Spinner, EmptyState } from '../components/UI';
import { palette, spacing } from '../theme';

const RELATIONS = ['父母', '配偶', '子女', '兄弟姐妹', '朋友', '其他'];

export default function Contacts() {
  const { care } = useAuth();
  const [items, setItems] = useState<Contact[] | null>(null);
  const [editing, setEditing] = useState<Contact | null>(null);
  const [form, setForm] = useState({ name: '', phone: '', relation: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.contactsGet();
      setItems(d.items);
    } catch {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const startAdd = () => {
    setEditing(null);
    setForm({ name: '', phone: '', relation: '' });
  };
  const startEdit = (c: Contact) => {
    setEditing(c);
    setForm({ name: c.name, phone: c.phone, relation: c.relation || '' });
  };

  const save = async () => {
    if (!form.name || !form.phone) {
      Alert.alert('提示', '请填写姓名与电话');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.contactUpdate(editing.id, { name: form.name, phone: form.phone, relation: form.relation });
      } else {
        await api.contactCreate({ name: form.name, phone: form.phone, relation: form.relation });
      }
      setEditing(null);
      await load();
    } catch (e) {
      showApiError(e);
    } finally {
      setSaving(false);
    }
  };

  const remove = (c: Contact) => {
    Alert.alert('删除联系人', `确认删除 ${c.name}？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.contactDelete(c.id);
            await load();
          } catch (e) {
            showApiError(e);
          }
        }
      }
    ]);
  };

  return (
    <Screen care={care}>
      <Card>
        <Row>
          <Txt variant="h2">紧急联系人</Txt>
          <Txt variant="caption" style={{ color: palette.primary }} onPress={startAdd}>
            + 新增
          </Txt>
        </Row>
        <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
          呼救时将同步通知这些联系人
        </Txt>
      </Card>

      {(editing || form.name || form.phone) && (
        <Card>
          <Txt variant="bold" style={{ marginBottom: spacing.sm }}>
            {editing ? '编辑联系人' : '新增联系人'}
          </Txt>
          <Field label="姓名" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} placeholder="姓名" />
          <Field label="电话" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} placeholder="手机号" keyboardType="phone-pad" />
          <Txt variant="caption" style={{ color: palette.muted, marginBottom: spacing.xs }}>
            关系
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {RELATIONS.map((r) => (
              <Pressable
                key={r}
                onPress={() => setForm({ ...form, relation: r })}
                style={{
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.xs,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: form.relation === r ? palette.primary : palette.border,
                  backgroundColor: form.relation === r ? palette.primary : '#fff',
                  marginRight: spacing.sm,
                  marginBottom: spacing.sm
                }}
              >
                <Txt style={{ color: form.relation === r ? '#fff' : palette.text, fontSize: 12, fontWeight: '600' }}>{r}</Txt>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
            <Button title="取消" variant="ghost" style={{ flex: 1, marginRight: spacing.sm }} onPress={() => { setEditing(null); setForm({ name: '', phone: '', relation: '' }); }} />
            <Button title={saving ? '保存中…' : '保存'} style={{ flex: 1 }} onPress={save} loading={saving} />
          </View>
        </Card>
      )}

      {items === null ? (
        <Spinner label="加载中…" />
      ) : items.length === 0 ? (
        <EmptyState title="暂无联系人" hint="点击右上角「+ 新增」添加紧急联系人" />
      ) : (
        items.map((c) => (
          <Card key={c.id}>
            <Row>
              <View style={{ flex: 1 }}>
                <Txt variant="bold">{c.name}</Txt>
                <Txt variant="caption" style={{ color: palette.muted, marginTop: 2 }}>
                  {c.phone} · {c.relation || '未填写关系'}
                </Txt>
              </View>
              <View style={{ flexDirection: 'row' }}>
                <Badge label={c.notify ? '通知' : '免打扰'} tone={c.notify ? 'success' : 'muted'} />
              </View>
            </Row>
            <View style={{ flexDirection: 'row', marginTop: spacing.sm }}>
              <Button title="编辑" variant="outline" style={{ flex: 1, marginRight: spacing.sm }} onPress={() => startEdit(c)} />
              <Button title="删除" variant="danger" style={{ flex: 1 }} onPress={() => remove(c)} />
            </View>
          </Card>
        ))
      )}
    </Screen>
  );
}
