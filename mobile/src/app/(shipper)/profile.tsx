import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import api from '../../services/api';

export default function ShipperProfile() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    company: user?.company || '',
    gstin: user?.gstin || '',
    address: user?.address || '',
    city: user?.city || '',
    pincode: user?.pincode || '',
  });
  const [saving, setSaving] = useState(false);
  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }));

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await api.put('/users/profile', form);
      if (res.data.user) await updateUser(res.data.user);
      Alert.alert('Saved', 'Your profile has been updated.');
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to save profile');
    } finally { setSaving(false); }
  };

  const Field = ({ label, value, onChangeText, placeholder, keyboardType = 'default' }: any) => (
    <View className="mb-4">
      <Text className="text-[10px] font-bold tracking-wider text-muted mb-1.5 ml-1">{label}</Text>
      <TextInput
        className="bg-gray-50 rounded-xl px-4 py-3.5 border border-primary/10 text-base"
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
      />
    </View>
  );

  return (
    <KeyboardAvoidingView className="flex-1 bg-gray-50" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView className="flex-1 px-4 pt-5">
        {/* Avatar */}
        <View className="items-center mb-6">
          <View className="w-20 h-20 rounded-full bg-primary items-center justify-center mb-2">
            <Text className="text-white text-3xl font-bold">{user?.name?.[0]?.toUpperCase() || '?'}</Text>
          </View>
          <Text className="font-bold text-primary text-lg">{user?.name}</Text>
          <Text className="text-muted text-sm">{user?.email}</Text>
          <View className="bg-mint px-3 py-1 rounded-full mt-1">
            <Text className="text-primary text-xs font-bold">🏪 Shipper</Text>
          </View>
        </View>

        {/* Form */}
        <View className="bg-white rounded-2xl p-4 mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-muted mb-3">PERSONAL INFO</Text>
          <Field label="FULL NAME" value={form.name} onChangeText={(v: string) => set('name', v)} placeholder="Your name" />
          <Field label="EMAIL" value={form.email} onChangeText={(v: string) => set('email', v)} placeholder="email@example.com" keyboardType="email-address" />
          <Field label="PHONE" value={form.phone} onChangeText={(v: string) => set('phone', v)} placeholder="9876543210" keyboardType="phone-pad" />
        </View>

        <View className="bg-white rounded-2xl p-4 mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-muted mb-3">COMPANY DETAILS</Text>
          <Field label="COMPANY NAME" value={form.company} onChangeText={(v: string) => set('company', v)} placeholder="Your company name" />
          <Field label="GSTIN" value={form.gstin} onChangeText={(v: string) => set('gstin', v)} placeholder="22AAAAA0000A1Z5" />
          <Field label="ADDRESS" value={form.address} onChangeText={(v: string) => set('address', v)} placeholder="Company address" />
          <Field label="CITY" value={form.city} onChangeText={(v: string) => set('city', v)} placeholder="Mumbai" />
          <Field label="PINCODE" value={form.pincode} onChangeText={(v: string) => set('pincode', v)} placeholder="400001" keyboardType="numeric" />
        </View>

        <TouchableOpacity
          className="bg-primary py-4 rounded-2xl items-center flex-row justify-center mb-10"
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
          <Text className="text-accent font-bold text-base">Save Profile</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
