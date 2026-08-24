import React from 'react';
import { View, Text, TextInput, TextInputProps } from 'react-native';

interface FormInputProps extends TextInputProps {
  label: string;
  error?: string;
}

export default function FormInput({ label, error, ...props }: FormInputProps) {
  return (
    <View className="mb-4">
      <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">{label}</Text>
      <TextInput
        className={`bg-gray-50 rounded-xl px-4 py-3.5 text-base text-gray-800 ${error ? 'border border-red-300' : 'border border-gray-100'}`}
        placeholderTextColor="#9CA3AF"
        {...props}
      />
      {error && <Text className="text-red-500 text-xs mt-1 ml-1">{error}</Text>}
    </View>
  );
}
