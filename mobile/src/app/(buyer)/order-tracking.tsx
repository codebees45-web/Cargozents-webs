import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import EmptyState from '@/components/ui/EmptyState';

export default function BuyerOrderTracking() {
  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      <EmptyState
        title="Live Tracking"
        body="Real-time GPS tracking is available on native devices with react-native-maps. This screen shows the driver's live position on the map."
        icon="🗺️"
      />
      <View className="h-6" />
    </ScrollView>
  );
}
