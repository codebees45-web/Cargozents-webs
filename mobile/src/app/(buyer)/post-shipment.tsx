import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, Switch, ActivityIndicator, Alert } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import api from '../../services/api';

const VEHICLE_OPTIONS = [
  { value: 'mini_truck', label: 'Mini Truck' },
  { value: 'tempo', label: 'Tempo (1.5T)' },
  { value: 'open_body', label: 'Open Body' },
  { value: 'container', label: 'Container' },
];

export default function PostShipmentScreen() {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    goodsType: '',
    weight: '',
    vehicleRequired: 'mini_truck',
    insuranceOpted: false,
  });

  const [pickup, setPickup] = useState<{address: string, city: string, coords: number[] | null}>({ address: '', city: '', coords: null });
  const [drop, setDrop] = useState<{address: string, city: string, coords: number[] | null}>({ address: '', city: '', coords: null });

  const handleUseMyLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required to use this feature.');
        return;
      }
      const location = await Location.getCurrentPositionAsync({});
      setPickup(prev => ({ 
        ...prev, 
        coords: [location.coords.longitude, location.coords.latitude],
        address: 'Current Location',
        city: 'Detected City'
      }));
    } catch (e: any) {
      Alert.alert('Error', 'Could not get your location.');
    }
  };

  const handleSubmit = async () => {
    if (!form.goodsType || !form.weight || !pickup.address || !drop.address) {
      Alert.alert('Missing Fields', 'Please fill in all required fields.');
      return;
    }

    setLoading(true);
    try {
      // Mock coordinates if not set, since backend requires valid GeoJSON
      const pCoords = pickup.coords || [78.1140, 9.9252]; // Madurai
      const dCoords = drop.coords || [80.2707, 13.0827]; // Chennai

      await api.post('/shipments', {
        goodsType: form.goodsType,
        weight: Number(form.weight),
        vehicleRequired: form.vehicleRequired,
        pickup: {
          address: pickup.address,
          city: pickup.city,
          state: 'Tamil Nadu',
          pincode: '600000',
          location: { type: 'Point', coordinates: pCoords },
        },
        drop: {
          address: drop.address,
          city: drop.city,
          state: 'Tamil Nadu',
          pincode: '600000',
          location: { type: 'Point', coordinates: dCoords },
        },
        scheduledDate: new Date().toISOString().split('T')[0],
        insuranceOpted: form.insuranceOpted,
        deliveryPaidBy: 'shipper',
      });

      Alert.alert('Success', 'Shipment posted successfully!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to post shipment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-white">
      <ScrollView className="flex-1 px-4 py-6">
        
        <Text className="text-xl font-bold text-[#1B4D3E] mb-4">Shipment Details</Text>
        
        <View className="mb-4">
          <Text className="text-xs font-bold text-gray-500 mb-1 ml-1">GOODS TYPE</Text>
          <TextInput
            className="bg-gray-100 rounded-xl px-4 py-3 text-base"
            placeholder="e.g. Textiles, Electronics"
            value={form.goodsType}
            onChangeText={t => setForm(prev => ({...prev, goodsType: t}))}
          />
        </View>

        <View className="mb-4">
          <Text className="text-xs font-bold text-gray-500 mb-1 ml-1">WEIGHT (KG)</Text>
          <TextInput
            className="bg-gray-100 rounded-xl px-4 py-3 text-base"
            placeholder="500"
            keyboardType="number-pad"
            value={form.weight}
            onChangeText={t => setForm(prev => ({...prev, weight: t}))}
          />
        </View>

        <View className="mb-6">
          <Text className="text-xs font-bold text-gray-500 mb-2 ml-1">VEHICLE TYPE</Text>
          <View className="flex-row flex-wrap gap-2">
            {VEHICLE_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.value}
                onPress={() => setForm(prev => ({...prev, vehicleRequired: opt.value}))}
                className={`px-4 py-2 rounded-full border ${form.vehicleRequired === opt.value ? 'bg-[#1B4D3E] border-[#1B4D3E]' : 'bg-white border-gray-300'}`}
              >
                <Text className={form.vehicleRequired === opt.value ? 'text-white' : 'text-gray-600'}>{opt.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <Text className="text-xl font-bold text-[#1B4D3E] mb-4 mt-2">Pickup & Drop</Text>
        
        <View className="p-4 bg-gray-50 rounded-2xl border border-gray-100 mb-4">
          <View className="flex-row justify-between items-center mb-2">
            <Text className="font-bold text-green-700">Pickup Location</Text>
            <TouchableOpacity onPress={handleUseMyLocation}>
              <Text className="text-xs font-bold text-[#1B4D3E] underline">USE MY LOCATION</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            className="bg-white border border-gray-200 rounded-lg px-3 py-2 mb-2 text-sm"
            placeholder="Street Address"
            value={pickup.address}
            onChangeText={t => setPickup(prev => ({...prev, address: t}))}
          />
          <TextInput
            className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm"
            placeholder="City"
            value={pickup.city}
            onChangeText={t => setPickup(prev => ({...prev, city: t}))}
          />
        </View>

        <View className="p-4 bg-gray-50 rounded-2xl border border-gray-100 mb-6">
          <Text className="font-bold text-red-700 mb-2">Drop Location</Text>
          <TextInput
            className="bg-white border border-gray-200 rounded-lg px-3 py-2 mb-2 text-sm"
            placeholder="Street Address"
            value={drop.address}
            onChangeText={t => setDrop(prev => ({...prev, address: t}))}
          />
          <TextInput
            className="bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm"
            placeholder="City"
            value={drop.city}
            onChangeText={t => setDrop(prev => ({...prev, city: t}))}
          />
        </View>

        <View className="flex-row justify-between items-center bg-gray-50 p-4 rounded-xl border border-gray-100 mb-8">
          <Text className="font-bold text-gray-700">Add Cargo Insurance</Text>
          <Switch 
            value={form.insuranceOpted}
            onValueChange={v => setForm(prev => ({...prev, insuranceOpted: v}))}
            trackColor={{ false: '#d1d5db', true: '#34d399' }}
            thumbColor={form.insuranceOpted ? '#10b981' : '#f3f4f6'}
          />
        </View>

        <TouchableOpacity 
          className="bg-[#1B4D3E] py-4 rounded-xl items-center flex-row justify-center mb-12 shadow-md"
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
          <Text className="text-white font-bold text-lg">Post Shipment</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}
