import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import api from '../../services/api';

export default function BuyerProfile() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    company: user?.company || '',
  });
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    setLoading(true);
    try {
      const res = await api.patch('/auth/me', form);
      await updateUser(res.data.user || { ...user, ...form });
      Alert.alert('Success', 'Profile updated!');
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Could not update profile');
    } finally { setLoading(false); }
  };

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      {/* Avatar */}
      <View className="items-center mb-6">
        <View className="w-20 h-20 rounded-full bg-[#1B4D3E] items-center justify-center mb-2">
          <Text className="text-white text-2xl font-bold">{user?.name?.charAt(0)?.toUpperCase() || '?'}</Text>
        </View>
        <Text className="text-sm text-gray-400 font-bold">{user?.role?.toUpperCase()}</Text>
      </View>

      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-6">
        {[
          { key: 'name', label: 'FULL NAME', placeholder: 'Your name' },
          { key: 'email', label: 'EMAIL', placeholder: 'you@example.com', keyboardType: 'email-address' as const },
          { key: 'phone', label: 'PHONE', placeholder: '9876543210', keyboardType: 'phone-pad' as const },
          { key: 'company', label: 'COMPANY (OPTIONAL)', placeholder: 'Your company name' },
        ].map(field => (
          <View key={field.key} className="mb-4">
            <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">{field.label}</Text>
            <TextInput
              className="bg-gray-50 rounded-xl px-4 py-3.5 text-base border border-gray-100"
              placeholder={field.placeholder}
              placeholderTextColor="#9CA3AF"
              value={(form as any)[field.key]}
              onChangeText={t => setForm(p => ({ ...p, [field.key]: t }))}
              keyboardType={field.keyboardType}
              autoCapitalize={field.key === 'email' ? 'none' : 'words'}
            />
          </View>
        ))}

        <TouchableOpacity
          className="bg-[#1B4D3E] py-3.5 rounded-xl items-center flex-row justify-center"
          onPress={handleSave}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
          <Text className="text-white font-bold">{loading ? 'Saving...' : 'Save Changes'}</Text>
        </TouchableOpacity>
      </View>
      <View className="h-6" />
    </ScrollView>
  );
}
