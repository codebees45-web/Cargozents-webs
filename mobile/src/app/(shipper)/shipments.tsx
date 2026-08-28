import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import api from '../../services/api';
import ShipmentCard from '@/components/ui/ShipmentCard';
import FilterTabs from '@/components/ui/FilterTabs';
import EmptyState from '@/components/ui/EmptyState';

const FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Requested', value: 'requested' },
  { label: 'Assigned', value: 'assigned' },
  { label: 'In Transit', value: 'in_transit' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Cancelled', value: 'cancelled' },
];

export default function ShipperShipments() {
  const [shipments, setShipments] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/shipments/my');
      setShipments(res.data.shipments || res.data || []);
    } catch { setShipments([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const filtered = filter === 'all' ? (shipments || []) : (shipments || []).filter(s => s.status === filter);

  const filtersWithCount = FILTERS.map(f => ({
    ...f,
    count: f.value === 'all' ? shipments?.length : shipments?.filter(s => s.status === f.value).length,
  }));

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        <FilterTabs options={filtersWithCount as any} selected={filter} onSelect={setFilter} />

        {shipments === null ? (
          <ActivityIndicator color="#1B4D3E" className="mt-10" />
        ) : filtered.length === 0 ? (
          <EmptyState title="No shipments" body="No shipments match this filter." icon="📦" />
        ) : (
          filtered.map(s => (
            <ShipmentCard key={s._id} shipment={s} showDriver onPress={() => {}} />
          ))
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
