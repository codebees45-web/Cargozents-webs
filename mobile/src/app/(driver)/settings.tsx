import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import { useAuth } from '@/context/AuthContext';

export default function DriverSettings() {
  const { logout } = useAuth();
  const [pushEnabled, setPushEnabled] = React.useState(true);
  const [emailEnabled, setEmailEnabled] = React.useState(true);
  const [locationEnabled, setLocationEnabled] = React.useState(true);

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      {/* Notifications */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-4">NOTIFICATIONS</Text>
        {[
          { label: 'Push Notifications', desc: 'Load assignments, updates', value: pushEnabled, setter: setPushEnabled },
          { label: 'Email Notifications', desc: 'Trip summaries, receipts', value: emailEnabled, setter: setEmailEnabled },
        ].map(item => (
          <View key={item.label} className="flex-row justify-between items-center mb-4">
            <View>
              <Text className="text-sm font-bold text-gray-700">{item.label}</Text>
              <Text className="text-xs text-gray-400 mt-0.5">{item.desc}</Text>
            </View>
            <Switch value={item.value} onValueChange={item.setter} trackColor={{ false: '#d1d5db', true: '#34d399' }} thumbColor={item.value ? '#10b981' : '#f3f4f6'} />
          </View>
        ))}
      </View>

      {/* Location */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-4">LOCATION</Text>
        <View className="flex-row justify-between items-center">
          <View>
            <Text className="text-sm font-bold text-gray-700">Background Location</Text>
            <Text className="text-xs text-gray-400 mt-0.5">Required for live tracking</Text>
          </View>
          <Switch value={locationEnabled} onValueChange={setLocationEnabled} trackColor={{ false: '#d1d5db', true: '#34d399' }} thumbColor={locationEnabled ? '#10b981' : '#f3f4f6'} />
        </View>
      </View>

      {/* Account */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-4">ACCOUNT</Text>
        <TouchableOpacity className="py-3 border-b border-gray-50" onPress={() => Alert.alert('Logout', 'Sure?', [{ text: 'Cancel' }, { text: 'Log Out', style: 'destructive', onPress: logout }])}>
          <Text className="text-sm font-bold text-[#1B4D3E]">Log Out</Text>
        </TouchableOpacity>
        <TouchableOpacity className="py-3" onPress={() => Alert.alert('Delete Account', 'This cannot be undone.', [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => Alert.alert('Coming Soon') }])}>
          <Text className="text-sm font-bold text-red-500">Delete Account</Text>
        </TouchableOpacity>
      </View>

      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-6">
        <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-3">APP INFO</Text>
        <View className="flex-row justify-between py-2">
          <Text className="text-xs text-gray-500">Version</Text>
          <Text className="text-xs text-gray-700 font-bold">1.0.0</Text>
        </View>
      </View>
      <View className="h-6" />
    </ScrollView>
  );
}
