import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { loginUser, verifyOtp } from '../../services/authService';

const ROLES = [
  { value: 'buyer', label: '📦 Buyer' },
  { value: 'driver', label: '🚛 Driver' },
];

export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [role, setRole] = useState('buyer');
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSendOtp = async () => {
    if (!phone || phone.length < 10) return setError('Invalid phone number');
    try {
      setLoading(true);
      setError('');
      await loginUser({ phone, role });
      setStep(2);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length < 6) return setError('Invalid OTP');
    try {
      setLoading(true);
      setError('');
      const res = await verifyOtp({ phone, otp });
      const { token, user } = res.data;
      
      // Save securely (this replaces localStorage on Web)
      await SecureStore.setItemAsync('cargozents_token', token);
      await SecureStore.setItemAsync('cargozents_user', JSON.stringify(user));
      
      // Route based on role
      if (user.role === 'buyer') router.replace('/(buyer)/dashboard');
      else if (user.role === 'driver') router.replace('/(driver)/dashboard');
      else setError('Invalid role for mobile app');
      
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to verify OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      className="flex-1 bg-white"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView 
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="mb-10 items-center">
          <Text className="text-3xl font-bold text-[#1B4D3E] mb-2">CargoZents Mobile</Text>
          <Text className="text-gray-500 text-center">
            Login using your registered mobile number to access your shipments and loads.
          </Text>
        </View>

        {error ? <Text className="text-red-500 mb-4 text-center">{error}</Text> : null}

        {step === 1 ? (
          <>
            {/* Role Selector */}
            <View className="mb-5">
              <Text className="text-xs font-bold text-gray-500 mb-2 ml-1">LOGIN AS</Text>
              <View className="flex-row gap-3">
                {ROLES.map((r) => (
                  <TouchableOpacity
                    key={r.value}
                    onPress={() => setRole(r.value)}
                    className={`flex-1 py-3 rounded-xl items-center border-2 ${
                      role === r.value
                        ? 'border-[#1B4D3E] bg-[#1B4D3E]/5'
                        : 'border-gray-200 bg-white'
                    }`}
                  >
                    <Text
                      className={`font-bold ${
                        role === r.value ? 'text-[#1B4D3E]' : 'text-gray-600'
                      }`}
                    >
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View className="mb-4">
              <Text className="text-xs font-bold text-gray-500 mb-1 ml-1">MOBILE NUMBER</Text>
              <TextInput
                className="bg-gray-100 rounded-xl px-4 py-3 text-lg"
                placeholder="e.g. 9876543210"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                maxLength={10}
                autoFocus
              />
            </View>
            <TouchableOpacity 
              className="bg-[#1B4D3E] py-4 rounded-xl items-center flex-row justify-center"
              onPress={handleSendOtp}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-white font-bold text-lg">Send OTP</Text>
            </TouchableOpacity>

            {/* Signup Link */}
            <TouchableOpacity 
              onPress={() => router.push('/(auth)/signup' as any)} 
              className="mt-6 items-center"
            >
              <Text className="text-gray-500 text-sm">
                Don't have an account?{' '}
                <Text className="text-[#1B4D3E] font-bold">Sign Up</Text>
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <View className="bg-gray-50 p-4 rounded-xl mb-4 border border-gray-100">
              <Text className="text-gray-500 text-sm text-center">
                OTP sent to <Text className="text-[#1B4D3E] font-bold">+91 {phone}</Text>
              </Text>
            </View>

            <View className="mb-4">
              <Text className="text-xs font-bold text-gray-500 mb-1 ml-1">ENTER OTP</Text>
              <TextInput
                className="bg-gray-100 rounded-xl px-4 py-3 text-lg tracking-widest text-center"
                placeholder="000000"
                keyboardType="number-pad"
                value={otp}
                onChangeText={setOtp}
                maxLength={6}
                autoFocus
              />
            </View>
            <TouchableOpacity 
              className="bg-[#1B4D3E] py-4 rounded-xl items-center flex-row justify-center"
              onPress={handleVerifyOtp}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-white font-bold text-lg">Verify OTP & Login</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={() => { setStep(1); setOtp(''); setError(''); }} 
              className="mt-4 items-center"
            >
              <Text className="text-[#1B4D3E] font-bold text-sm">← Change Number</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
