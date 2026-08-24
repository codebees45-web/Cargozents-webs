import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

export default function BuyerNotifications() {
  const [notifications, setNotifications] = useState<any[] | null>(null);
  useEffect(() => {
    api.get('/buyer/notifications')
      .then(res => setNotifications(res.data.notifications || res.data || []))
      .catch(() => setNotifications([]));
  }, []);

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      {notifications === null ? (
        <ActivityIndicator size="large" color="#1B4D3E" className="mt-10" />
      ) : notifications.length === 0 ? (
        <EmptyState title="No notifications" body="You're all caught up!" icon="🔔" />
      ) : (
        notifications.map((n, i) => (
          <View key={n._id || i} className="bg-white p-4 rounded-2xl border border-gray-100 mb-3">
            <Text className="text-sm font-bold text-gray-800">{n.title || n.message}</Text>
            {n.body && <Text className="text-xs text-gray-500 mt-1">{n.body}</Text>}
            {n.createdAt && (
              <Text className="text-[10px] text-gray-400 mt-2">
                {new Date(n.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </Text>
            )}
          </View>
        ))
      )}
      <View className="h-6" />
    </ScrollView>
  );
}
