// 系统通知与推送 token 注册。
// 开发构建（EAS/dev build）可收到远程推送；Expo Go 受平台限制可能拿不到 token，此时站内通知仍然可用。
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { api } from './api/client';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false
    })
  });
}

let registeredFor: string | null = null;

export async function registerPushToken(force = false): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) return null;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('emergency', {
        name: '紧急告警', importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250], lightColor: '#E64332', sound: 'default'
      });
      await Notifications.setNotificationChannelAsync('default', {
        name: '普通通知', importance: Notifications.AndroidImportance.DEFAULT
      });
    }
    const current = await Notifications.getPermissionsAsync();
    let granted = current.granted;
    if (!granted) {
      const asked = await Notifications.requestPermissionsAsync();
      granted = asked.granted;
    }
    if (!granted) return null;

    const projectId =
      (Constants as any)?.expoConfig?.extra?.eas?.projectId ||
      (Constants as any)?.easConfig?.projectId;
    if (!projectId) return null;
    if (!force && registeredFor === projectId) return null;

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    if (!token) return null;
    await api.registerPushToken(token, Platform.OS);
    registeredFor = projectId;
    return token;
  } catch {
    // Expo Go / 无推送凭证时静默降级为站内通知
    return null;
  }
}
