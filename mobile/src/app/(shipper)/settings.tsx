import React, { useState } from 'react';
import { View, Text, ScrollView, Switch, TouchableOpacity, Alert } from 'react-native';
import { useAuth } from '@/context/AuthContext';

export default function ShipperSettings() {
  const { logout } = useAuth();
  const [notifPush, setNotifPush] = useState(true);
  const [notifEmail, setNotifEmail] = useState(true);
  const [notifSms, setNotifSms] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout() },
    ]);
  };

  const SwitchRow = ({ label, subtitle, value, onChange }: any) => (
    <View className="flex-row justify-between items-center py-4 border-b border-gray-50">
      <View className="flex-1 pr-4">
        <Text className="font-bold text-primary text-sm">{label}</Text>
        {!!subtitle && <Text className="text-muted text-xs mt-0.5">{subtitle}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#d1d5db', true: '#1B4D3E' }}
        thumbColor={value ? '#00E676' : '#f3f4f6'}
      />
    </View>
  );

  const NavRow = ({ label, icon, onPress, danger = false }: any) => (
    <TouchableOpacity
      onPress={onPress}
      className="flex-row items-center py-4 border-b border-gray-50"
    >
      <Text className="text-xl mr-3">{icon}</Text>
      <Text className={`flex-1 font-bold text-sm ${danger ? 'text-red-500' : 'text-primary'}`}>{label}</Text>
      <Text className={danger ? 'text-red-400' : 'text-muted'}>�</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView className="flex-1 bg-gray-50">
      <View className="px-4 pt-4">
        {/* Notifications */}
        <View className="bg-white rounded-2xl px-4 mb-4 shadow-sm shadow-primary/5">
          <Text className="text-[10px] font-bold tracking-wider text-muted pt-4 pb-2">NOTIFICATIONS</Text>
          <SwitchRow label="Push Notifications" subtitle="Real-time alerts on your device" value={notifPush} onChange={setNotifPush} />
          <SwitchRow label="Email Notifications" subtitle="Order and shipment updates via email" value={notifEmail} onChange={setNotifEmail} />
          <SwitchRow label="SMS Notifications" subtitle="Critical alerts via SMS" value={notifSms} onChange={setNotifSms} />
        </View>

        {/* Appearance */}
        <View className="bg-white rounded-2xl px-4 mb-4 shadow-sm shadow-primary/5">
          <Text className="text-[10px] font-bold tracking-wider text-muted pt-4 pb-2">APPEARANCE</Text>
          <SwitchRow label="Dark Mode" subtitle="Switch to dark theme" value={darkMode} onChange={setDarkMode} />
        </View>

        {/* Account */}
        <View className="bg-white rounded-2xl px-4 mb-4 shadow-sm shadow-primary/5">
          <Text className="text-[10px] font-bold tracking-wider text-muted pt-4 pb-2">ACCOUNT</Text>
          <NavRow label="Edit Profile" icon="👤" onPress={() => {}} />
          <NavRow label="Subscription Plan" icon="?" onPress={() => {}} />
          <NavRow label="Change Password" icon="🔒" onPress={() => Alert.alert('Change Password', 'Use the Forgot Password flow to reset your password.')} />
          <NavRow label="Privacy Policy" icon="📄" onPress={() => {}} />
          <NavRow label="Terms of Service" icon="📋" onPress={() => {}} />
          <NavRow label="Logout" icon="🚪" onPress={handleLogout} danger />
        </View>

        <Text className="text-center text-muted text-xs mt-2 mb-10">CargoZents v1.0.0</Text>
      </View>
    </ScrollView>
  );
}
