import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadow } from '@/theme';

const items = [
  { name: 'index', label: '首页', icon: 'home', iconOff: 'home-outline' },
  { name: 'map', label: '守护地图', icon: 'map', iconOff: 'map-outline' },
  { name: 'learn', label: '学习', icon: 'book', iconOff: 'book-outline' },
  { name: 'profile', label: '我的', icon: 'person', iconOff: 'person-outline' }
];

export function BrandTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const active = state.routes[state.index]?.name;

  const render = (name: string) => {
    const item = items.find((i) => i.name === name)!;
    const isActive = active === name;
    const onPress = () => {
      const route = state.routes.find((r: any) => r.name === name);
      const event = navigation.emit({ type: 'tabPress', target: route?.key, canPreventDefault: true });
      if (!isActive && !event.defaultPrevented) navigation.navigate(name);
    };
    return (
      <Pressable key={name} onPress={onPress} style={styles.tab}>
        <Ionicons name={(isActive ? item.icon : item.iconOff) as any} size={21} color={isActive ? colors.primary : '#9AA1AC'} />
        <Text style={[styles.tabLabel, isActive && { color: colors.primary, fontWeight: '800' }]}>{item.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.barOuter}>
        <View style={styles.bar}>
          {render('index')}
          {render('map')}
          <View style={{ width: 72 }} />
          {render('learn')}
          {render('profile')}
        </View>
        <Pressable onPress={() => router.push('/sos')} style={({ pressed }) => [styles.sos, { opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
          <LinearGradient colors={['#E11B36', '#A80D26']} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.sosInner}>
            <Ionicons name="call" size={23} color="#fff" />
            <Text style={styles.sosText}>呼救</Text>
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barOuter: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  bar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.98)',
    borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 9, paddingBottom: 7, paddingHorizontal: 4,
    ...shadow.card
  },
  tab: { flex: 1, alignItems: 'center', gap: 3 },
  tabLabel: { fontSize: 10, color: '#9AA1AC', fontWeight: '600' },
  sos: { position: 'absolute', top: -24, alignSelf: 'center', width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff', padding: 4, ...shadow.float },
  sosInner: { flex: 1, borderRadius: 28, alignItems: 'center', justifyContent: 'center', gap: 1 },
  sosText: { color: '#fff', fontSize: 10.5, fontWeight: '900', letterSpacing: 1 }
});
