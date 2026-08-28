import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

export default function AgencyDrivers() {
  const [drivers, setDrivers] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/agency/drivers');
      setDrivers(res.data.drivers || res.data || []);
    } catch { setDrivers([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const removeDriver = (id: string, name: string) => {
    Alert.alert('Remove Driver', `Remove ${name} from your agency?`, [
      { text: 'Cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try { await api.delete(`/agency/drivers/${id}`); load(); } catch {}
      }},
    ]);
  };

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {drivers === null ? (
          <ActivityIndicator color="#1B4D3E" className="mt-10" />
        ) : drivers.length === 0 ? (
          <EmptyState title="No drivers" body="No drivers are associated with your agency yet." icon="??" />
        ) : (
          drivers.map(d => (
            <View key={d._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10 shadow-sm shadow-primary/5">
              <View className="flex-row items-center">
                <View className="w-12 h-12 rounded-full bg-primary items-center justify-center mr-3">
                  <Text className="text-white font-bold text-lg">{d.name?.[0]?.toUpperCase() || '?'}</Text>
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-primary text-base">{d.name}</Text>
                  <Text className="text-muted text-xs">{d.phone || d.email}</Text>
                  <View className="flex-row gap-2 mt-1">
                    {d.driverProfile?.isAvailable !== undefined && (
                      <View className={`px-2 py-0.5 rounded-full ${d.driverProfile.isAvailable ? 'bg-success/10' : 'bg-gray-100'}`}>
                        <Text className={`text-[9px] font-bold ${d.driverProfile.isAvailable ? 'text-success' : 'text-muted'}`}>
                          {d.driverProfile.isAvailable ? 'Available' : 'Busy'}
                        </Text>
                      </View>
                    )}
                    {d.driverProfile?.rating !== undefined && (
                      <View className="bg-warning/10 px-2 py-0.5 rounded-full">
                        <Text className="text-[9px] font-bold text-warning">? {d.driverProfile.rating.toFixed(1)}</Text>
                      </View>
                    )}
                  </View>
                </View>
                <TouchableOpacity onPress={() => removeDriver(d._id, d.name)} className="bg-red-50 p-2 rounded-xl">
                  <Text className="text-red-500 text-xs font-bold">Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
