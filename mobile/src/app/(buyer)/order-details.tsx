import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import api from '../../services/api';
import StatusBadge from '@/components/ui/StatusBadge';

export default function OrderDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/shipments/${id}`)
      .then(res => setOrder(res.data.shipment || res.data))
      .catch(() => Alert.alert('Error', 'Could not load order details'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#1B4D3E" /></View>;
  }
  if (!order) {
    return <View className="flex-1 items-center justify-center"><Text className="text-gray-500">Order not found</Text></View>;
  }

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      {/* Status Header */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
        <View className="flex-row justify-between items-center mb-3">
          <Text className="text-lg font-bold text-[#1B4D3E]">
            {order.goodsType || order.materialType || 'Shipment'}
          </Text>
          <StatusBadge status={order.status} />
        </View>
        {order.pricing?.finalPrice && (
          <Text className="text-2xl font-bold text-gray-800">₹{Number(order.pricing.finalPrice).toLocaleString('en-IN')}</Text>
        )}
      </View>

      {/* Route Card */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-3">ROUTE</Text>
        <View className="flex-row items-center mb-2">
          <View className="w-3 h-3 rounded-full bg-emerald-500 mr-3" />
          <View className="flex-1">
            <Text className="text-sm font-bold text-gray-700">Pickup</Text>
            <Text className="text-xs text-gray-500">{order.pickup?.address}, {order.pickup?.city}</Text>
          </View>
        </View>
        <View className="border-l-[1.5px] border-dashed border-gray-200 h-5 ml-[5px] my-1" />
        <View className="flex-row items-center mt-1">
          <View className="w-3 h-3 rounded-full bg-red-500 mr-3" />
          <View className="flex-1">
            <Text className="text-sm font-bold text-gray-700">Delivery</Text>
            <Text className="text-xs text-gray-500">{order.delivery?.address || order.drop?.address}, {order.delivery?.city || order.drop?.city}</Text>
          </View>
        </View>
      </View>

      {/* Details */}
      <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
        <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-3">DETAILS</Text>
        {[
          ['Weight', order.weight ? `${order.weight} kg` : '-'],
          ['Vehicle', order.vehicleRequired?.replace('_', ' ') || '-'],
          ['Insurance', order.insuranceOpted ? 'Yes' : 'No'],
          ['Scheduled', order.scheduledDate ? new Date(order.scheduledDate).toLocaleDateString('en-IN') : '-'],
          ['Created', order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-IN') : '-'],
        ].map(([label, value]) => (
          <View key={label as string} className="flex-row justify-between py-2 border-b border-gray-50">
            <Text className="text-xs text-gray-400 font-bold">{label}</Text>
            <Text className="text-sm text-gray-700">{value}</Text>
          </View>
        ))}
      </View>

      {/* Actions */}
      <View className="flex-row gap-3 mb-8">
        {['in_transit', 'accepted', 'picked_up'].includes(order.status) && (
          <TouchableOpacity
            className="flex-1 bg-[#1B4D3E] py-3.5 rounded-xl items-center"
            onPress={() => router.push({ pathname: '/(buyer)/order-tracking' as any, params: { id: order._id } })}
          >
            <Text className="text-white font-bold">Track Live</Text>
          </TouchableOpacity>
        )}
        {order.assignedDriver && order.status !== 'delivered' && (
          <TouchableOpacity
            className="flex-1 bg-[#C5F0A4] py-3.5 rounded-xl items-center border border-[#1B4D3E]/10"
            onPress={() => router.push({ pathname: `/chat/${order._id}` as any })}
          >
            <Text className="text-[#1B4D3E] font-bold">💬 Chat</Text>
          </TouchableOpacity>
        )}
        {['pending', 'assigned'].includes(order.status) && (
          <TouchableOpacity
            className="flex-1 bg-white py-3.5 rounded-xl items-center border border-red-200"
            onPress={() => {
              Alert.alert('Cancel Order', 'Are you sure?', [
                { text: 'No' },
                { text: 'Yes, Cancel', style: 'destructive', onPress: async () => {
                  try {
                    await api.patch(`/shipments/${order._id}/cancel`);
                    router.back();
                  } catch { Alert.alert('Error', 'Could not cancel'); }
                }}
              ]);
            }}
          >
            <Text className="text-red-500 font-bold">Cancel</Text>
          </TouchableOpacity>
        )}
      </View>
      <View className="h-6" />
    </ScrollView>
  );
}
