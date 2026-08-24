import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import "../../global.css";
import { AuthProvider } from '@/context/AuthContext';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </AuthProvider>
  );
}
