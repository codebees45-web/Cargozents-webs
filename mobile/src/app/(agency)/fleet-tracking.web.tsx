// fleet-tracking.web.tsx
// react-native-maps does NOT work on web.
// Expo Router automatically picks this file over fleet-tracking.tsx when running on web.
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity } from 'react-native';
import api from '../../services/api';

export default function AgencyFleetTrackingWeb() {
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/agency/fleet-locations');
      setLocations(res.data.locations || res.data || []);
    } catch {
      setLocations([]);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const statusColor = (s: string) =>
    s === 'available' ? 'text-success' : s === 'busy' ? 'text-warning' : 'text-red-500';
  const statusBg = (s: string) =>
    s === 'available' ? 'bg-success/10' : s === 'busy' ? 'bg-warning/10' : 'bg-red-50';

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#1B4D3E" />
        <Text className="mt-4 text-primary font-medium">Loading fleet...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-gray-50"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
    >
      {/* Web map notice */}
      <View className="bg-primary/5 border border-primary/10 mx-4 mt-4 rounded-2xl p-4 mb-4">
        <Text className="text-xl mb-1">???</Text>
        <Text className="font-bold text-primary">Live Map</Text>
        <Text className="text-muted text-sm mt-1">
          Interactive map is available in the native mobile app. Here you can see real-time truck location data as a list.
        </Text>
        <TouchableOpacity onPress={load} className="bg-primary/10 self-start mt-3 px-3 py-2 rounded-xl">
          <Text className="text-primary font-bold text-xs">? Refresh Locations</Text>
        </TouchableOpacity>
      </View>

      <View className="px-4">
        <Text className="font-bold text-lg text-primary mb-3">
          {locations.length} Truck{locations.length !== 1 ? 's' : ''} Tracked
        </Text>

        {locations.length === 0 ? (
          <View className="bg-white rounded-2xl p-6 items-center border border-primary/10">
            <Text className="text-4xl mb-3">??</Text>
            <Text className="font-bold text-primary text-base">No Active Trucks</Text>
            <Text className="text-muted text-sm text-center mt-2">
              Location data appears here when drivers are sharing their live location.
            </Text>
          </View>
        ) : (
          locations.map(loc => (
            <View key={loc._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10 shadow-sm shadow-primary/5">
              <View className="flex-row items-center">
                <View className="w-12 h-12 bg-primary rounded-full items-center justify-center mr-3">
                  <Text className="text-xl">??</Text>
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-primary text-base">{loc.vehicleNumber}</Text>
                  <Text className="text-muted text-xs">{loc.truckType}</Text>
                  {loc.driver?.name && (
                    <Text className="text-muted text-xs mt-0.5">?? {loc.driver.name}</Text>
                  )}
                </View>
                <View className={`px-2.5 py-1 rounded-full ${statusBg(loc.status || 'active')}`}>
                  <Text className={`text-[10px] font-bold capitalize ${statusColor(loc.status || 'active')}`}>
                    {loc.status || 'active'}
                  </Text>
                </View>
              </View>

              {/* Coordinates as text fallback */}
              {loc.latitude && loc.longitude && (
                <View className="mt-3 bg-gray-50 rounded-xl px-3 py-2">
                  <Text className="text-[10px] font-bold text-muted tracking-wider mb-1">LAST KNOWN LOCATION</Text>
                  <Text className="text-xs text-primary font-mono">
                    {loc.latitude.toFixed(4)}°N, {loc.longitude.toFixed(4)}°E
                  </Text>
                </View>
              )}
            </View>
          ))
        )}
      </View>
      <View className="h-10" />
    </ScrollView>
  );
}
