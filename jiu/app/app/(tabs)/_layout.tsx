import React from 'react';
import { Tabs } from 'expo-router';
import { BrandTabBar } from '../../components/BrandTabBar';
import { colors } from '../../theme';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <BrandTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: '首页' }} />
      <Tabs.Screen name="map" options={{ title: '守护地图' }} />
      <Tabs.Screen name="ambulance" options={{ title: '急救车' }} />
      <Tabs.Screen name="learn" options={{ title: '学习' }} />
      <Tabs.Screen name="profile" options={{ title: '我的' }} />
    </Tabs>
  );
}
