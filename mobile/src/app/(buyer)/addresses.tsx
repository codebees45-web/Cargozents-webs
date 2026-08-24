import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

export default function BuyerAddresses() {
  const [addresses, setAddresses] = useState<any[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ label: '', address: '', city: '', state: '', pincode: '' });
  const [saving, setSaving] = useState(false);

  const loadAddresses = () => {
    api.get('/buyer/addresses')
      .then(res => setAddresses(res.data.addresses || res.data || []))
      .catch(() => setAddresses([]));
  };
  useEffect(loadAddresses, []);

  const handleSave = async () => {
    if (!form.address || !form.city) return Alert.alert('Missing', 'Please fill address and city');
    setSaving(true);
    try {
      await api.post('/buyer/addresses', form);
      setForm({ label: '', address: '', city: '', state: '', pincode: '' });
      setShowForm(false);
      loadAddresses();
    } catch { Alert.alert('Error', 'Could not save address'); }
    finally { setSaving(false); }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete', 'Remove this address?', [
      { text: 'Cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await api.delete(`/buyer/addresses/${id}`); loadAddresses(); }
        catch { Alert.alert('Error', 'Could not delete'); }
      }}
    ]);
  };

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      <TouchableOpacity
        className="bg-[#1B4D3E] py-3.5 rounded-xl items-center mb-4"
        onPress={() => setShowForm(!showForm)}
      >
        <Text className="text-white font-bold">{showForm ? 'Cancel' : '+ Add New Address'}</Text>
      </TouchableOpacity>

      {showForm && (
        <View className="bg-white p-4 rounded-2xl border border-gray-100 mb-4">
          {[
            { key: 'label', placeholder: 'Label (e.g. Home, Office)', label: 'LABEL' },
            { key: 'address', placeholder: 'Street Address', label: 'ADDRESS' },
            { key: 'city', placeholder: 'City', label: 'CITY' },
            { key: 'state', placeholder: 'State', label: 'STATE' },
            { key: 'pincode', placeholder: 'Pincode', label: 'PINCODE', keyboardType: 'number-pad' as const },
          ].map(field => (
            <View key={field.key} className="mb-3">
              <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1 ml-1">{field.label}</Text>
              <TextInput
                className="bg-gray-50 rounded-xl px-4 py-3 text-sm border border-gray-100"
                placeholder={field.placeholder}
                placeholderTextColor="#9CA3AF"
                value={(form as any)[field.key]}
                onChangeText={t => setForm(prev => ({ ...prev, [field.key]: t }))}
                keyboardType={field.keyboardType}
              />
            </View>
          ))}
          <TouchableOpacity className="bg-[#1B4D3E] py-3 rounded-xl items-center" onPress={handleSave} disabled={saving}>
            <Text className="text-white font-bold">{saving ? 'Saving...' : 'Save Address'}</Text>
          </TouchableOpacity>
        </View>
      )}

      {addresses === null ? (
        <ActivityIndicator size="large" color="#1B4D3E" className="mt-10" />
      ) : addresses.length === 0 ? (
        <EmptyState title="No saved addresses" body="Add frequently used pickup/delivery addresses for quick booking." icon="📍" />
      ) : (
        addresses.map((addr, i) => (
          <View key={addr._id || i} className="bg-white p-4 rounded-2xl border border-gray-100 mb-3">
            <View className="flex-row justify-between items-center mb-1">
              <Text className="text-sm font-bold text-[#1B4D3E]">{addr.label || 'Address'}</Text>
              <TouchableOpacity onPress={() => handleDelete(addr._id)}>
                <Text className="text-red-400 text-xs font-bold">Delete</Text>
              </TouchableOpacity>
            </View>
            <Text className="text-xs text-gray-500">{addr.address}, {addr.city} {addr.pincode}</Text>
          </View>
        ))
      )}
      <View className="h-6" />
    </ScrollView>
  );
}
