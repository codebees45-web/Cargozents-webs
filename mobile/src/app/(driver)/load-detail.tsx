import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Platform } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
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

const STATUS_ACTIONS: Record<string, { label: string; next: string; color: string }> = {
  assigned: { label: 'Accept Load', next: 'accept', color: 'bg-emerald-600' },
  accepted: { label: 'Mark as Picked Up', next: 'advance', color: 'bg-blue-600' },
  picked_up: { label: 'Start Transit', next: 'advance', color: 'bg-amber-600' },
  in_transit: { label: 'Mark Delivered', next: 'advance', color: 'bg-green-600' },
};

const STATUS_TIMELINE = ['assigned', 'accepted', 'picked_up', 'in_transit', 'delivered'];

export default function LoadDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [load, setLoad] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchLoad();
  }, [id]);

  const fetchLoad = async () => {
    try {
      const res = await api.get(`/shipments/${id}`);
      setLoad(res.data.shipment || res.data);
    } catch (err) {
      console.error('Failed to fetch load:', err);
      Alert.alert('Error', 'Could not load shipment details');
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async () => {
    setActionLoading(true);
    try {
      const res = await api.patch(`/shipments/${id}/respond`, { response: 'accept' });
      setLoad(res.data.shipment || res.data);
      Alert.alert('Success', 'Load accepted!');
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to accept load');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    Alert.alert('Reject Load', 'Are you sure you want to reject this load?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(true);
          try {
            await api.patch(`/shipments/${id}/respond`, { response: 'reject' });
            Alert.alert('Rejected', 'Load has been rejected.', [
              { text: 'OK', onPress: () => router.back() },
            ]);
          } catch (err: any) {
            Alert.alert('Error', err.response?.data?.message || 'Failed to reject');
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  const handleAdvanceStatus = async () => {
    setActionLoading(true);
    try {
      const res = await api.patch(`/shipments/${id}/status`);
      setLoad(res.data.shipment || res.data);
      const newStatus = (res.data.shipment || res.data).status;
      if (newStatus === 'delivered') {
        Alert.alert('🎉 Delivered!', 'This load has been marked as delivered.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
      }
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to update status');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#1B4D3E" />
      </View>
    );
  }

  if (!load) {
    return (
      <View className="flex-1 items-center justify-center bg-white px-6">
        <Text className="text-gray-500 text-center">Shipment not found.</Text>
      </View>
    );
  }

  const action = STATUS_ACTIONS[load.status];
  const currentIdx = STATUS_TIMELINE.indexOf(load.status);
  const pickupCoords = load.pickup?.coordinates || load.pickup?.location?.coordinates;
  const deliveryCoords = load.delivery?.coordinates || load.delivery?.location?.coordinates;
  const hasCoords = pickupCoords && deliveryCoords && Platform.OS !== 'web' && MapView;

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 120 }}>
        {/* Map */}
        {hasCoords && (
          <View className="h-56 bg-gray-200">
            <MapView
              provider={PROVIDER_DEFAULT}
              className="w-full h-full"
              initialRegion={{
                latitude: (pickupCoords[1] + deliveryCoords[1]) / 2,
                longitude: (pickupCoords[0] + deliveryCoords[0]) / 2,
                latitudeDelta: Math.abs(pickupCoords[1] - deliveryCoords[1]) * 1.5 + 0.5,
                longitudeDelta: Math.abs(pickupCoords[0] - deliveryCoords[0]) * 1.5 + 0.5,
              }}
            >
              <Marker
                coordinate={{ latitude: pickupCoords[1], longitude: pickupCoords[0] }}
                title="Pickup"
                pinColor="green"
              />
              <Marker
                coordinate={{ latitude: deliveryCoords[1], longitude: deliveryCoords[0] }}
                title="Delivery"
                pinColor="red"
              />
              <Polyline
                coordinates={[
                  { latitude: pickupCoords[1], longitude: pickupCoords[0] },
                  { latitude: deliveryCoords[1], longitude: deliveryCoords[0] },
                ]}
                strokeColor="#1B4D3E"
                strokeWidth={3}
                lineDashPattern={[8, 4]}
              />
            </MapView>
          </View>
        )}

        {/* Load Details */}
        <View className="px-4 py-5">
          {/* Price + Status */}
          <View className="flex-row justify-between items-center mb-5">
            <Text className="text-2xl font-bold text-[#1B4D3E]">
              ₹{load.pricing?.finalPrice?.toLocaleString('en-IN') || '—'}
            </Text>
            <View className="bg-emerald-100 px-3 py-1.5 rounded-full">
              <Text className="text-emerald-700 text-xs font-bold uppercase">
                {load.status?.replace(/_/g, ' ')}
              </Text>
            </View>
          </View>

          {/* Status Timeline */}
          <View className="bg-white rounded-2xl p-4 border border-gray-100 mb-4">
            <Text className="text-xs font-bold text-gray-500 mb-3">STATUS TIMELINE</Text>
            <View className="flex-row items-center justify-between">
              {STATUS_TIMELINE.map((s, i) => {
                const isActive = i <= currentIdx;
                const isCurrent = i === currentIdx;
                return (
                  <React.Fragment key={s}>
                    <View className="items-center flex-1">
                      <View
                        className={`w-6 h-6 rounded-full items-center justify-center ${
                          isCurrent
                            ? 'bg-[#1B4D3E]'
                            : isActive
                            ? 'bg-emerald-400'
                            : 'bg-gray-200'
                        }`}
                      >
                        {isActive && (
                          <Text className="text-white text-[10px] font-bold">✓</Text>
                        )}
                      </View>
                      <Text
                        className={`text-[8px] mt-1 font-bold text-center ${
                          isActive ? 'text-[#1B4D3E]' : 'text-gray-400'
                        }`}
                      >
                        {s.replace(/_/g, '\n')}
                      </Text>
                    </View>
                    {i < STATUS_TIMELINE.length - 1 && (
                      <View
                        className={`h-0.5 flex-1 ${
                          i < currentIdx ? 'bg-emerald-400' : 'bg-gray-200'
                        }`}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </View>
          </View>

          {/* Goods Info */}
          <View className="bg-white rounded-2xl p-4 border border-gray-100 mb-4">
            <Text className="text-xs font-bold text-gray-500 mb-3">CARGO DETAILS</Text>
            <View className="flex-row justify-between mb-2">
              <Text className="text-gray-600">Goods Type</Text>
              <Text className="font-bold text-gray-800">{load.materialType || load.goodsType}</Text>
            </View>
            <View className="flex-row justify-between mb-2">
              <Text className="text-gray-600">Weight</Text>
              <Text className="font-bold text-gray-800">{load.weight} kg</Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-gray-600">Vehicle</Text>
              <Text className="font-bold text-gray-800">
                {load.vehicleRequired?.replace(/_/g, ' ') || '—'}
              </Text>
            </View>
          </View>

          {/* Route */}
          <View className="bg-white rounded-2xl p-4 border border-gray-100 mb-4">
            <Text className="text-xs font-bold text-gray-500 mb-3">ROUTE</Text>
            <View className="flex-row items-center mb-2">
              <View className="w-3 h-3 rounded-full bg-green-500 mr-3" />
              <View className="flex-1">
                <Text className="text-[10px] text-gray-400 font-bold">PICKUP</Text>
                <Text className="text-gray-700" numberOfLines={2}>
                  {load.pickup?.address}
                </Text>
                <Text className="text-gray-500 text-xs">{load.pickup?.city}</Text>
              </View>
            </View>
            <View className="border-l-2 border-dashed border-gray-200 h-5 ml-1.5 my-1" />
            <View className="flex-row items-center">
              <View className="w-3 h-3 rounded-full bg-red-500 mr-3" />
              <View className="flex-1">
                <Text className="text-[10px] text-gray-400 font-bold">DELIVERY</Text>
                <Text className="text-gray-700" numberOfLines={2}>
                  {load.delivery?.address}
                </Text>
                <Text className="text-gray-500 text-xs">{load.delivery?.city}</Text>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Action Bar */}
      {action && (
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-4 py-4 pb-8">
          <View className="flex-row gap-3">
            {load.status === 'assigned' && (
              <TouchableOpacity
                className="flex-1 py-4 rounded-xl items-center border-2 border-red-200 bg-red-50"
                onPress={handleReject}
                disabled={actionLoading}
              >
                <Text className="text-red-600 font-bold">Reject</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              className={`flex-1 py-4 rounded-xl items-center flex-row justify-center ${action.color}`}
              onPress={load.status === 'assigned' ? handleAccept : handleAdvanceStatus}
              disabled={actionLoading}
            >
              {actionLoading && <ActivityIndicator color="#fff" className="mr-2" />}
              <Text className="text-white font-bold text-base">{action.label}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}
