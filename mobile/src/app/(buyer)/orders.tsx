import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import api from '../../services/api';
import LoadCard from '@/components/ui/LoadCard';
import EmptyState from '@/components/ui/EmptyState';

const FILTERS = ['all', 'pending', 'in_transit', 'delivered', 'cancelled'];

export default function BuyerOrders() {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const loadOrders = async () => {
    try {
      const res = await api.get('/shipments');
      setOrders(res.data.shipments || []);
    } catch { setOrders([]); }
  };

  useEffect(() => { setTimeout(() => loadOrders(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await loadOrders(); setRefreshing(false); };

  const filtered = orders?.filter(o => filter === 'all' || o.status === filter) || [];

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView className="flex-1" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}>
        {/* Filter pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="px-4 py-3">
          {FILTERS.map(f => (
            <TouchableOpacity
              key={f}
              onPress={() => setFilter(f)}
              className={`mr-2 px-4 py-2 rounded-full ${filter === f ? 'bg-[#1B4D3E]' : 'bg-white border border-gray-200'}`}
            >
              <Text className={`text-xs font-bold ${filter === f ? 'text-white' : 'text-gray-500'}`}>
                {f === 'all' ? 'All' : f.replace('_', ' ').toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View className="px-4 pb-6">
          {orders === null ? (
            <ActivityIndicator size="large" color="#1B4D3E" className="mt-10" />
          ) : filtered.length === 0 ? (
            <EmptyState title="No orders found" body="Orders matching this filter will appear here." icon="📋" />
          ) : (
            filtered.map(order => (
              <LoadCard
                key={order._id}
                shipment={order}
                onPress={() => router.push({ pathname: '/(buyer)/order-details' as any, params: { id: order._id } })}
              />
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}
