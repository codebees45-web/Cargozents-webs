import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import api from '../../services/api';
import FilterTabs from '@/components/ui/FilterTabs';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';

const FILTERS = [{ label: 'All', value: 'all' }, { label: 'Pending', value: 'pending' }, { label: 'Approved', value: 'approved' }, { label: 'Rejected', value: 'rejected' }];

export default function AdminPrebookings() {
  const [prebookings, setPrebookings] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/admin/prebookings');
      setPrebookings(res.data.prebookings || res.data || []);
    } catch { setPrebookings([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const approve = (id: string) => {
    Alert.alert('Approve', 'Approve this pre-booking?', [
      { text: 'Cancel' },
      { text: 'Approve', onPress: async () => {
        try { await api.patch(`/admin/prebookings/${id}/approve`); load(); } catch {}
      }},
    ]);
  };

  const reject = (id: string) => {
    Alert.alert('Reject', 'Reject this pre-booking?', [
      { text: 'Cancel' },
      { text: 'Reject', style: 'destructive', onPress: async () => {
        try { await api.patch(`/admin/prebookings/${id}/reject`); load(); } catch {}
      }},
    ]);
  };

  const filtered = filter === 'all' ? (prebookings || []) : (prebookings || []).filter(pb => pb.status === filter);

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        <FilterTabs options={FILTERS} selected={filter} onSelect={setFilter} />
        {prebookings === null ? <ActivityIndicator color="#1B4D3E" className="mt-10" /> :
         filtered.length === 0 ? <EmptyState title="No pre-bookings" body="No pre-bookings match." icon="??" /> :
         filtered.map(pb => (
          <View key={pb._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10">
            <View className="flex-row justify-between items-start mb-2">
              <View className="flex-1">
                <Text className="font-bold text-primary">{pb.pickupCity || pb.pickup?.city} ? {pb.dropCity || pb.drop?.city}</Text>
                <Text className="text-muted text-xs">{pb.user?.name || pb.userName || 'Unknown User'} · {pb.role || ''}</Text>
                <Text className="text-muted text-xs mt-0.5">?? {pb.date ? new Date(pb.date).toLocaleDateString('en-IN') : '—'}</Text>
              </View>
              <StatusBadge status={pb.status || 'pending'} />
            </View>
            {pb.status === 'pending' && (
              <View className="flex-row gap-2 mt-2">
                <TouchableOpacity className="flex-1 bg-success/10 border border-success/30 py-2 rounded-xl items-center" onPress={() => approve(pb._id)}>
                  <Text className="font-bold text-success text-sm">? Approve</Text>
                </TouchableOpacity>
                <TouchableOpacity className="flex-1 bg-red-50 border border-red-200 py-2 rounded-xl items-center" onPress={() => reject(pb._id)}>
                  <Text className="font-bold text-red-500 text-sm">? Reject</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
