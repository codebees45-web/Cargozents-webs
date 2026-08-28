import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: { label: string; onPress: () => void };
}

export default function SectionHeader({ title, subtitle, action }: SectionHeaderProps) {
  return (
    <View className="flex-row items-start justify-between mb-3">
      <View className="flex-1">
        <Text className="text-base font-bold text-primary">{title}</Text>
        {!!subtitle && <Text className="text-xs text-muted mt-0.5">{subtitle}</Text>}
      </View>
      {action && (
        <TouchableOpacity onPress={action.onPress} className="bg-primary/10 px-3 py-1.5 rounded-xl ml-2">
          <Text className="text-xs font-bold text-primary">{action.label}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
