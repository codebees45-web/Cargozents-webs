import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { router } from 'expo-router';
import { forgotPassword } from '../../services/authService';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!email) return setError('Please enter your email');
    try {
      setLoading(true); setError('');
      await forgotPassword({ email });
      setSent(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to send reset link');
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }} keyboardShouldPersistTaps="handled">
        <View className="mb-8 items-center">
          <Text className="text-3xl font-bold text-[#1B4D3E] mb-2">Forgot Password</Text>
          <Text className="text-gray-400 text-center text-sm">
            Enter your email and we&apos;ll send you a reset link.
          </Text>
        </View>

        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4">
            <Text className="text-red-600 text-sm text-center">{error}</Text>
          </View>
        ) : null}

        {sent ? (
          <View className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 items-center">
            <Text className="text-3xl mb-3">✉️</Text>
            <Text className="text-emerald-700 font-bold text-center text-base mb-2">Reset link sent!</Text>
            <Text className="text-emerald-600 text-sm text-center">Check your email inbox for the password reset link.</Text>
            <TouchableOpacity
              className="mt-6 bg-[#1B4D3E] py-3 px-8 rounded-xl"
              onPress={() => router.back()}
            >
              <Text className="text-white font-bold">Back to Login</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View className="mb-4">
              <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">EMAIL</Text>
              <TextInput
                className="bg-gray-50 rounded-xl px-4 py-3.5 text-base border border-gray-100"
                placeholder="you@example.com"
                placeholderTextColor="#9CA3AF"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>
            <TouchableOpacity
              className="bg-[#1B4D3E] py-4 rounded-xl items-center flex-row justify-center"
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-white font-bold text-lg">Send Reset Link</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.back()} className="mt-5 items-center">
              <Text className="text-[#1B4D3E] font-bold text-sm">← Back to Login</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
