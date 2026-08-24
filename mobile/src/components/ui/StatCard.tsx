import React from 'react';
import { View, Text } from 'react-native';

interface StatCardProps {
  label: string;
  value: string | number;
  color?: string;
}

export default function StatCard({ label, value, color = '#1B4D3E' }: StatCardProps) {
  return (
    <View className="flex-1 bg-white p-4 rounded-2xl border border-gray-100" style={{ shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1 }}>
      <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1">{label}</Text>
      <Text className="text-2xl font-bold" style={{ color }}>{value}</Text>
    </View>
  );
}
