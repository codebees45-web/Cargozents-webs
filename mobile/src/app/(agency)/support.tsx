import React, { useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import api from '../../services/api';

const CATEGORIES = ['Order Issue', 'Fleet Problem', 'Driver Issue', 'Payment', 'Technical', 'Other'];

export default function AgencySupport() {
  const [category, setCategory] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!category || !subject || !message) { Alert.alert('Missing Fields', 'Fill all fields.'); return; }
    try {
      setLoading(true);
      await api.post('/complaints', { category, subject, message });
      Alert.alert('Submitted', 'Support request submitted!', [
        { text: 'OK', onPress: () => { setCategory(''); setSubject(''); setMessage(''); } }
      ]);
    } catch (err: any) { Alert.alert('Error', err.response?.data?.message || 'Failed');
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-gray-50" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView className="flex-1 px-4 pt-5">
        <View className="bg-primary/5 border border-primary/10 rounded-2xl p-4 mb-5">
          <Text className="font-bold text-primary mb-1">Agency Support</Text>
          <Text className="text-muted text-sm">Our team will respond within 24 hours.</Text>
        </View>
        <View className="mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-muted mb-2 ml-1">CATEGORY</Text>
          <View className="flex-row flex-wrap gap-2">
            {CATEGORIES.map(c => (
              <TouchableOpacity key={c} onPress={() => setCategory(c)} className={`px-3.5 py-2 rounded-xl border-2 ${category === c ? 'bg-primary border-primary' : 'border-primary/20 bg-white'}`}>
                <Text className={`text-xs font-bold ${category === c ? 'text-accent' : 'text-muted'}`}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View className="mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-muted mb-1.5 ml-1">SUBJECT</Text>
          <TextInput className="bg-white rounded-xl px-4 py-3.5 border border-primary/10" placeholder="Brief description" placeholderTextColor="#9CA3AF" value={subject} onChangeText={setSubject} />
        </View>
        <View className="mb-5">
          <Text className="text-[10px] font-bold tracking-wider text-muted mb-1.5 ml-1">MESSAGE</Text>
          <TextInput className="bg-white rounded-xl px-4 py-3.5 border border-primary/10 h-32" placeholder="Describe your issue..." placeholderTextColor="#9CA3AF" value={message} onChangeText={setMessage} multiline textAlignVertical="top" />
        </View>
        <TouchableOpacity className="bg-primary py-4 rounded-2xl items-center flex-row justify-center" onPress={submit} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
          <Text className="text-accent font-bold text-base">Submit Request</Text>
        </TouchableOpacity>
        <View className="h-10" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
