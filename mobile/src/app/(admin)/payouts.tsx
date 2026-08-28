import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import api from '../../services/api';
import FilterTabs from '@/components/ui/FilterTabs';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';

const FILTERS = [{ label: 'All', value: 'all' }, { label: 'Pending', value: 'pending' }, { label: 'Processed', value: 'processed' }];

export default function AdminPayouts() {
  const [payouts, setPayouts] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await api.get('/admin/payouts');
      setPayouts(res.data.payouts || res.data || []);
    } catch { setPayouts([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const processPayout = async (id: string, amount: number, driverName: string) => {
    Alert.alert('Process Payout', `Process ?${amount?.toLocaleString('en-IN')} for ${driverName}?`, [
      { text: 'Cancel' },
      { text: 'Process', onPress: async () => {
        try {
          setProcessing(id);
          await api.patch(`/admin/payouts/${id}/process`);
          load();
        } catch (err: any) { Alert.alert('Error', err.response?.data?.message || 'Failed');
        } finally { setProcessing(null); }
      }},
    ]);
  };

  const filtered = filter === 'all' ? (payouts || []) : (payouts || []).filter(p => p.status === filter);

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        <FilterTabs options={FILTERS} selected={filter} onSelect={setFilter} />
        {payouts === null ? <ActivityIndicator color="#1B4D3E" className="mt-10" /> :
         filtered.length === 0 ? <EmptyState title="No payouts" body="No pending payouts." icon="??" /> :
         filtered.map(p => (
          <View key={p._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10">
            <View className="flex-row justify-between items-start mb-2">
              <View className="flex-1">
                <Text className="font-bold text-primary">{p.driver?.name || 'Unknown Driver'}</Text>
                <Text className="text-muted text-xs">{p.driver?.phone || ''}</Text>
              </View>
              <StatusBadge status={p.status || 'pending'} />
            </View>
            <View className="flex-row justify-between items-center">
              <Text className="text-2xl font-bold text-primary">?{p.amount?.toLocaleString('en-IN') || '0'}</Text>
              {p.status === 'pending' && (
                <TouchableOpacity
                  className="bg-success/10 border border-success/30 px-4 py-2 rounded-xl"
                  onPress={() => processPayout(p._id, p.amount, p.driver?.name)}
                  disabled={processing === p._id}
                >
                  {processing === p._id ? <ActivityIndicator color="#10B981" size="small" /> :
                   <Text className="font-bold text-success text-sm">Process ?</Text>}
                </TouchableOpacity>
              )}
            </View>
            <Text className="text-muted text-xs mt-2">
              {p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-IN') : ''}
            </Text>
          </View>
        ))}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
