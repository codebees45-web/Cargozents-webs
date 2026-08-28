import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import StatusBadge from './StatusBadge';

interface ShipmentCardProps {
  shipment: any;
  onPress?: () => void;
  showDriver?: boolean;
}

export default function ShipmentCard({ shipment, onPress, showDriver = false }: ShipmentCardProps) {
  const pickup = shipment?.pickup?.city || shipment?.pickupCity || 'N/A';
  const drop = shipment?.drop?.city || shipment?.dropCity || 'N/A';
  const weight = shipment?.weight || shipment?.cargoWeight || '';
  const truck = shipment?.truckType || shipment?.vehicleType || '';

  return (
    <TouchableOpacity
      onPress={onPress}
      className="bg-white rounded-2xl p-4 mb-3 border border-primary/10 shadow-sm shadow-primary/5"
      activeOpacity={0.75}
    >
      <View className="flex-row justify-between items-start mb-3">
        <View className="flex-1 mr-3">
          <View className="flex-row items-center gap-2 mb-1">
            <Text className="text-xs font-bold text-primary">?? {pickup}</Text>
            <Text className="text-muted text-xs">?</Text>
            <Text className="text-xs font-bold text-primary">?? {drop}</Text>
          </View>
          <Text className="text-[10px] text-muted mt-0.5">
            {shipment?.createdAt ? new Date(shipment.createdAt).toLocaleDateString('en-IN') : ''}
          </Text>
        </View>
        <StatusBadge status={shipment?.status || 'requested'} />
      </View>

      <View className="flex-row gap-3 flex-wrap">
        {!!weight && (
          <View className="bg-secondary/40 px-2.5 py-1 rounded-lg">
            <Text className="text-[10px] font-bold text-primary">?? {weight} kg</Text>
          </View>
        )}
        {!!truck && (
          <View className="bg-secondary/40 px-2.5 py-1 rounded-lg">
            <Text className="text-[10px] font-bold text-primary">?? {truck}</Text>
          </View>
        )}
        {showDriver && shipment?.driver && (
          <View className="bg-mint px-2.5 py-1 rounded-lg">
            <Text className="text-[10px] font-bold text-primary">?? {shipment.driver.name || 'Driver assigned'}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}
