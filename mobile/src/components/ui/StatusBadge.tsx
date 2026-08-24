import React from 'react';
import { View, Text } from 'react-native';

const STATUS_CONFIG: Record<string, { bg: string; text: string; label: string }> = {
  pending: { bg: 'bg-amber-50', text: 'text-amber-700', label: 'PENDING' },
  assigned: { bg: 'bg-blue-50', text: 'text-blue-700', label: 'ASSIGNED' },
  accepted: { bg: 'bg-emerald-50', text: 'text-emerald-700', label: 'ACCEPTED' },
  picked_up: { bg: 'bg-indigo-50', text: 'text-indigo-700', label: 'PICKED UP' },
  in_transit: { bg: 'bg-purple-50', text: 'text-purple-700', label: 'IN TRANSIT' },
  delivered: { bg: 'bg-green-50', text: 'text-green-700', label: 'DELIVERED' },
  cancelled: { bg: 'bg-red-50', text: 'text-red-600', label: 'CANCELLED' },
  rejected: { bg: 'bg-red-50', text: 'text-red-600', label: 'REJECTED' },
  confirmed: { bg: 'bg-emerald-50', text: 'text-emerald-700', label: 'CONFIRMED' },
  completed: { bg: 'bg-green-50', text: 'text-green-700', label: 'COMPLETED' },
  processing: { bg: 'bg-blue-50', text: 'text-blue-700', label: 'PROCESSING' },
};

interface StatusBadgeProps {
  status: string;
}

export default function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status] || { bg: 'bg-gray-100', text: 'text-gray-600', label: status?.replace('_', ' ')?.toUpperCase() || 'UNKNOWN' };

  return (
    <View className={`${config.bg} px-2.5 py-1 rounded-full`}>
      <Text className={`${config.text} text-[10px] font-bold`}>{config.label}</Text>
    </View>
  );
}
