import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import { updateProfile } from '../../services/authService';

export default function DriverProfileScreen() {
  const [user, setUser] = useState<any>(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const userStr = await SecureStore.getItemAsync('cargozents_user');
      if (userStr) {
        const u = JSON.parse(userStr);
        setUser(u);
        setForm({ name: u.name || '', phone: u.phone || '', email: u.email || '' });
      }
      setLoading(false);
    }
    load();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await updateProfile(user._id || user.id, {
        name: form.name,
        phone: form.phone,
      });
      const updatedUser = { ...user, ...res.data.user };
      await SecureStore.setItemAsync('cargozents_user', JSON.stringify(updatedUser));
      setUser(updatedUser);
      Alert.alert('Success', 'Profile updated!');
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          await SecureStore.deleteItemAsync('cargozents_token');
          await SecureStore.deleteItemAsync('cargozents_user');
          router.replace('/(auth)/login' as any);
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#1B4D3E" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView className="flex-1 px-4 py-5">
        <Text className="text-2xl font-bold text-[#1B4D3E] mb-1">Profile</Text>
        <Text className="text-gray-500 text-sm mb-6">Manage your account details</Text>

        {/* Avatar placeholder */}
        <View className="items-center mb-6">
          <View className="bg-[#1B4D3E] w-full rounded-2xl p-6 items-center">
            <View className="bg-white/20 w-full rounded-xl p-4 items-center mb-3">
              <Text className="text-3xl">🚛</Text>
            </View>
            <Text className="text-white font-bold text-lg">{user?.name || 'Driver'}</Text>
            <Text className="text-emerald-200 text-xs mt-1">
              {user?.role?.toUpperCase() || 'DRIVER'} • {user?.driverProfile?.rating ? `${user.driverProfile.rating} ⭐` : 'No rating yet'}
            </Text>
          </View>
        </View>

        {/* Form */}
        <View className="bg-white rounded-2xl border border-gray-100 p-5 mb-4">
          <Text className="text-[10px] font-bold text-gray-500 mb-2 tracking-widest">FULL NAME</Text>
          <TextInput
            className="border border-gray-200 rounded-xl px-4 py-3 text-sm mb-4"
            value={form.name}
            onChangeText={(v) => setForm({ ...form, name: v })}
            placeholder="Your name"
          />

          <Text className="text-[10px] font-bold text-gray-500 mb-2 tracking-widest">EMAIL</Text>
          <TextInput
            className="border border-gray-200 rounded-xl px-4 py-3 text-sm mb-4 bg-gray-50"
            value={form.email}
            editable={false}
            placeholder="Email"
          />

          <Text className="text-[10px] font-bold text-gray-500 mb-2 tracking-widest">PHONE</Text>
          <TextInput
            className="border border-gray-200 rounded-xl px-4 py-3 text-sm mb-4"
            value={form.phone}
            onChangeText={(v) => setForm({ ...form, phone: v })}
            placeholder="Phone number"
            keyboardType="phone-pad"
          />

          <TouchableOpacity
            className="bg-[#1B4D3E] py-3.5 rounded-xl items-center mt-2"
            onPress={handleSave}
            disabled={saving}
          >
            <Text className="text-white font-bold">{saving ? 'Saving...' : 'Save Changes'}</Text>
          </TouchableOpacity>
        </View>

        {/* Quick Links */}
        <View className="bg-white rounded-2xl border border-gray-100 p-4 mb-4">
          <TouchableOpacity
            className="flex-row justify-between items-center py-3 border-b border-gray-100"
            onPress={() => router.push('/(driver)/settings' as any)}
          >
            <Text className="text-sm text-[#1B4D3E] font-medium">⚙️  Settings</Text>
            <Text className="text-gray-400">›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-row justify-between items-center py-3 border-b border-gray-100"
            onPress={() => router.push('/(driver)/documents' as any)}
          >
            <Text className="text-sm text-[#1B4D3E] font-medium">📄  Documents</Text>
            <Text className="text-gray-400">›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-row justify-between items-center py-3 border-b border-gray-100"
            onPress={() => router.push('/(driver)/trips' as any)}
          >
            <Text className="text-sm text-[#1B4D3E] font-medium">🗺️  Trip History</Text>
            <Text className="text-gray-400">›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-row justify-between items-center py-3"
            onPress={() => router.push('/(driver)/support' as any)}
          >
            <Text className="text-sm text-[#1B4D3E] font-medium">💬  Support</Text>
            <Text className="text-gray-400">›</Text>
          </TouchableOpacity>
        </View>

        {/* Logout */}
        <TouchableOpacity
          className="bg-red-50 border border-red-200 py-4 rounded-xl items-center mb-8"
          onPress={handleLogout}
        >
          <Text className="text-red-600 font-bold">Log Out</Text>
        </TouchableOpacity>

        <View className="h-6" />
      </ScrollView>
    </View>
  );
}
