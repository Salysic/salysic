import { Tabs } from 'expo-router';
import { TabBar } from '../../components/TabBar';
import { palette } from '../../theme';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { display: 'none' },
        sceneStyle: { backgroundColor: palette.bg }
      }}
    >
      <Tabs.Screen name="index" options={{ title: '首页' }} />
      <Tabs.Screen name="map" options={{ title: '地图' }} />
      <Tabs.Screen name="fleet" options={{ title: '车队' }} />
      <Tabs.Screen name="learn" options={{ title: '学习' }} />
      <Tabs.Screen name="profile" options={{ title: '我的' }} />
    </Tabs>
  );
}
