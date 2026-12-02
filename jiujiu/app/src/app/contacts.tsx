import { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { api, errorMessage, type Contact } from '../api/client';
import {
  Button,
  Card,
  Empty,
  Field,
  Loading,
  Note,
  Pill,
  Row,
  Screen,
  SectionTitle,
} from '../components/UI';
import { colors, fontSize, spacing } from '../theme';

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const result = await api.contacts();
      setContacts(result.items);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async () => {
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    if (!trimmedName) {
      Alert.alert('请检查输入', '请填写联系人姓名');
      return;
    }
    if (!/^\d{7,15}$/.test(trimmedPhone)) {
      Alert.alert('请检查输入', '请输入正确的电话号码');
      return;
    }
    setSubmitting(true);
    try {
      await api.addContact({
        name: trimmedName,
        phone: trimmedPhone,
        relation: relation.trim(),
      });
      setName('');
      setPhone('');
      setRelation('');
      setShowForm(false);
      await load();
      Alert.alert('已添加', '紧急联系人已保存，呼救时将收到通知。');
    } catch (err) {
      Alert.alert('添加失败', errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Screen scroll={false}>
        <Loading label="正在加载联系人" />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(true)}>
      <Note>紧急联系人会在你发起呼救时收到通知，请确保电话准确且对方知情。</Note>

      {error ? <Note tone="red">{error}</Note> : null}

      <SectionTitle
        title={`紧急联系人 · ${contacts.length}`}
        right={
          <Button
            title={showForm ? '收起表单' : '添加联系人'}
            variant="secondary"
            size="sm"
            onPress={() => setShowForm((value) => !value)}
          />
        }
      />

      {showForm ? (
        <Card style={styles.formCard}>
          <Field label="姓名" value={name} onChangeText={setName} placeholder="联系人姓名" />
          <Field
            label="电话"
            value={phone}
            onChangeText={setPhone}
            placeholder="联系人电话"
            keyboardType="phone-pad"
            maxLength={15}
          />
          <Field
            label="关系"
            value={relation}
            onChangeText={setRelation}
            placeholder="例如 父亲、邻居"
          />
          <Button
            title="保存联系人"
            onPress={() => void submit()}
            loading={submitting}
            disabled={submitting}
          />
        </Card>
      ) : null}

      {contacts.length === 0 ? (
        <Empty title="暂无紧急联系人" hint="建议至少添加一位家属或邻居。" />
      ) : (
        contacts.map((contact) => (
          <Card key={contact.id} style={styles.contactCard}>
            <Row style={styles.between}>
              <View style={styles.nameBlock}>
                <Text style={styles.name}>{contact.name}</Text>
                <Text style={styles.phone}>{contact.phone}</Text>
              </View>
              <View style={styles.pillBlock}>
                {contact.relation ? <Pill label={contact.relation} tone="blue" /> : null}
                {contact.notify ? <Pill label="呼救时通知" tone="green" /> : null}
              </View>
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  formCard: { gap: spacing.md },
  contactCard: { gap: spacing.sm },
  between: { justifyContent: 'space-between', gap: spacing.md },
  nameBlock: { flex: 1, gap: 2 },
  name: { color: colors.text, fontSize: fontSize.body, fontWeight: '700' },
  phone: { color: colors.muted, fontSize: fontSize.small },
  pillBlock: { alignItems: 'flex-end', gap: spacing.xs },
});
