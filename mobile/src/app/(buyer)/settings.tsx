import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import { useAuth } from '@/context/AuthContext';

export default function BuyerSettings() {
  const { logout } = useAuth();
  const [pushEnabled, setPushEnabled] = React.useState(true);
  const [emailEnabled, setEmailEnabled] = React.useState(true);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel' },
      { text: 'Log Out', style: 'destructive', onPress: logout }
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'This action cannot be undone. All your data will be permanently deleted.',
      [
        { text: 'Cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => Alert.alert('Coming Soon', 'Account deletion will be available soon.') }
      ]
    );
  };

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      {/* Notifications */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-4">NOTIFICATIONS</Text>
        <View className="flex-row justify-between items-center mb-4">
          <View>
            <Text className="text-sm font-bold text-gray-700">Push Notifications</Text>
            <Text className="text-xs text-gray-400 mt-0.5">Order updates, promotions</Text>
          </View>
          <Switch value={pushEnabled} onValueChange={setPushEnabled} trackColor={{ false: '#d1d5db', true: '#34d399' }} thumbColor={pushEnabled ? '#10b981' : '#f3f4f6'} />
        </View>
        <View className="flex-row justify-between items-center">
          <View>
            <Text className="text-sm font-bold text-gray-700">Email Notifications</Text>
            <Text className="text-xs text-gray-400 mt-0.5">Invoices, receipts</Text>
          </View>
          <Switch value={emailEnabled} onValueChange={setEmailEnabled} trackColor={{ false: '#d1d5db', true: '#34d399' }} thumbColor={emailEnabled ? '#10b981' : '#f3f4f6'} />
        </View>
      </View>

      {/* Account */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-4">ACCOUNT</Text>
        <TouchableOpacity className="py-3 border-b border-gray-50" onPress={handleLogout}>
          <Text className="text-sm font-bold text-[#1B4D3E]">Log Out</Text>
        </TouchableOpacity>
        <TouchableOpacity className="py-3" onPress={handleDeleteAccount}>
          <Text className="text-sm font-bold text-red-500">Delete Account</Text>
        </TouchableOpacity>
      </View>

      {/* App Info */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-6">
        <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-3">APP INFO</Text>
        <View className="flex-row justify-between py-2">
          <Text className="text-xs text-gray-500">Version</Text>
          <Text className="text-xs text-gray-700 font-bold">1.0.0</Text>
        </View>
        <View className="flex-row justify-between py-2">
          <Text className="text-xs text-gray-500">Build</Text>
          <Text className="text-xs text-gray-700 font-bold">Expo SDK 57</Text>
        </View>
      </View>
      <View className="h-6" />
    </ScrollView>
  );
}
