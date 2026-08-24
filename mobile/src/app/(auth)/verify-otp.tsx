import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { verifyOtp, resendOtp } from '../../services/authService';
import { useAuth } from '@/context/AuthContext';

export default function VerifyOtpScreen() {
  const params = useLocalSearchParams<{ userId?: string; email?: string; phone?: string }>();
  const { loginWithOtp } = useAuth();
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');

  const handleVerify = async () => {
    if (!otp || otp.length < 6) return setError('Enter a valid 6-digit OTP');
    try {
      setLoading(true); setError('');
      const res = await verifyOtp({ userId: params.userId, otp, phone: params.phone });
      const { token, user } = res.data;
      await loginWithOtp(token, user);
      switch (user.role) {
        case 'buyer': router.replace('/(buyer)/dashboard' as any); break;
        case 'driver': router.replace('/(driver)/dashboard' as any); break;
        case 'shipper': router.replace('/(shipper)/dashboard' as any); break;
        default: router.replace('/(auth)/login');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Invalid OTP');
    } finally { setLoading(false); }
  };

  const handleResend = async () => {
    try {
      setResending(true); setError('');
      await resendOtp({ userId: params.userId, phone: params.phone });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Could not resend OTP');
    } finally { setResending(false); }
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }} keyboardShouldPersistTaps="handled">
        <View className="mb-8 items-center">
          <Text className="text-3xl font-bold text-[#1B4D3E] mb-2">Verify OTP</Text>
          <Text className="text-gray-400 text-center text-sm">
            Enter the 6-digit code sent to{' '}
            <Text className="text-[#1B4D3E] font-bold">{params.phone || params.email || 'your account'}</Text>
          </Text>
        </View>

        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4">
            <Text className="text-red-600 text-sm text-center">{error}</Text>
          </View>
        ) : null}

        <View className="mb-5">
          <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">ENTER OTP</Text>
          <TextInput
            className="bg-gray-50 rounded-xl px-4 py-4 text-2xl tracking-[8px] text-center border border-gray-100 font-bold"
            placeholder="000000"
            placeholderTextColor="#D1D5DB"
            keyboardType="number-pad"
            value={otp}
            onChangeText={setOtp}
            maxLength={6}
            autoFocus
          />
        </View>

        <TouchableOpacity
          className="bg-[#1B4D3E] py-4 rounded-xl items-center flex-row justify-center"
          onPress={handleVerify}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
          <Text className="text-white font-bold text-lg">Verify & Continue</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={handleResend} disabled={resending} className="mt-5 items-center">
          <Text className="text-[#5B7A70] text-sm">
            {resending ? 'Sending...' : "Didn't receive it? "}<Text className="text-[#1B4D3E] font-bold">Resend OTP</Text>
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.back()} className="mt-4 items-center">
          <Text className="text-[#1B4D3E] font-bold text-sm">← Go Back</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
