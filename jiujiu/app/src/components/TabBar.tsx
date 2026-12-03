import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette } from '../theme';
import { Icon, IconName } from './Icons';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: '首页', icon: 'home' },
  map: { label: '守护地图', icon: 'pin' },
  fleet: { label: '急救车', icon: 'van' },
  learn: { label: '学习', icon: 'book' },
  profile: { label: '我的', icon: 'user' }
};

export function TabBar(props: any) {
  const { state, navigation, navigateToTab } = props;
  const insets = useSafeAreaInsets();
  const go = (route: { key: string; name: string }) => {
    if (typeof navigateToTab === 'function') navigateToTab(route.key);
    else if (navigation) navigation.navigate(route.name);
  };
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: palette.card,
        borderTopWidth: 1,
        borderTopColor: palette.line,
        paddingBottom: Math.max(insets.bottom, 8),
        paddingTop: 8,
        paddingHorizontal: 4
      }}
    >
      {state.routes.map((route: { key: string; name: string }, index: number) => {
        const meta = TABS[route.name] || { label: route.name, icon: 'home' as IconName };
        const focused = state.index === index;
        return (
          <Pressable
            key={route.key}
            onPress={() => { if (!focused) go(route); }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 }}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
          >
            <Icon name={meta.icon} size={22} color={focused ? palette.primary : '#A8AEBA'} strokeWidth={focused ? 2.1 : 1.7} />
            <Text style={{ marginTop: 4, fontSize: 10.5, fontWeight: focused ? '700' : '500', color: focused ? palette.primary : '#A8AEBA' }}>
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
