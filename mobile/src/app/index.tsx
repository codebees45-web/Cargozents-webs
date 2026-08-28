import { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

export default function AppEntry() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#1B4D3E" />
        <Text className="mt-4 text-[#1B4D3E] font-medium">CargoZents...</Text>
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  // Route based on role
  switch (user.role) {
    case 'buyer':
      return <Redirect href={'/(buyer)/dashboard' as any} />;
    case 'driver':
      return <Redirect href={'/(driver)/dashboard' as any} />;
    case 'shipper':
      return <Redirect href={'/(shipper)/dashboard' as any} />;
    case 'agency':
      return <Redirect href={'/(agency)/dashboard' as any} />;
    case 'admin':
      return <Redirect href={'/(admin)/dashboard' as any} />;
    default:
      return <Redirect href="/(auth)/login" />;
  }
}
