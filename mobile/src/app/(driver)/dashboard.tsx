import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, ActivityIndicator, Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import useLiveLocationSharing from '../../hooks/useLiveLocationSharing';
import api from '../../services/api';

export default function DriverDashboard() {
  const [user, setUser] = useState<any>(null);
  const [loads, setLoads] = useState<any[] | null>(null);
  const locationSharing = useLiveLocationSharing(); // vehicleId should ideally come from user/load data

  useEffect(() => {
    async function loadData() {
      try {
        const userStr = await SecureStore.getItemAsync('cargozents_user');
        if (userStr) {
          setUser(JSON.parse(userStr));
        }
        
        const res = await api.get('/shipments/assigned-to-me');
        setLoads(res.data.shipments || []);
      } catch (err) {
        console.error("Failed to load driver data", err);
        setLoads([]);
      }
    }
    loadData();
  }, []);

  if (!user) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#1B4D3E" />
      </View>
    );
  }

  const activeLoadsCount = loads?.filter(s => ['accepted', 'picked_up', 'in_transit'].includes(s.status)).length || 0;

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-6">
      
      {/* Welcome & Stats */}
      <View className="mb-6">
        <Text className="text-2xl font-bold text-[#1B4D3E]">Welcome, {user.name.split(' ')[0]}</Text>
        <Text className="text-gray-500 mt-1">Ready for your next trip?</Text>
      </View>

      <View className="flex-row gap-4 mb-6">
        <View className="flex-1 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
          <Text className="text-xs font-bold text-gray-500 mb-1">ACTIVE LOADS</Text>
          <Text className="text-2xl font-bold text-[#1B4D3E]">
            {loads === null ? '-' : activeLoadsCount}
          </Text>
        </View>
        <View className="flex-1 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
          <Text className="text-xs font-bold text-gray-500 mb-1">RATING</Text>
          <Text className="text-2xl font-bold text-[#1B4D3E]">
            {user.driverProfile?.rating || "N/A"} ⭐
          </Text>
        </View>
      </View>

      {/* Location Tracking Control */}
      <View className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 mb-8">
        <View className="flex-row justify-between items-center mb-2">
          <View>
            <Text className="font-bold text-lg text-[#1B4D3E]">Live Tracking</Text>
            <Text className="text-gray-500 text-sm mt-1">
              {locationSharing.isSharing ? 'Currently sharing location in background' : 'Tracking is paused'}
            </Text>
          </View>
          <Switch 
            value={locationSharing.isSharing}
            onValueChange={locationSharing.toggle}
            trackColor={{ false: '#d1d5db', true: '#34d399' }}
            thumbColor={locationSharing.isSharing ? '#10b981' : '#f3f4f6'}
          />
        </View>
        
        {locationSharing.error ? (
          <Text className="text-red-500 text-xs mt-2">{locationSharing.error}</Text>
        ) : null}
      </View>

      {/* Active Loads List */}
      <Text className="font-bold text-lg text-[#1B4D3E] mb-4">Assigned Loads</Text>
      
      {loads === null ? (
        <ActivityIndicator color="#1B4D3E" />
      ) : loads.length === 0 ? (
        <View className="bg-white p-6 rounded-2xl items-center border border-gray-100">
          <Text className="text-gray-500">You have no active shipments right now.</Text>
        </View>
      ) : (
        loads.map(load => (
          <View key={load._id} className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 mb-4">
            <View className="flex-row justify-between items-center mb-3">
              <Text className="font-bold text-gray-800 text-lg">₹{load.pricing.finalPrice}</Text>
              <View className="bg-emerald-100 px-3 py-1 rounded-full">
                <Text className="text-emerald-700 text-xs font-bold uppercase">{load.status.replace('_', ' ')}</Text>
              </View>
            </View>
            
            <View className="flex-row items-center mb-2">
              <View className="w-2 h-2 rounded-full bg-green-500 mr-2" />
              <Text className="text-gray-600" numberOfLines={1}>{load.pickup.address}</Text>
            </View>
            <View className="border-l-2 border-gray-200 h-4 ml-1 my-1" />
            <View className="flex-row items-center mt-1 mb-4">
              <View className="w-2 h-2 rounded-full bg-red-500 mr-2" />
              <Text className="text-gray-600" numberOfLines={1}>{load.delivery.address}</Text>
            </View>

            <TouchableOpacity 
              className="bg-gray-100 py-3 rounded-xl items-center"
              onPress={() => Alert.alert("Coming Soon", "Load details view will be implemented here.")}
            >
              <Text className="text-[#1B4D3E] font-bold">View Details</Text>
            </TouchableOpacity>
          </View>
        ))
      )}
      
      <View className="h-10" />
    </ScrollView>
  );
}
