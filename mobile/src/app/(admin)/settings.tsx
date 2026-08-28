import React, { useState } from 'react';
import { View, Text, ScrollView, Switch, TouchableOpacity, Alert } from 'react-native';
import { useAuth } from '@/context/AuthContext';

export default function AdminSettings() {
  const { logout } = useAuth();
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [registrationOpen, setRegistrationOpen] = useState(true);

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 pt-4">
      <View className="bg-red-50 border border-red-200 rounded-2xl p-4 mb-4">
        <Text className="font-bold text-red-600 mb-1">?? Admin Controls</Text>
        <Text className="text-red-500 text-xs">These settings affect all users platform-wide.</Text>
      </View>
      <View className="bg-white rounded-2xl px-4 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-muted pt-4 pb-2">PLATFORM</Text>
        {[
          { l: 'Maintenance Mode', s: 'Take platform offline for all users', val: maintenanceMode, set: setMaintenanceMode, danger: true },
          { l: 'User Registration', s: 'Allow new users to sign up', val: registrationOpen, set: setRegistrationOpen },
          { l: 'Push Notifications', s: 'Enable platform-wide notifications', val: notifEnabled, set: setNotifEnabled },
        ].map(row => (
          <View key={row.l} className="flex-row justify-between items-center py-4 border-b border-gray-50">
            <View className="flex-1 pr-4">
              <Text className={`font-bold text-sm ${row.danger ? 'text-red-600' : 'text-primary'}`}>{row.l}</Text>
              <Text className="text-muted text-xs mt-0.5">{row.s}</Text>
            </View>
            <Switch value={row.val} onValueChange={row.set} trackColor={{ false: '#d1d5db', true: row.danger ? '#EF4444' : '#1B4D3E' }} thumbColor={row.val ? (row.danger ? '#FCA5A5' : '#00E676') : '#f3f4f6'} />
          </View>
        ))}
      </View>
      <View className="bg-white rounded-2xl px-4 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-muted pt-4 pb-2">ACCOUNT</Text>
        <TouchableOpacity
          onPress={() => Alert.alert('Logout', 'Logout admin session?', [
            { text: 'Cancel' }, { text: 'Logout', style: 'destructive', onPress: () => logout() }
          ])}
          className="flex-row items-center py-4"
        >
          <Text className="text-xl mr-3">??</Text>
          <Text className="flex-1 font-bold text-sm text-red-500">Logout Admin</Text>
          <Text className="text-red-400">›</Text>
        </TouchableOpacity>
      </View>
      <Text className="text-center text-muted text-xs mt-2 mb-10">CargoZents Admin v1.0.0</Text>
    </ScrollView>
  );
}
