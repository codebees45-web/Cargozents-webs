import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import api from '../../services/api';
import StatusBadge from '@/components/ui/StatusBadge';

const STATUS_FLOW = ['assigned', 'accepted', 'picked_up', 'in_transit', 'delivered'];

export default function LoadDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [load, setLoad] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const loadData = async () => {
    try {
      const res = await api.get(`/shipments/${id}`);
      setLoad(res.data.shipment || res.data);
    } catch { Alert.alert('Error', 'Could not load details'); }
    finally { setLoading(false); }
  };

  useEffect(() => { setTimeout(() => loadData(), 0); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateStatus = async (newStatus: string) => {
    setUpdating(true);
    try {
      await api.patch(`/shipments/${id}/status`, { status: newStatus });
      await loadData();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Could not update status');
    } finally { setUpdating(false); }
  };

  const handleAccept = async () => {
    setUpdating(true);
    try { await api.patch(`/shipments/${id}/accept`); await loadData(); }
    catch (e: any) { Alert.alert('Error', e.response?.data?.message || 'Failed'); }
    finally { setUpdating(false); }
  };

  const handleReject = () => {
    Alert.alert('Reject Load', 'Are you sure?', [
      { text: 'Cancel' },
      { text: 'Reject', style: 'destructive', onPress: async () => {
        setUpdating(true);
        try { await api.patch(`/shipments/${id}/reject`); router.back(); }
        catch {} finally { setUpdating(false); }
      }}
    ]);
  };

  if (loading) {
    return <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#1B4D3E" /></View>;
  }
  if (!load) {
    return <View className="flex-1 items-center justify-center"><Text className="text-gray-500">Load not found</Text></View>;
  }

  const currentStatusIdx = STATUS_FLOW.indexOf(load.status);
  const nextStatus = currentStatusIdx >= 0 && currentStatusIdx < STATUS_FLOW.length - 1 ? STATUS_FLOW[currentStatusIdx + 1] : null;

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView className="flex-1 px-4 py-5">
        {/* Status Header */}
        <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-lg font-bold text-[#1B4D3E]">{load.goodsType || 'Shipment'}</Text>
            <StatusBadge status={load.status} />
          </View>
          {load.pricing?.finalPrice && (
            <Text className="text-2xl font-bold text-gray-800">₹{Number(load.pricing.finalPrice).toLocaleString('en-IN')}</Text>
          )}
        </View>

        {/* Status Timeline */}
        <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-3">STATUS TIMELINE</Text>
          {STATUS_FLOW.map((status, idx) => {
            const isCompleted = idx <= currentStatusIdx;
            const isCurrent = idx === currentStatusIdx;
            return (
              <View key={status} className="flex-row items-center mb-2">
                <View className={`w-6 h-6 rounded-full items-center justify-center mr-3 ${isCompleted ? 'bg-emerald-500' : 'bg-gray-200'}`}>
                  {isCompleted ? <Text className="text-white text-xs font-bold">✓</Text> : <Text className="text-gray-400 text-xs">{idx + 1}</Text>}
                </View>
                <Text className={`text-sm ${isCurrent ? 'font-bold text-[#1B4D3E]' : isCompleted ? 'text-gray-600' : 'text-gray-400'}`}>
                  {status.replace('_', ' ').replace(/^\w/, (c: string) => c.toUpperCase())}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Route Card */}
        <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-3">ROUTE</Text>
          <View className="flex-row items-center mb-2">
            <View className="w-3 h-3 rounded-full bg-emerald-500 mr-3" />
            <View className="flex-1">
              <Text className="text-sm font-bold text-gray-700">Pickup</Text>
              <Text className="text-xs text-gray-500">{load.pickup?.address}, {load.pickup?.city}</Text>
            </View>
          </View>
          <View className="border-l-[1.5px] border-dashed border-gray-200 h-5 ml-[5px] my-1" />
          <View className="flex-row items-center mt-1">
            <View className="w-3 h-3 rounded-full bg-red-500 mr-3" />
            <View className="flex-1">
              <Text className="text-sm font-bold text-gray-700">Drop</Text>
              <Text className="text-xs text-gray-500">{load.delivery?.address || load.drop?.address}, {load.delivery?.city || load.drop?.city}</Text>
            </View>
          </View>
        </View>

        {/* Details */}
        <View className="bg-white p-5 rounded-2xl border border-gray-100 mb-4">
          <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-3">DETAILS</Text>
          {[
            ['Weight', load.weight ? `${load.weight} kg` : '-'],
            ['Vehicle', load.vehicleRequired?.replace('_', ' ') || '-'],
            ['Insurance', load.insuranceOpted ? 'Yes' : 'No'],
          ].map(([label, value]) => (
            <View key={label as string} className="flex-row justify-between py-2 border-b border-gray-50">
              <Text className="text-xs text-gray-400 font-bold">{label}</Text>
              <Text className="text-sm text-gray-700">{value}</Text>
            </View>
          ))}
        </View>
        <View className="h-28" />
      </ScrollView>

      {/* Bottom Actions */}
      <View className="px-4 pb-6 pt-3 bg-white border-t border-gray-100">
        {load.status === 'assigned' ? (
          <View className="flex-row gap-3">
            <TouchableOpacity className="flex-1 bg-emerald-500 py-4 rounded-xl items-center" onPress={handleAccept} disabled={updating}>
              <Text className="text-white font-bold">{updating ? 'Accepting...' : 'Accept Load'}</Text>
            </TouchableOpacity>
            <TouchableOpacity className="flex-1 bg-white py-4 rounded-xl items-center border border-red-200" onPress={handleReject} disabled={updating}>
              <Text className="text-red-500 font-bold">Reject</Text>
            </TouchableOpacity>
          </View>
        ) : nextStatus ? (
          <View className="flex-row gap-3">
            <TouchableOpacity className="flex-1 bg-[#1B4D3E] py-4 rounded-xl items-center flex-row justify-center" onPress={() => updateStatus(nextStatus)} disabled={updating}>
              {updating ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-white font-bold">
                {nextStatus === 'picked_up' ? 'Mark as Picked Up' : nextStatus === 'in_transit' ? 'Start Transit' : nextStatus === 'delivered' ? 'Mark Delivered' : 'Update Status'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              className="bg-[#C5F0A4] py-4 px-6 rounded-xl items-center border border-[#1B4D3E]/10" 
              onPress={() => router.push({ pathname: `/chat/${load._id}` as any })}
            >
              <Text className="text-[#1B4D3E] font-bold">💬 Chat</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </View>
  );
}
