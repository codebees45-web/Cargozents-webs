import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import api from '../../services/api';
import LoadCard from '@/components/ui/LoadCard';
import EmptyState from '@/components/ui/EmptyState';

const ACTIVE_STATUSES = ['assigned', 'accepted', 'picked_up', 'in_transit'];

export default function DriverLoads() {
  const [loads, setLoads] = useState<any[] | null>(null);
  const [isAvailable, setIsAvailable] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const res = await api.get('/shipments/assigned-to-me');
      const all = res.data.shipments || [];
      setLoads(all.filter((s: any) => ACTIVE_STATUSES.includes(s.status)));
    } catch { setLoads([]); }
  };

  useEffect(() => { setTimeout(() => loadData(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await loadData(); setRefreshing(false); };

  const toggleAvailability = async () => {
    const next = !isAvailable;
    setIsAvailable(next);
    try { await api.patch('/drivers/availability', { isAvailable: next }); }
    catch { setIsAvailable(!next); }
  };

  const awaitingResponse = loads?.filter(s => s.status === 'assigned') || [];
  const inProgress = loads?.filter(s => s.status !== 'assigned') || [];

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}>
      {/* Availability */}
      <View className="bg-white p-4 rounded-2xl border border-gray-100 mb-6">
        <View className="flex-row justify-between items-center">
          <View>
            <Text className="text-[10px] font-bold tracking-wider text-gray-400">AVAILABILITY</Text>
            <Text className="text-sm text-gray-600 mt-1">{isAvailable ? "You're visible for new loads" : "You're not accepting loads"}</Text>
          </View>
          <TouchableOpacity onPress={toggleAvailability} className={`rounded-xl px-5 py-2.5 ${isAvailable ? 'bg-emerald-500' : 'border border-gray-300'}`}>
            <Text className={`font-bold text-sm ${isAvailable ? 'text-white' : 'text-gray-600'}`}>{isAvailable ? '✓ Available' : 'Go Available'}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Awaiting Response */}
      <Text className="font-bold text-lg text-[#1B4D3E] mb-3">Awaiting Your Response</Text>
      {loads === null ? <ActivityIndicator color="#1B4D3E" /> : awaitingResponse.length === 0 ? (
        <EmptyState title="Nothing waiting" body="When admin assigns you a load, it'll show up here." icon="📭" />
      ) : (
        awaitingResponse.map(s => (
          <LoadCard key={s._id} shipment={s} showActions onPress={() => router.push({ pathname: '/(driver)/load-detail' as any, params: { id: s._id } })}
            onAccept={async () => { try { await api.patch(`/shipments/${s._id}/accept`); loadData(); } catch {} }}
            onReject={async () => { try { await api.patch(`/shipments/${s._id}/reject`); loadData(); } catch {} }}
          />
        ))
      )}

      {/* In Progress */}
      <Text className="font-bold text-lg text-[#1B4D3E] mt-6 mb-3">In Progress</Text>
      {loads === null ? <ActivityIndicator color="#1B4D3E" /> : inProgress.length === 0 ? (
        <EmptyState title="No active loads" body="Loads you've accepted will appear here until delivered." icon="🚚" />
      ) : (
        inProgress.map(s => (
          <LoadCard key={s._id} shipment={s} onPress={() => router.push({ pathname: '/(driver)/load-detail' as any, params: { id: s._id } })} />
        ))
      )}
      <View className="h-10" />
    </ScrollView>
  );
}
