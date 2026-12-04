import React from 'react';
import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { BrandMark } from '@/components/BrandLogo';
import { colors } from '@/theme';

export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ title: '页面不存在' }} />
      <View style={styles.container}>
        <BrandMark size={72} />
        <Text style={styles.code}>404</Text>
        <Text style={styles.title}>页面走丢了</Text>
        <Text style={styles.desc}>但守护不会缺席，返回首页继续使用智护方舟。</Text>
        <Link href="/" style={styles.link}>返回首页</Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', padding: 30 },
  code: { fontSize: 44, fontWeight: '900', color: colors.primary, marginTop: 18 },
  title: { fontSize: 19, fontWeight: '900', marginTop: 6 },
  desc: { fontSize: 12.5, color: colors.faint, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  link: { marginTop: 20, color: colors.primary, fontWeight: '800', fontSize: 14 }
});
