import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../auth/AuthContext';
import { palette } from '../theme';

const header = {
  headerStyle: { backgroundColor: palette.bg },
  headerTitleStyle: { color: palette.ink, fontSize: 17, fontWeight: '800' as const },
  headerTintColor: palette.ink,
  headerShadowVisible: false
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg }, ...header }}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="incident/[id]" options={{ headerShown: true, title: '事件详情' }} />
          <Stack.Screen name="aed/[id]" options={{ headerShown: true, title: 'AED 详情' }} />
          <Stack.Screen name="guide/[id]" options={{ headerShown: true, title: '急救指导' }} />
          <Stack.Screen name="volunteer" options={{ headerShown: true, title: '志愿者中心' }} />
          <Stack.Screen name="health" options={{ headerShown: true, title: '健康档案' }} />
          <Stack.Screen name="contacts" options={{ headerShown: true, title: '紧急联系人' }} />
          <Stack.Screen name="legal" options={{ headerShown: true, title: '协议与授权' }} />
          <Stack.Screen name="sync" options={{ headerShown: true, title: '同步中心' }} />
          <Stack.Screen name="notifications" options={{ headerShown: true, title: '通知中心' }} />
          <Stack.Screen name="training" options={{ headerShown: true, title: '培训报名' }} />
          <Stack.Screen name="assistant" options={{ headerShown: true, title: '急救助手' }} />
          <Stack.Screen name="quiz" options={{ headerShown: true, title: '急救考核' }} />
          <Stack.Screen name="rescuer-apply" options={{ headerShown: true, title: '救护员认证' }} />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
