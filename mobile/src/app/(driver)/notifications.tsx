import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import api from '../../services/api';

interface Notification {
  _id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

const ICON_MAP: Record<string, string> = {
  load_assigned: '🚛',
  status_update: '📦',
  document_verified: '✅',
  payment: '💰',
  route_update: '🗺️',
  default: '🔔',
};

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function DriverNotificationsScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = async () => {
    try {
      const res = await api.get('/notifications/my');
      setNotifications(res.data.notifications || res.data || []);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleDismiss = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n._id !== id));
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#1B4D3E" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 py-5"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        <Text className="text-2xl font-bold text-[#1B4D3E] mb-1">Alerts</Text>
        <Text className="text-gray-500 text-sm mb-5">Live updates on your loads and assignments</Text>

        {notifications.length === 0 ? (
          <View className="bg-white p-10 rounded-2xl items-center border border-gray-100 mt-4">
            <Text className="text-3xl mb-3">🎉</Text>
            <Text className="font-bold text-[#1B4D3E] text-base mb-1">All caught up!</Text>
            <Text className="text-gray-500 text-sm text-center">
              You've read all your notifications.
            </Text>
          </View>
        ) : (
          notifications.map((notif) => {
            const icon = ICON_MAP[notif.type] || ICON_MAP.default;
            const isUrgent = notif.type === 'load_assigned';

            return (
              <View
                key={notif._id}
                className={`bg-white p-4 rounded-2xl border mb-3 ${
                  isUrgent ? 'border-l-4 border-l-red-400 border-gray-100' : 'border-gray-100'
                }`}
              >
                <View className="flex-row items-start">
                  <View className="bg-blue-50 p-2 rounded-xl mr-3 mt-0.5">
                    <Text className="text-base">{icon}</Text>
                  </View>
                  <View className="flex-1">
                    <View className="flex-row justify-between items-center mb-1">
                      <View className="flex-row items-center flex-1 mr-2">
                        <Text className="font-bold text-[#1B4D3E] text-sm" numberOfLines={1}>
                          {notif.title}
                        </Text>
                        {isUrgent && (
                          <View className="bg-red-100 px-1.5 py-0.5 rounded ml-2">
                            <Text className="text-red-700 text-[9px] font-extrabold">URGENT</Text>
                          </View>
                        )}
                      </View>
                      <Text className="text-gray-400 text-[10px] font-medium">
                        {timeAgo(notif.createdAt)}
                      </Text>
                    </View>
                    <Text className="text-gray-600 text-xs leading-5 mb-3">{notif.message}</Text>
                    <TouchableOpacity
                      onPress={() => handleDismiss(notif._id)}
                      className="self-end bg-emerald-50 px-3 py-1.5 rounded-lg"
                    >
                      <Text className="text-emerald-700 text-[11px] font-bold">✓ Mark read</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
