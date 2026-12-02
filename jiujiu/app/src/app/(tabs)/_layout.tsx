import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { palette } from '../../theme';

function TabIcon({ label, focused }: { label: string; focused: boolean }) {
  return <Text style={{ fontSize: 18, opacity: focused ? 1 : 0.55 }}>{label}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.muted,
        tabBarStyle: { backgroundColor: '#fff', borderTopColor: palette.border, height: 58, paddingBottom: 8, paddingTop: 6 }
      }}
    >
      <Tabs.Screen name="index" options={{ title: '首页', tabBarIcon: ({ focused }) => <TabIcon label="🆘" focused={focused} /> }} />
      <Tabs.Screen name="map" options={{ title: '地图', tabBarIcon: ({ focused }) => <TabIcon label="🗺️" focused={focused} /> }} />
      <Tabs.Screen name="fleet" options={{ title: '车队', tabBarIcon: ({ focused }) => <TabIcon label="🚑" focused={focused} /> }} />
      <Tabs.Screen name="learn" options={{ title: '学习', tabBarIcon: ({ focused }) => <TabIcon label="📚" focused={focused} /> }} />
      <Tabs.Screen name="profile" options={{ title: '我的', tabBarIcon: ({ focused }) => <TabIcon label="👤" focused={focused} /> }} />
    </Tabs>
  );
}
