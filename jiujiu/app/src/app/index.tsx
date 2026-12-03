import { Redirect } from 'expo-router';
import { View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { Spinner } from '../components/UI';

export default function Index() {
  const { user, loading } = useAuth();
  if (loading) {
    return <View style={{ flex: 1, justifyContent: 'center' }}><Spinner label="正在加载…" /></View>;
  }
  return <Redirect href={user ? '/(tabs)' : '/(auth)/login'} />;
}
