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
      className="bg-white p-4 rounded-2xl border border-primary/10 mb-3"
      style={{ shadowColor: '#1B4D3E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2 }}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      {/* Header: Price + Status */}
      <View className="flex-row justify-between items-center mb-3">
        <Text className="font-bold text-primary text-lg">
          {shipment.pricing?.finalPrice ? `₹${Number(shipment.pricing.finalPrice).toLocaleString('en-IN')}` : shipment.materialType || shipment.goodsType || 'Shipment'}
        </Text>
        <StatusBadge status={shipment.status} />
      </View>

      {/* Route visualization */}
      <View className="mb-3">
        <View className="flex-row items-center mb-1">
          <View className="w-2.5 h-2.5 rounded-full bg-accent mr-2.5" />
          <Text className="text-primary text-sm flex-1 font-medium" numberOfLines={1}>
            {shipment.pickup?.address || shipment.pickup?.city || 'Pickup'}
          </Text>
        </View>
        <View className="border-l-[1.5px] border-dashed border-primary/20 h-4 ml-[4.5px] my-0.5" />
        <View className="flex-row items-center mt-1">
          <View className="w-2.5 h-2.5 rounded-full bg-primary mr-2.5" />
          <Text className="text-primary text-sm flex-1 font-medium" numberOfLines={1}>
            {shipment.delivery?.address || shipment.drop?.address || shipment.delivery?.city || shipment.drop?.city || 'Drop'}
          </Text>
        </View>
      </View>

      {/* Meta info */}
      <View className="flex-row gap-2 mt-1 flex-wrap">
        {shipment.weight && (
          <Text className="text-[10px] font-bold text-muted bg-secondary px-2.5 py-1 rounded-lg tracking-widest uppercase">
            {shipment.weight}T
          </Text>
        )}
        {shipment.vehicleRequired && (
          <Text className="text-[10px] font-bold text-muted bg-secondary px-2.5 py-1 rounded-lg tracking-widest uppercase">
            {shipment.vehicleRequired.replace('_', ' ')}
          </Text>
        )}
        {shipment.goodsType && (
          <Text className="text-[10px] font-bold text-muted bg-secondary px-2.5 py-1 rounded-lg tracking-widest uppercase">
            {shipment.goodsType}
          </Text>
        )}
      </View>

      {/* Action buttons for assigned loads */}
      {showActions && shipment.status === 'assigned' && (
        <View className="flex-row gap-3 mt-5 pt-4 border-t border-primary/10">
          <TouchableOpacity
            className="flex-1 bg-primary py-3.5 rounded-xl items-center"
            onPress={onAccept}
          >
            <Text className="text-accent font-bold text-sm tracking-wide uppercase">Accept</Text>
          </TouchableOpacity>
          <TouchableOpacity
            className="flex-1 bg-white py-3.5 rounded-xl items-center border border-danger/30"
            onPress={onReject}
          >
            <Text className="text-danger font-bold text-sm tracking-wide uppercase">Reject</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}
