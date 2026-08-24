import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert, Modal, Linking } from 'react-native';

const CATEGORIES = ['Active Trip Emergency', 'Payment & Wallet Issue', 'App/Technical Issue', 'Document Verification'];
const PRIORITIES = ['High', 'Medium', 'Low'];

export default function DriverSupport() {
  const [form, setForm] = useState({ subject: '', category: CATEGORIES[0], priority: 'High', message: '' });
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleSubmit = () => {
    if (!form.subject || !form.message) return Alert.alert('Missing', 'Please fill all fields');
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setShowSuccess(true);
      setForm({ subject: '', category: CATEGORIES[0], priority: 'High', message: '' });
    }, 1200);
  };

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      {/* Success Modal */}
      <Modal visible={showSuccess} transparent animationType="fade">
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="bg-white rounded-2xl p-8 items-center w-full max-w-sm">
            <View className="w-16 h-16 rounded-full bg-emerald-100 items-center justify-center mb-4">
              <Text className="text-3xl">✅</Text>
            </View>
            <Text className="text-xl font-bold text-[#1B4D3E] mb-2">Ticket Booked!</Text>
            <Text className="text-sm text-gray-500 text-center mb-6">Your ticket is booked. We will take action soon.</Text>
            <TouchableOpacity className="bg-[#1B4D3E] py-3 px-8 rounded-xl w-full items-center" onPress={() => setShowSuccess(false)}>
              <Text className="text-white font-bold">Okay</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Form */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
        <Text className="text-lg font-bold text-[#1B4D3E] mb-5">Submit a Ticket</Text>
        <View className="mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">SUBJECT</Text>
          <TextInput className="bg-gray-50 rounded-xl px-4 py-3 text-sm border border-gray-100" placeholder="e.g. Tire blowout on NH-44" placeholderTextColor="#9CA3AF" value={form.subject} onChangeText={t => setForm(p => ({...p, subject: t}))} />
        </View>
        <View className="mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-2 ml-1">CATEGORY</Text>
          <View className="flex-row flex-wrap gap-2">
            {CATEGORIES.map(c => (
              <TouchableOpacity key={c} onPress={() => setForm(p => ({...p, category: c}))} className={`px-3 py-2 rounded-full border ${form.category === c ? 'bg-[#1B4D3E] border-[#1B4D3E]' : 'bg-white border-gray-200'}`}>
                <Text className={`text-xs font-bold ${form.category === c ? 'text-white' : 'text-gray-500'}`}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View className="mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-2 ml-1">PRIORITY</Text>
          <View className="flex-row gap-2">
            {PRIORITIES.map(p => (
              <TouchableOpacity key={p} onPress={() => setForm(prev => ({...prev, priority: p}))} className={`flex-1 py-2.5 rounded-xl items-center border ${form.priority === p ? 'bg-[#1B4D3E] border-[#1B4D3E]' : 'bg-white border-gray-200'}`}>
                <Text className={`text-xs font-bold ${form.priority === p ? 'text-white' : 'text-gray-500'}`}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View className="mb-5">
          <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">MESSAGE</Text>
          <TextInput className="bg-gray-50 rounded-xl px-4 py-3 text-sm border border-gray-100" placeholder="Provide details..." placeholderTextColor="#9CA3AF" multiline numberOfLines={4} textAlignVertical="top" style={{ minHeight: 100 }} value={form.message} onChangeText={t => setForm(p => ({...p, message: t}))} />
        </View>
        <TouchableOpacity className="bg-[#1B4D3E] py-3.5 rounded-xl items-center flex-row justify-center" onPress={handleSubmit} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
          <Text className="text-white font-bold">{loading ? 'Sending...' : 'Submit to Dispatch'}</Text>
        </TouchableOpacity>
      </View>

      {/* Hotline */}
      <View className="bg-emerald-50 p-5 rounded-2xl border border-emerald-100 mb-6">
        <Text className="font-bold text-[#1B4D3E] text-sm mb-2">24/7 Dispatch Hotline</Text>
        <Text className="text-xs text-gray-500 mb-3">For emergencies on active loads or breakdown assistance.</Text>
        <TouchableOpacity className="bg-[#1B4D3E] py-3 rounded-xl items-center" onPress={() => Linking.openURL('tel:+918005550000')}>
          <Text className="text-white font-bold text-sm">📞 +91 800-555-0000</Text>
        </TouchableOpacity>
      </View>
      <View className="h-6" />
    </ScrollView>
  );
}
