import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

export default function ShipperNotifications() {
  const [notifications, setNotifications] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications || res.data || []);
    } catch { setNotifications([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const markRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications(prev => prev?.map(n => n._id === id ? { ...n, isRead: true } : n) || []);
    } catch {}
  };

  const markAll = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications(prev => prev?.map(n => ({ ...n, isRead: true })) || []);
    } catch {}
  };

  const unreadCount = notifications?.filter(n => !n.isRead).length ?? 0;

  return (
    <View className="flex-1 bg-gray-50">
      {unreadCount > 0 && (
        <View className="bg-white border-b border-primary/10 px-4 py-2 flex-row justify-between items-center">
          <Text className="text-sm text-muted">{unreadCount} unread</Text>
          <TouchableOpacity onPress={markAll} className="bg-primary/10 px-3 py-1.5 rounded-xl">
            <Text className="text-xs font-bold text-primary">Mark All Read</Text>
          </TouchableOpacity>
        </View>
      )}
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {notifications === null ? (
          <ActivityIndicator color="#1B4D3E" className="mt-10" />
        ) : notifications.length === 0 ? (
          <EmptyState title="All clear!" body="No notifications right now." icon="🔔" />
        ) : (
          notifications.map(n => (
            <TouchableOpacity
              key={n._id}
              onPress={() => !n.isRead && markRead(n._id)}
              className={`rounded-2xl p-4 mb-3 border ${n.isRead ? 'bg-white border-primary/10' : 'bg-mint border-primary/20'}`}
            >
              <View className="flex-row items-start gap-3">
                <View className={`w-8 h-8 rounded-full items-center justify-center ${n.isRead ? 'bg-gray-100' : 'bg-primary/10'}`}>
                  <Text className="text-base">🔔</Text>
                </View>
                <View className="flex-1">
                  <Text className={`font-bold text-sm ${n.isRead ? 'text-gray-600' : 'text-primary'}`}>{n.title || 'Notification'}</Text>
                  <Text className="text-muted text-xs mt-1">{n.message || n.body || ''}</Text>
                  <Text className="text-[10px] text-gray-400 mt-1.5">
                    {n.createdAt ? new Date(n.createdAt).toLocaleString('en-IN') : ''}
                  </Text>
                </View>
                {!n.isRead && <View className="w-2 h-2 bg-primary rounded-full mt-1" />}
              </View>
            </TouchableOpacity>
          ))
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
