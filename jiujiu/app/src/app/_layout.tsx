import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from '../auth/AuthContext';
import { colors, fontSize } from '../theme';

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontSize: fontSize.h3, fontWeight: '600' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="incident/[id]" options={{ title: '急救事件' }} />
        <Stack.Screen name="volunteer" options={{ title: '志愿者中心' }} />
        <Stack.Screen name="aed/[id]" options={{ title: 'AED 详情' }} />
        <Stack.Screen name="health" options={{ title: '健康档案' }} />
        <Stack.Screen name="contacts" options={{ title: '紧急联系人' }} />
        <Stack.Screen name="legal" options={{ title: '用户协议与授权' }} />
        <Stack.Screen name="sync" options={{ title: '离线同步' }} />
        <Stack.Screen name="guide/[id]" options={{ title: '急救指导' }} />
      </Stack>
    </AuthProvider>
  );
}
