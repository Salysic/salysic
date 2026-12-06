import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors } from '../theme';

const TABS = [
  { name: 'index', label: '首页', icon: 'home', iconOff: 'home-outline' },
  { name: 'map', label: '守护地图', icon: 'map', iconOff: 'map-outline' },
  { name: 'ambulance', label: '急救车', icon: 'car', iconOff: 'car-outline' },
  { name: 'learn', label: '学习', icon: 'book', iconOff: 'book-outline' },
  { name: 'profile', label: '我的', icon: 'person', iconOff: 'person-outline' },
] as const;

export function BrandTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const active = state?.routes?.[state.index]?.name;

  const go = (name: string) => {
    const nav: any = navigation;
    if (nav && typeof nav.navigate === 'function') {
      nav.navigate(name);
    } else {
      router.replace(name === 'index' ? '/(tabs)' : (`/(tabs)/${name}` as any));
    }
  };

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.barOuter}>
        <View style={styles.bar}>
          {TABS.map((tab) => {
            const focused = active === tab.name;
            return (
              <Pressable key={tab.name} onPress={() => !focused && go(tab.name)} style={styles.tab}>
                <Ionicons
                  name={focused ? tab.icon : tab.iconOff}
                  size={20}
                  color={focused ? colors.primary : '#A6AEB4'}
                />
                <Text style={[styles.tabLabel, focused && { color: colors.primary, fontWeight: '700' }]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barOuter: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 9,
    paddingBottom: 4,
    paddingHorizontal: 6,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  tabLabel: { fontSize: 10, color: '#A6AEB4', fontWeight: '500' },
});
