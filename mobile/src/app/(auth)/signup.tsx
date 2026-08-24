import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { registerUser } from '../../services/authService';

const ROLES = [
  { value: 'buyer', label: '📦 Buyer', desc: 'Ship goods' },
  { value: 'driver', label: '🚛 Driver', desc: 'Deliver loads' },
];

export default function SignupScreen() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'buyer',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const update = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const validate = () => {
    if (!form.name.trim()) return 'Please enter your name';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      return 'Please enter a valid email';
    if (!form.phone.trim() || !/^\d{10}$/.test(form.phone))
      return 'Please enter a valid 10-digit phone number';
    if (!form.password || form.password.length < 6)
      return 'Password must be at least 6 characters';
    return '';
  };

  const handleSubmit = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError('');
    try {
      await registerUser(form);
      Alert.alert(
        'Account Created!',
        'Your account has been registered. Please login with your phone number to verify via OTP.',
        [{ text: 'Go to Login', onPress: () => router.replace('/(auth)/login') }]
      );
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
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
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View className="mb-8 items-center">
          <Text className="text-3xl font-bold text-[#1B4D3E] mb-1">Create Account</Text>
          <Text className="text-gray-500 text-center text-sm">
            Join CargoZents to manage your freight logistics
          </Text>
        </View>

        {/* Role Selector */}
        <View className="mb-5">
          <Text className="text-xs font-bold text-gray-500 mb-2 ml-1">I AM A</Text>
          <View className="flex-row gap-3">
            {ROLES.map((r) => (
              <TouchableOpacity
                key={r.value}
                onPress={() => update('role', r.value)}
                className={`flex-1 p-4 rounded-2xl border-2 items-center ${
                  form.role === r.value
                    ? 'border-[#1B4D3E] bg-[#1B4D3E]/5'
                    : 'border-gray-200 bg-white'
                }`}
              >
                <Text className="text-xl mb-1">{r.label.split(' ')[0]}</Text>
                <Text
                  className={`font-bold text-sm ${
                    form.role === r.value ? 'text-[#1B4D3E]' : 'text-gray-700'
                  }`}
                >
                  {r.label.split(' ')[1]}
                </Text>
                <Text className="text-[10px] text-gray-400 mt-0.5">{r.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Form Fields */}
        <View className="mb-4">
          <Text className="text-xs font-bold text-gray-500 mb-1 ml-1">FULL NAME</Text>
          <TextInput
            className="bg-gray-100 rounded-xl px-4 py-3.5 text-base"
            placeholder="e.g. Ramesh Kumar"
            value={form.name}
            onChangeText={(t) => update('name', t)}
            autoCapitalize="words"
          />
        </View>

        <View className="mb-4">
          <Text className="text-xs font-bold text-gray-500 mb-1 ml-1">EMAIL</Text>
          <TextInput
            className="bg-gray-100 rounded-xl px-4 py-3.5 text-base"
            placeholder="you@example.com"
            value={form.email}
            onChangeText={(t) => update('email', t)}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <View className="mb-4">
          <Text className="text-xs font-bold text-gray-500 mb-1 ml-1">MOBILE NUMBER</Text>
          <TextInput
            className="bg-gray-100 rounded-xl px-4 py-3.5 text-base"
            placeholder="9876543210"
            value={form.phone}
            onChangeText={(t) => update('phone', t)}
            keyboardType="phone-pad"
            maxLength={10}
          />
        </View>

        <View className="mb-5">
          <Text className="text-xs font-bold text-gray-500 mb-1 ml-1">PASSWORD</Text>
          <TextInput
            className="bg-gray-100 rounded-xl px-4 py-3.5 text-base"
            placeholder="Min. 6 characters"
            value={form.password}
            onChangeText={(t) => update('password', t)}
            secureTextEntry
          />
        </View>

        {/* Error */}
        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4">
            <Text className="text-red-600 text-sm text-center">{error}</Text>
          </View>
        ) : null}

        {/* Submit */}
        <TouchableOpacity
          className="bg-[#1B4D3E] py-4 rounded-xl items-center flex-row justify-center mb-5 shadow-md"
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
          <Text className="text-white font-bold text-lg">Create Account</Text>
        </TouchableOpacity>

        {/* Login Link */}
        <TouchableOpacity onPress={() => router.push('/(auth)/login')} className="items-center">
          <Text className="text-gray-500 text-sm">
            Already have an account?{' '}
            <Text className="text-[#1B4D3E] font-bold">Log In</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
