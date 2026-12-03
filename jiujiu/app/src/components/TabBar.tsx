import React from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, radius, shadow } from '../theme';
import { Icon, IconName } from './Icons';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: '首页', icon: 'home' },
  map: { label: '地图', icon: 'pin' },
  fleet: { label: '车队', icon: 'van' },
  learn: { label: '学习', icon: 'book' },
  profile: { label: '我的', icon: 'user' }
};

export function TabBar(props: any) {
  const { state, navigation, navigateToTab } = props;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const barWidth = Math.min(width - 32, 500);
  const go = (route: { key: string; name: string }) => {
    if (typeof navigateToTab === 'function') navigateToTab(route.key);
    else if (navigation) navigation.navigate(route.name);
  };
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingBottom: Math.max(insets.bottom, 12) }}>
      <View
        style={{
          width: barWidth,
          height: 66,
          borderRadius: radius.pill,
          backgroundColor: palette.night,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 6,
          ...shadow.float
        }}
      >
        {state.routes.map((route: { key: string; name: string }, index: number) => {
          const meta = TABS[route.name] || { label: route.name, icon: 'home' as IconName };
          const focused = state.index === index;
          return (
            <Pressable
              key={route.key}
              onPress={() => { if (!focused) go(route); }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: focused ? 12 : 8,
                  height: 42,
                  borderRadius: radius.pill,
                  backgroundColor: focused ? palette.nightSoft : 'transparent'
                }}
              >
                <Icon name={meta.icon} size={20} color={focused ? '#F5F2EA' : '#A2B7B1'} />
                {focused && (
                  <Text style={{ marginLeft: 6, color: '#F5F2EA', fontSize: 12, fontWeight: '700', letterSpacing: 0.3 }}>
                    {meta.label}
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
