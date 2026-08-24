import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { loginUser, verifyOtp } from '../../services/authService';

const ROLES = [
  { value: 'buyer', label: '📦 Buyer' },
  { value: 'driver', label: '🚛 Driver' },
  { value: 'shipper', label: '🏪 Shipper' },
];

export default function LoginScreen() {
  const { login, loginWithOtp } = useAuth();
  const [mode, setMode] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [role, setRole] = useState('buyer');
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const routeByRole = (userRole: string) => {
    switch (userRole) {
      case 'buyer': router.replace('/(buyer)/dashboard' as any); break;
      case 'driver': router.replace('/(driver)/dashboard' as any); break;
      case 'shipper': router.replace('/(shipper)/dashboard' as any); break;
      default: setError('This role is not supported on mobile');
    }
  };

  // Email/Password login
  const handleEmailLogin = async () => {
    if (!email || !password) return setError('Please fill all fields');
    try {
      setLoading(true); setError('');
      const user = await login(email, password);
      routeByRole(user.role);
    } catch (err: any) {
      const data = err.response?.data;
      if (err.response?.status === 403 && data?.userId) {
        // Unverified — redirect to OTP verification
        router.push({ pathname: '/(auth)/verify-otp' as any, params: { userId: data.userId, email: data.email, phone: data.phone } });
        return;
      }
      setError(data?.message || 'Login failed. Check your details.');
    } finally { setLoading(false); }
  };

  // OTP flow
  const handleSendOtp = async () => {
    if (!phone || phone.length < 10) return setError('Invalid phone number');
    try {
      setLoading(true); setError('');
      await loginUser({ phone, role });
      setStep(2);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to send OTP');
    } finally { setLoading(false); }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length < 6) return setError('Invalid OTP');
    try {
      setLoading(true); setError('');
      const res = await verifyOtp({ phone, otp });
      const { token, user } = res.data;
      await loginWithOtp(token, user);
      routeByRole(user.role);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to verify OTP');
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-white" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }} keyboardShouldPersistTaps="handled">

        {/* Logo Header */}
        <View className="mb-8 items-center">
          <View className="w-16 h-16 rounded-2xl bg-[#1B4D3E] items-center justify-center mb-4">
            <Text className="text-white text-2xl font-bold">CZ</Text>
          </View>
          <Text className="text-3xl font-bold text-[#1B4D3E] mb-1">CargoZents</Text>
          <Text className="text-gray-400 text-center text-sm">
            Access your dashboard as a buyer, shipper, or driver.
          </Text>
        </View>

        {/* Mode toggle */}
        <View className="flex-row bg-gray-100 rounded-xl mb-6 p-1">
          <TouchableOpacity
            className={`flex-1 py-2.5 rounded-lg items-center ${mode === 'email' ? 'bg-white shadow-sm' : ''}`}
            onPress={() => { setMode('email'); setStep(1); setError(''); }}
          >
            <Text className={`font-bold text-sm ${mode === 'email' ? 'text-[#1B4D3E]' : 'text-gray-400'}`}>Email</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className={`flex-1 py-2.5 rounded-lg items-center ${mode === 'phone' ? 'bg-white shadow-sm' : ''}`}
            onPress={() => { setMode('phone'); setStep(1); setError(''); }}
          >
            <Text className={`font-bold text-sm ${mode === 'phone' ? 'text-[#1B4D3E]' : 'text-gray-400'}`}>Phone OTP</Text>
          </TouchableOpacity>
        </View>

        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4">
            <Text className="text-red-600 text-sm text-center">{error}</Text>
          </View>
        ) : null}

        {mode === 'email' ? (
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
            <View className="mb-2">
              <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">PASSWORD</Text>
              <TextInput
                className="bg-gray-50 rounded-xl px-4 py-3.5 text-base border border-gray-100"
                placeholder="••••••••"
                placeholderTextColor="#9CA3AF"
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            </View>
            <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password' as any)} className="mb-5">
              <Text className="text-[#5B7A70] text-xs text-right">Forgot password?</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="bg-[#1B4D3E] py-4 rounded-xl items-center flex-row justify-center"
              onPress={handleEmailLogin}
              disabled={loading}
            >
              {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-white font-bold text-lg">Log in</Text>
            </TouchableOpacity>
          </>
        ) : step === 1 ? (
          <>
            {/* Role Selector */}
            <View className="mb-5">
              <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-2 ml-1">LOGIN AS</Text>
              <View className="flex-row gap-2">
                {ROLES.map((r) => (
                  <TouchableOpacity
                    key={r.value}
                    onPress={() => setRole(r.value)}
                    className={`flex-1 py-3 rounded-xl items-center border-2 ${
                      role === r.value ? 'border-[#1B4D3E] bg-[#1B4D3E]/5' : 'border-gray-200 bg-white'
                    }`}
                  >
                    <Text className={`font-bold text-sm ${role === r.value ? 'text-[#1B4D3E]' : 'text-gray-600'}`}>
                      {r.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View className="mb-4">
              <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">MOBILE NUMBER</Text>
              <TextInput
                className="bg-gray-50 rounded-xl px-4 py-3.5 text-lg border border-gray-100"
                placeholder="e.g. 9876543210"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                maxLength={10}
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
          </>
        ) : (
          <>
            <View className="bg-gray-50 p-4 rounded-xl mb-4 border border-gray-100">
              <Text className="text-gray-500 text-sm text-center">
                OTP sent to <Text className="text-[#1B4D3E] font-bold">+91 {phone}</Text>
              </Text>
            </View>
            <View className="mb-4">
              <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">ENTER OTP</Text>
              <TextInput
                className="bg-gray-50 rounded-xl px-4 py-3.5 text-lg tracking-widest text-center border border-gray-100"
                placeholder="000000"
                placeholderTextColor="#9CA3AF"
                keyboardType="number-pad"
                value={otp}
                onChangeText={setOtp}
                maxLength={6}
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
            <TouchableOpacity onPress={() => { setStep(1); setOtp(''); setError(''); }} className="mt-4 items-center">
              <Text className="text-[#1B4D3E] font-bold text-sm">← Change Number</Text>
            </TouchableOpacity>
          </>
        )}

        {/* Signup Link */}
        <TouchableOpacity onPress={() => router.push('/(auth)/signup' as any)} className="mt-6 mb-8 items-center">
          <Text className="text-gray-500 text-sm">
            Don&apos;t have an account? <Text className="text-[#1B4D3E] font-bold">Sign Up</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
