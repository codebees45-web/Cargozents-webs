import React, { useState } from 'react';
import { View, Text, ScrollView, Switch, TouchableOpacity, Alert } from 'react-native';
import { useAuth } from '@/context/AuthContext';

export default function AgencySettings() {
  const { logout } = useAuth();
  const [notifPush, setNotifPush] = useState(true);
  const [notifEmail, setNotifEmail] = useState(true);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure?', [
      { text: 'Cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 pt-4">
      <View className="bg-white rounded-2xl px-4 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-muted pt-4 pb-2">NOTIFICATIONS</Text>
        <View className="flex-row justify-between items-center py-4 border-b border-gray-50">
          <View className="flex-1">
            <Text className="font-bold text-primary text-sm">Push Notifications</Text>
            <Text className="text-muted text-xs mt-0.5">Real-time order and fleet alerts</Text>
          </View>
          <Switch value={notifPush} onValueChange={setNotifPush} trackColor={{ false: '#d1d5db', true: '#1B4D3E' }} thumbColor={notifPush ? '#00E676' : '#f3f4f6'} />
        </View>
        <View className="flex-row justify-between items-center py-4">
          <View className="flex-1">
            <Text className="font-bold text-primary text-sm">Email Notifications</Text>
            <Text className="text-muted text-xs mt-0.5">Order updates via email</Text>
          </View>
          <Switch value={notifEmail} onValueChange={setNotifEmail} trackColor={{ false: '#d1d5db', true: '#1B4D3E' }} thumbColor={notifEmail ? '#00E676' : '#f3f4f6'} />
        </View>
      </View>
      <View className="bg-white rounded-2xl px-4 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-muted pt-4 pb-2">ACCOUNT</Text>
        {[
          { l: 'Change Password', i: '??', fn: () => Alert.alert('Password', 'Use Forgot Password to reset.') },
          { l: 'Privacy Policy', i: '??', fn: () => {} },
          { l: 'Terms of Service', i: '??', fn: () => {} },
        ].map(row => (
          <TouchableOpacity key={row.l} onPress={row.fn} className="flex-row items-center py-4 border-b border-gray-50">
            <Text className="text-xl mr-3">{row.i}</Text>
            <Text className="flex-1 font-bold text-sm text-primary">{row.l}</Text>
            <Text className="text-muted">›</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity onPress={handleLogout} className="flex-row items-center py-4">
          <Text className="text-xl mr-3">??</Text>
          <Text className="flex-1 font-bold text-sm text-red-500">Logout</Text>
          <Text className="text-red-400">›</Text>
        </TouchableOpacity>
      </View>
      <Text className="text-center text-muted text-xs mt-2 mb-10">CargoZents v1.0.0</Text>
    </ScrollView>
  );
}
