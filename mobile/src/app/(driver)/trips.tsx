import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import api from '../../services/api';

export default function DriverTripsScreen() {
  const [trips, setTrips] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchTrips = async () => {
    try {
      const res = await api.get('/shipments/assigned-to-me');
      const all = res.data.shipments || [];
      setTrips(all.filter((s: any) => ['delivered', 'rejected', 'cancelled'].includes(s.status)));
    } catch {
      setTrips([]);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchTrips(); }, []);

  const onRefresh = () => { setRefreshing(true); fetchTrips(); };

  const STATUS_COLORS: Record<string, string> = {
    delivered: 'bg-emerald-100 text-emerald-700',
    rejected: 'bg-red-100 text-red-700',
    cancelled: 'bg-gray-100 text-gray-600',
  };

  if (trips === null) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#1B4D3E" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 py-5"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        <Text className="text-2xl font-bold text-[#1B4D3E] mb-1">Trip History</Text>
        <Text className="text-gray-500 text-sm mb-5">Your completed and closed-out loads</Text>

        {trips.length === 0 ? (
          <View className="bg-white p-8 rounded-2xl items-center border border-gray-100 mt-4">
            <Text className="text-3xl mb-3">🗺️</Text>
            <Text className="font-bold text-[#1B4D3E] text-base mb-1">No trips yet</Text>
            <Text className="text-gray-500 text-sm text-center">
              Once you complete a delivery, it'll show up here.
            </Text>
          </View>
        ) : (
          trips.map((trip) => {
            const colorCls = STATUS_COLORS[trip.status] || 'bg-gray-100 text-gray-600';
            return (
              <TouchableOpacity
                key={trip._id}
                className="bg-white p-4 rounded-2xl border border-gray-100 mb-3"
                onPress={() => router.push({ pathname: '/(driver)/load-detail' as any, params: { id: trip._id } })}
              >
                <View className="flex-row justify-between items-start mb-2">
                  <View className="flex-1 mr-3">
                    <Text className="text-[10px] text-gray-500 font-bold">
                      {trip.pickup?.city || trip.pickup?.address} → {trip.delivery?.city || trip.delivery?.address}
                    </Text>
                    <Text className="text-sm text-[#1B4D3E] mt-1">
                      {trip.materialType || trip.goodsType} • {trip.weight}T
                      {trip.isBackhaulMatch && <Text className="text-emerald-500"> BACKHAUL</Text>}
                    </Text>
                    <Text className="text-[10px] text-gray-400 mt-1">
                      {new Date(trip.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="font-bold text-lg text-[#1B4D3E]">
                      ₹{trip.pricing?.finalPrice || trip.pricing?.estimatedPrice || 0}
                    </Text>
                    <View className={`px-2 py-0.5 rounded mt-1 ${colorCls.split(' ')[0]}`}>
                      <Text className={`text-[9px] font-extrabold uppercase ${colorCls.split(' ')[1]}`}>
                        {trip.status}
                      </Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
