import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import api from '../../services/api';
import FilterTabs from '@/components/ui/FilterTabs';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';

const FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Delivered', value: 'delivered' },
];

export default function ShipperOrders() {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/orders/shipper');
      setOrders(res.data.orders || res.data || []);
    } catch { setOrders([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const updateStatus = async (id: string, status: string) => {
    try {
      await api.patch(`/orders/${id}/status`, { status });
      load();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update order');
    }
  };

  const filtered = filter === 'all' ? (orders || []) : (orders || []).filter(o => o.status === filter);

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        <FilterTabs options={FILTERS} selected={filter} onSelect={setFilter} />

        {orders === null ? (
          <ActivityIndicator color="#1B4D3E" className="mt-10" />
        ) : filtered.length === 0 ? (
          <EmptyState title="No orders" body="No orders match this filter." icon="📋" />
        ) : (
          filtered.map(o => (
            <View key={o._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10 shadow-sm shadow-primary/5">
              <View className="flex-row justify-between items-start mb-3">
                <View className="flex-1">
                  <Text className="font-bold text-primary text-base">#{o._id?.slice(-6).toUpperCase()}</Text>
                  <Text className="text-muted text-xs mt-0.5">
                    {o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN') : ''}
                  </Text>
                </View>
                <StatusBadge status={o.status || 'pending'} />
              </View>
              {!!o.buyer?.name && (
                <View className="bg-secondary/30 rounded-xl px-3 py-2 mb-3">
                  <Text className="text-xs text-muted">Buyer</Text>
                  <Text className="font-bold text-primary text-sm">{o.buyer.name}</Text>
                </View>
              )}
              <View className="flex-row gap-2 flex-wrap mb-3">
                {!!o.totalAmount && (
                  <View className="bg-success/10 px-2.5 py-1 rounded-lg">
                    <Text className="text-[10px] font-bold text-success">?{o.totalAmount?.toLocaleString('en-IN')}</Text>
                  </View>
                )}
                {!!o.items?.length && (
                  <View className="bg-secondary/40 px-2.5 py-1 rounded-lg">
                    <Text className="text-[10px] font-bold text-primary">{o.items.length} item{o.items.length > 1 ? 's' : ''}</Text>
                  </View>
                )}
              </View>
              {o.status === 'pending' && (
                <View className="flex-row gap-2">
                  <TouchableOpacity
                    className="flex-1 bg-success/10 border border-success/30 py-2.5 rounded-xl items-center"
                    onPress={() => updateStatus(o._id, 'accepted')}
                  >
                    <Text className="font-bold text-success text-sm">? Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    className="flex-1 bg-red-50 border border-red-200 py-2.5 rounded-xl items-center"
                    onPress={() => updateStatus(o._id, 'rejected')}
                  >
                    <Text className="font-bold text-red-500 text-sm">? Reject</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
