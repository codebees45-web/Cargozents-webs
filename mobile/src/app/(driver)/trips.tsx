import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import api from '../../services/api';
import LoadCard from '@/components/ui/LoadCard';
import EmptyState from '@/components/ui/EmptyState';

export default function DriverTrips() {
  const [trips, setTrips] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const res = await api.get('/shipments/assigned-to-me');
      const all = res.data.shipments || [];
      setTrips(all.filter((s: any) => ['delivered', 'completed', 'rejected', 'cancelled'].includes(s.status)));
    } catch { setTrips([]); }
  };

  useEffect(() => { setTimeout(() => loadData(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await loadData(); setRefreshing(false); };

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}>
      {trips === null ? (
        <ActivityIndicator size="large" color="#1B4D3E" className="mt-10" />
      ) : trips.length === 0 ? (
        <EmptyState title="No trip history" body="Completed and past deliveries will appear here." icon="🗺️" />
      ) : (
        trips.map(trip => <LoadCard key={trip._id} shipment={trip} />)
      )}
      <View className="h-6" />
    </ScrollView>
  );
}
