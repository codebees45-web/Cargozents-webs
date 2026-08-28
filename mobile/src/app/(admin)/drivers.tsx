import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, Alert, TextInput } from 'react-native';
import api from '../../services/api';
import FilterTabs from '@/components/ui/FilterTabs';
import EmptyState from '@/components/ui/EmptyState';

const FILTERS = [{ label: 'All', value: 'all' }, { label: 'Verified', value: 'verified' }, { label: 'Pending', value: 'pending' }, { label: 'Suspended', value: 'suspended' }];

export default function AdminDrivers() {
  const [drivers, setDrivers] = useState<any[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/admin/drivers');
      setDrivers(res.data.drivers || res.data || []);
    } catch { setDrivers([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const verify = async (id: string, name: string) => {
    Alert.alert('Verify Driver', `Verify ${name}?`, [
      { text: 'Cancel' },
      { text: 'Verify', onPress: async () => {
        try { await api.patch(`/admin/drivers/${id}/verify`); load(); } catch {}
      }},
    ]);
  };

  const suspend = async (id: string, name: string) => {
    Alert.alert('Suspend Driver', `Suspend ${name}?`, [
      { text: 'Cancel' },
      { text: 'Suspend', style: 'destructive', onPress: async () => {
        try { await api.patch(`/admin/drivers/${id}/suspend`); load(); } catch {}
      }},
    ]);
  };

  const filtered = (drivers || []).filter(d => {
    const matchFilter = filter === 'all' || d.status === filter || d.driverProfile?.verificationStatus === filter;
    const matchSearch = !search || d.name?.toLowerCase().includes(search.toLowerCase()) || d.phone?.includes(search);
    return matchFilter && matchSearch;
  });

  return (
    <View className="flex-1 bg-gray-50">
      <View className="px-4 pt-4 pb-2 bg-white border-b border-primary/10">
        <TextInput
          className="bg-gray-50 rounded-xl px-4 py-3 border border-primary/10 text-sm"
          placeholder="Search by name or phone..."
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={setSearch}
        />
      </View>
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        <FilterTabs options={FILTERS} selected={filter} onSelect={setFilter} />
        {drivers === null ? <ActivityIndicator color="#1B4D3E" className="mt-10" /> :
         filtered.length === 0 ? <EmptyState title="No drivers" body="No drivers match." icon="👤" /> :
         filtered.map(d => (
          <View key={d._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10">
            <View className="flex-row items-center mb-3">
              <View className="w-12 h-12 rounded-full bg-primary items-center justify-center mr-3">
                <Text className="text-white font-bold text-lg">{d.name?.[0]?.toUpperCase() || '?'}</Text>
              </View>
              <View className="flex-1">
                <Text className="font-bold text-primary">{d.name}</Text>
                <Text className="text-muted text-xs">{d.phone || d.email}</Text>
                <View className="flex-row gap-2 mt-1">
                  <View className={`px-2 py-0.5 rounded-full ${d.status === 'verified' || d.driverProfile?.verificationStatus === 'verified' ? 'bg-success/10' : 'bg-warning/10'}`}>
                    <Text className={`text-[9px] font-bold capitalize ${d.status === 'verified' || d.driverProfile?.verificationStatus === 'verified' ? 'text-success' : 'text-warning'}`}>
                      {d.status || d.driverProfile?.verificationStatus || 'pending'}
                    </Text>
                  </View>
                  {d.driverProfile?.isAvailable !== undefined && (
                    <View className={`px-2 py-0.5 rounded-full ${d.driverProfile.isAvailable ? 'bg-blue-50' : 'bg-gray-100'}`}>
                      <Text className={`text-[9px] font-bold ${d.driverProfile.isAvailable ? 'text-blue-600' : 'text-muted'}`}>
                        {d.driverProfile.isAvailable ? 'Available' : 'Unavailable'}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>
            <View className="flex-row gap-2">
              {(d.status !== 'verified' && d.driverProfile?.verificationStatus !== 'verified') && (
                <TouchableOpacity className="flex-1 bg-success/10 border border-success/30 py-2 rounded-xl items-center" onPress={() => verify(d._id, d.name)}>
                  <Text className="font-bold text-success text-xs">? Verify</Text>
                </TouchableOpacity>
              )}
              {d.status !== 'suspended' && (
                <TouchableOpacity className="flex-1 bg-red-50 border border-red-200 py-2 rounded-xl items-center" onPress={() => suspend(d._id, d.name)}>
                  <Text className="font-bold text-red-500 text-xs">? Suspend</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
