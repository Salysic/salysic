import { Stack } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../auth/AuthContext';
import { Txt } from '../components/UI';
import { Icon } from '../components/Icons';
import { palette } from '../theme';

const header = {
  headerStyle: { backgroundColor: palette.bg },
  headerTitleStyle: { color: palette.ink, fontSize: 17, fontWeight: '800' as const },
  headerTintColor: palette.ink,
  headerShadowVisible: false
};

/* 冷启动时先恢复登录态，避免深层链接页面在 token 就绪前发请求导致 401。 */
function AuthGate({ children }: { children: React.ReactNode }) {
  const { loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: palette.bg, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="pulse" size={30} color="#FFFFFF" strokeWidth={2.4} />
        </View>
        <Txt variant="bold" style={{ marginTop: 14, letterSpacing: 1 }}>救在身边</Txt>
        <Txt variant="caption" style={{ marginTop: 4 }}>正在连接急救网络…</Txt>
      </View>
    );
  }
  return <>{children}</>;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <AuthGate>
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
          <Stack.Screen name="devices" options={{ headerShown: true, title: '智能设备' }} />
          <Stack.Screen name="devices/[id]" options={{ headerShown: true, title: '设备详情' }} />
          <Stack.Screen name="quiz" options={{ headerShown: true, title: '急救考核' }} />
          <Stack.Screen name="rescuer-apply" options={{ headerShown: true, title: '救护员认证' }} />
        </Stack>
        </AuthGate>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
