import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import api from '../../services/api';

// Only import maps on native platforms — it crashes on web
let MapView: any = null;
let Marker: any = null;
let Polyline: any = null;
let PROVIDER_DEFAULT: any = null;

if (Platform.OS !== 'web') {
  const Maps = require('react-native-maps');
  MapView = Maps.default;
  Marker = Maps.Marker;
  Polyline = Maps.Polyline;
  PROVIDER_DEFAULT = Maps.PROVIDER_DEFAULT;
}

export default function BuyerDashboard() {
  const [user, setUser] = useState<any>(null);
  const [shipments, setShipments] = useState<any[] | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const userStr = await SecureStore.getItemAsync('cargozents_user');
        if (userStr) setUser(JSON.parse(userStr));
        
        const res = await api.get('/shipments');
        setShipments(res.data.shipments || []);
      } catch (err) {
        console.error("Failed to load buyer data", err);
        setShipments([]);
      }
    }
    loadData();
  }, []);

  if (!user || shipments === null) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#1B4D3E" />
      </View>
    );
  }

  const activeShipment = shipments.find(s => ['accepted', 'picked_up', 'in_transit'].includes(s.status));
  const canShowMap = Platform.OS !== 'web' && MapView && activeShipment?.pickup?.coordinates && activeShipment?.delivery?.coordinates;

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView className="flex-1 px-4 py-6">
        
        {/* Welcome */}
        <View className="mb-6">
          <Text className="text-2xl font-bold text-[#1B4D3E]">Hello, {user.name.split(' ')[0]}</Text>
          <Text className="text-gray-500 mt-1">Manage your freight logistics</Text>
        </View>

        {/* Stats */}
        <View className="flex-row gap-4 mb-6">
          <View className="flex-1 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
            <Text className="text-xs font-bold text-gray-500 mb-1">TOTAL POSTED</Text>
            <Text className="text-2xl font-bold text-[#1B4D3E]">{shipments.length}</Text>
          </View>
          <View className="flex-1 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
            <Text className="text-xs font-bold text-gray-500 mb-1">IN TRANSIT</Text>
            <Text className="text-2xl font-bold text-amber-500">
              {shipments.filter(s => s.status === 'in_transit').length}
            </Text>
          </View>
        </View>

        {/* Quick Actions Row */}
        <View className="flex-row gap-3 mb-6">
          <TouchableOpacity
            className="flex-1 bg-white p-3 rounded-2xl border border-gray-100 items-center"
            onPress={() => router.push('/(buyer)/notifications' as any)}
          >
            <Text className="text-lg mb-1">🔔</Text>
            <Text className="text-xs font-bold text-gray-600">Alerts</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-1 bg-white p-3 rounded-2xl border border-gray-100 items-center"
            onPress={() => router.push('/(buyer)/profile' as any)}
          >
            <Text className="text-lg mb-1">👤</Text>
            <Text className="text-xs font-bold text-gray-600">Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Live Tracking Preview via React Native Maps (native only) */}
        {canShowMap && (
          <View className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 mb-8 h-64 relative">
            <View className="absolute top-0 left-0 right-0 bg-white/90 z-10 p-3 border-b border-gray-100">
              <Text className="font-bold text-[#1B4D3E] text-center">Live Tracking Preview</Text>
            </View>
            <MapView
              provider={PROVIDER_DEFAULT}
              className="w-full h-full"
              initialRegion={{
                latitude: activeShipment.pickup.coordinates[1],
                longitude: activeShipment.pickup.coordinates[0],
                latitudeDelta: 2.0,
                longitudeDelta: 2.0,
              }}
            >
              <Marker 
                coordinate={{ latitude: activeShipment.pickup.coordinates[1], longitude: activeShipment.pickup.coordinates[0] }}
                title="Pickup"
                pinColor="green"
              />
              <Marker 
                coordinate={{ latitude: activeShipment.delivery.coordinates[1], longitude: activeShipment.delivery.coordinates[0] }}
                title="Delivery"
                pinColor="red"
              />
              <Polyline 
                coordinates={[
                  { latitude: activeShipment.pickup.coordinates[1], longitude: activeShipment.pickup.coordinates[0] },
                  { latitude: activeShipment.delivery.coordinates[1], longitude: activeShipment.delivery.coordinates[0] }
                ]}
                strokeColor="#1B4D3E"
                strokeWidth={3}
                lineDashPattern={[5, 5]}
              />
            </MapView>
          </View>
        )}

        <Text className="font-bold text-lg text-[#1B4D3E] mb-4">Recent Shipments</Text>
        
        {shipments.length === 0 ? (
          <View className="bg-white p-6 rounded-2xl items-center border border-gray-100 mb-20">
            <Text className="text-gray-500">You haven't posted any shipments yet.</Text>
          </View>
        ) : (
          shipments.slice(0, 5).map(shipment => (
            <TouchableOpacity 
              key={shipment._id} 
              className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 mb-4"
              onPress={() => router.push({ pathname: '/(buyer)/shipment-tracking' as any, params: { id: shipment._id } })}
            >
              <View className="flex-row justify-between items-center mb-3">
                <Text className="font-bold text-gray-800">{shipment.materialType} • {shipment.weight}T</Text>
                <View className="bg-gray-100 px-2 py-1 rounded-md">
                  <Text className="text-gray-600 text-[10px] font-bold uppercase">{shipment.status.replace('_', ' ')}</Text>
                </View>
              </View>
              <Text className="text-gray-500 text-xs mb-1">From: {shipment.pickup.city}</Text>
              <Text className="text-gray-500 text-xs">To: {shipment.delivery.city}</Text>
            </TouchableOpacity>
          ))
        )}
        
        <View className="h-24" />
      </ScrollView>

      {/* Post Shipment FAB */}
      <TouchableOpacity 
        className="absolute bottom-6 left-6 right-6 bg-[#1B4D3E] py-4 rounded-full items-center shadow-lg"
        onPress={() => router.push('/(buyer)/post-shipment')}
      >
        <Text className="text-white font-bold text-lg">+ Post New Shipment</Text>
      </TouchableOpacity>
    </View>
  );
}
