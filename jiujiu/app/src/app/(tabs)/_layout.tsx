import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { ActivityIndicator, StyleSheet, View, type ColorValue } from 'react-native';

import { useAuth } from '../../auth/AuthContext';
import { careScale, colors, fontSize } from '../../theme';

function TabDot({ color, focused }: { color: ColorValue; focused: boolean }) {
  return (
    <View
      style={[
        styles.dot,
        {
          backgroundColor: color ?? colors.muted,
          width: focused ? 18 : 6,
          opacity: focused ? 1 : 0.7,
        },
      ]}
    />
  );
}

export default function TabsLayout() {
  const { token, loading, care } = useAuth();

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.red} />
      </View>
    );
  }

  if (!token) return <Redirect href="/(auth)/login" />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { fontSize: fontSize.h3, fontWeight: '600' },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingTop: 6,
        },
        tabBarActiveTintColor: colors.red,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: {
          fontSize: Math.round(11 * careScale(care)),
          fontWeight: '600',
        },
        tabBarIcon: ({ color, focused }) => <TabDot color={color} focused={focused} />,
      }}
    >
      <Tabs.Screen name="index" options={{ title: '首页', headerShown: false }} />
      <Tabs.Screen name="map" options={{ title: '地图' }} />
      <Tabs.Screen name="fleet" options={{ title: '车队' }} />
      <Tabs.Screen name="learn" options={{ title: '学习' }} />
      <Tabs.Screen name="profile" options={{ title: '我的' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  dot: { height: 6, borderRadius: 3 },
});
