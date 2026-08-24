import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, Linking } from 'react-native';

const CATEGORIES = ['Active Trip Emergency', 'Payment & Wallet Issue', 'App/Technical Issue', 'Document Verification'];
const PRIORITIES = ['High (Urgent)', 'Medium', 'Low'];

export default function DriverSupportScreen() {
  const [form, setForm] = useState({ subject: '', category: CATEGORIES[0], priority: PRIORITIES[0], message: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = () => {
    if (!form.subject.trim() || !form.message.trim()) {
      Alert.alert('Missing fields', 'Subject and message are required.');
      return;
    }
    setSubmitting(true);
    // Simulate API call
    setTimeout(() => {
      setSubmitting(false);
      Alert.alert('Ticket Submitted ✅', 'Your ticket is booked. We will take action soon.');
      setForm({ subject: '', category: CATEGORIES[0], priority: PRIORITIES[0], message: '' });
    }, 1200);
  };

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView className="flex-1 px-4 py-5">
        <Text className="text-2xl font-bold text-[#1B4D3E] mb-1">Support</Text>
        <Text className="text-gray-500 text-sm mb-5">Get help with active trips, payments, or report an issue</Text>

        {/* Emergency hotline card */}
        <TouchableOpacity
          className="bg-[#1B4D3E] p-5 rounded-2xl mb-5"
          onPress={() => Linking.openURL('tel:+918005550000')}
        >
          <Text className="text-white font-bold text-base mb-1">📞 24/7 Dispatch Hotline</Text>
          <Text className="text-emerald-200 text-xs">
            For emergencies on an active load or immediate breakdown assistance
          </Text>
          <Text className="text-white font-bold text-lg mt-3">+91 800-555-0000</Text>
        </TouchableOpacity>

        {/* Ticket form */}
        <View className="bg-white rounded-2xl border border-gray-100 p-5">
          <Text className="font-bold text-[#1B4D3E] text-lg mb-4">Submit a Ticket</Text>

          <Text className="text-[10px] font-bold text-gray-500 tracking-widest mb-2">SUBJECT</Text>
          <TextInput
            className="border border-gray-200 rounded-xl px-4 py-3 text-sm mb-4"
            placeholder="e.g. Tire blowout on NH-44"
            value={form.subject}
            onChangeText={(v) => setForm({ ...form, subject: v })}
          />

          <Text className="text-[10px] font-bold text-gray-500 tracking-widest mb-2">CATEGORY</Text>
          <View className="flex-row flex-wrap gap-2 mb-4">
            {CATEGORIES.map(cat => (
              <TouchableOpacity
                key={cat}
                className={`px-3 py-2 rounded-lg border ${form.category === cat ? 'bg-[#1B4D3E] border-[#1B4D3E]' : 'border-gray-200'}`}
                onPress={() => setForm({ ...form, category: cat })}
              >
                <Text className={`text-xs font-bold ${form.category === cat ? 'text-white' : 'text-gray-600'}`}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text className="text-[10px] font-bold text-gray-500 tracking-widest mb-2">PRIORITY</Text>
          <View className="flex-row gap-2 mb-4">
            {PRIORITIES.map(pri => (
              <TouchableOpacity
                key={pri}
                className={`px-3 py-2 rounded-lg border ${form.priority === pri ? 'bg-[#1B4D3E] border-[#1B4D3E]' : 'border-gray-200'}`}
                onPress={() => setForm({ ...form, priority: pri })}
              >
                <Text className={`text-xs font-bold ${form.priority === pri ? 'text-white' : 'text-gray-600'}`}>
                  {pri}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text className="text-[10px] font-bold text-gray-500 tracking-widest mb-2">MESSAGE</Text>
          <TextInput
            className="border border-gray-200 rounded-xl px-4 py-3 text-sm mb-4"
            placeholder="Provide details, order IDs, or vehicle location..."
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            style={{ minHeight: 100 }}
            value={form.message}
            onChangeText={(v) => setForm({ ...form, message: v })}
          />

          <TouchableOpacity
            className="bg-[#1B4D3E] py-4 rounded-xl items-center"
            onPress={handleSubmit}
            disabled={submitting}
          >
            <Text className="text-white font-bold">
              {submitting ? 'Sending...' : 'Submit to Dispatch'}
            </Text>
          </TouchableOpacity>
        </View>

        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
