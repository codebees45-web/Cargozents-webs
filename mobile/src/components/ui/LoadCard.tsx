import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import StatusBadge from './StatusBadge';

interface LoadCardProps {
  shipment: any;
  onPress?: () => void;
  onAccept?: () => void;
  onReject?: () => void;
  showActions?: boolean;
}

export default function LoadCard({ shipment, onPress, onAccept, onReject, showActions = false }: LoadCardProps) {
  return (
    <TouchableOpacity
      className="bg-white p-4 rounded-2xl border border-gray-100 mb-3"
      style={{ shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1 }}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      {/* Header: Price + Status */}
      <View className="flex-row justify-between items-center mb-3">
        <Text className="font-bold text-gray-800 text-lg">
          {shipment.pricing?.finalPrice ? `₹${Number(shipment.pricing.finalPrice).toLocaleString('en-IN')}` : shipment.materialType || shipment.goodsType || 'Shipment'}
        </Text>
        <StatusBadge status={shipment.status} />
      </View>

      {/* Route visualization */}
      <View className="mb-3">
        <View className="flex-row items-center mb-1">
          <View className="w-2.5 h-2.5 rounded-full bg-emerald-500 mr-2.5" />
          <Text className="text-gray-600 text-sm flex-1" numberOfLines={1}>
            {shipment.pickup?.address || shipment.pickup?.city || 'Pickup'}
          </Text>
        </View>
        <View className="border-l-[1.5px] border-dashed border-gray-200 h-4 ml-[4.5px] my-0.5" />
        <View className="flex-row items-center mt-1">
          <View className="w-2.5 h-2.5 rounded-full bg-red-500 mr-2.5" />
          <Text className="text-gray-600 text-sm flex-1" numberOfLines={1}>
            {shipment.delivery?.address || shipment.drop?.address || shipment.delivery?.city || shipment.drop?.city || 'Drop'}
          </Text>
        </View>
      </View>

      {/* Meta info */}
      <View className="flex-row gap-3 mt-1">
        {shipment.weight && (
          <Text className="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-1 rounded-md">
            {shipment.weight}T
          </Text>
        )}
        {shipment.vehicleRequired && (
          <Text className="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-1 rounded-md">
            {shipment.vehicleRequired.replace('_', ' ').toUpperCase()}
          </Text>
        )}
        {shipment.goodsType && (
          <Text className="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-1 rounded-md">
            {shipment.goodsType.toUpperCase()}
          </Text>
        )}
      </View>

      {/* Action buttons for assigned loads */}
      {showActions && shipment.status === 'assigned' && (
        <View className="flex-row gap-3 mt-4">
          <TouchableOpacity
            className="flex-1 bg-emerald-500 py-3 rounded-xl items-center"
            onPress={onAccept}
          >
            <Text className="text-white font-bold text-sm">Accept</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-1 bg-white py-3 rounded-xl items-center border border-red-200"
            onPress={onReject}
          >
            <Text className="text-red-500 font-bold text-sm">Reject</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}
