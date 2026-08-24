import { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Redirect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';

export default function AppEntry() {
  const [loading, setLoading] = useState(true);
  const [initialRoute, setInitialRoute] = useState<string | null>(null);

  useEffect(() => {
    async function checkAuth() {
      try {
        const token = await SecureStore.getItemAsync('cargozents_token');
        const userStr = await SecureStore.getItemAsync('cargozents_user');
        
        if (!token || !userStr) {
          setInitialRoute('/(auth)/login');
        } else {
          const user = JSON.parse(userStr);
          // Redirect based on role
          if (user.role === 'buyer') {
            setInitialRoute('/(buyer)/dashboard');
          } else if (user.role === 'driver') {
            setInitialRoute('/(driver)/dashboard');
          } else {
            // Admin or unhandled role
            setInitialRoute('/(auth)/login');
          }
        }
      } catch (e) {
        setInitialRoute('/(auth)/login');
      } finally {
        setLoading(false);
      }
    }
    
    checkAuth();
  }, []);

  if (loading || !initialRoute) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#1B4D3E" />
        <Text className="mt-4 text-[#1B4D3E] font-medium">CargoZents Mobile...</Text>
      </View>
    );
  }

  return <Redirect href={initialRoute as any} />;
}
