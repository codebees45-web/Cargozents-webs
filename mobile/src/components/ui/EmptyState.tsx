import React from 'react';
import { View, Text } from 'react-native';

interface EmptyStateProps {
  title: string;
  body?: string;
  icon?: string;
}

export default function EmptyState({ title, body, icon = '📭' }: EmptyStateProps) {
  return (
    <View className="bg-white p-8 rounded-2xl items-center border border-gray-100">
      <Text className="text-3xl mb-3">{icon}</Text>
      <Text className="text-gray-700 font-bold text-center text-base">{title}</Text>
      {body && <Text className="text-gray-400 text-sm text-center mt-2 leading-5">{body}</Text>}
    </View>
  );
}
