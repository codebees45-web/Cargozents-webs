import React, { useState } from 'react';
import { View, Text, TextInput, ScrollView, TouchableOpacity, Switch, ActivityIndicator, Alert } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import api from '../../services/api';

const VEHICLE_OPTIONS = [
  { value: 'mini_truck', label: '🚐 Mini Truck', desc: 'Up to 1T' },
  { value: 'tempo', label: '🚚 Tempo', desc: '1-2T' },
  { value: 'open_body', label: '🛻 Open Body', desc: '2-5T' },
  { value: 'container', label: '📦 Container', desc: '5-15T' },
  { value: 'trailer', label: '🚛 Trailer', desc: '15T+' },
];

export default function BookShipmentScreen() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ goodsType: '', weight: '', vehicleRequired: 'mini_truck', insuranceOpted: false, scheduledDate: '' });
  const [pickup, setPickup] = useState({ address: '', city: '', state: 'Tamil Nadu', pincode: '', coords: null as number[] | null });
  const [drop, setDrop] = useState({ address: '', city: '', state: 'Tamil Nadu', pincode: '', coords: null as number[] | null });

  const handleUseMyLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return Alert.alert('Permission Denied', 'Location permission required.');
      const location = await Location.getCurrentPositionAsync({});
      setPickup(prev => ({ ...prev, coords: [location.coords.longitude, location.coords.latitude], address: 'Current Location' }));
      Alert.alert('Location Set', 'Your current location has been set as pickup.');
    } catch { Alert.alert('Error', 'Could not get your location.'); }
  };

  const handleSubmit = async () => {
    if (!form.goodsType || !form.weight || !pickup.address || !drop.address) {
      return Alert.alert('Missing Fields', 'Please fill all required fields.');
    }
    setLoading(true);
    try {
      const pCoords = pickup.coords || [78.1140, 9.9252];
      const dCoords = drop.coords || [80.2707, 13.0827];
      await api.post('/shipments', {
        goodsType: form.goodsType, weight: Number(form.weight), vehicleRequired: form.vehicleRequired,
        pickup: { address: pickup.address, city: pickup.city, state: pickup.state, pincode: pickup.pincode || '600000', location: { type: 'Point', coordinates: pCoords } },
        drop: { address: drop.address, city: drop.city, state: drop.state, pincode: drop.pincode || '600000', location: { type: 'Point', coordinates: dCoords } },
        scheduledDate: form.scheduledDate || new Date().toISOString().split('T')[0],
        insuranceOpted: form.insuranceOpted, deliveryPaidBy: 'shipper',
      });
      router.replace('/(buyer)/order-confirmation' as any);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to post shipment');
    } finally { setLoading(false); }
  };

  return (
    <View className="flex-1 bg-white">
      {/* Step indicator */}
      <View className="flex-row px-4 py-3 bg-gray-50 border-b border-gray-100">
        {['Goods', 'Route', 'Vehicle', 'Confirm'].map((s, i) => (
          <View key={s} className="flex-1 items-center">
            <View className={`w-7 h-7 rounded-full items-center justify-center ${step > i + 1 ? 'bg-emerald-500' : step === i + 1 ? 'bg-[#1B4D3E]' : 'bg-gray-200'}`}>
              <Text className="text-white text-xs font-bold">{step > i + 1 ? '✓' : i + 1}</Text>
            </View>
            <Text className={`text-[9px] font-bold mt-1 ${step === i + 1 ? 'text-[#1B4D3E]' : 'text-gray-400'}`}>{s}</Text>
          </View>
        ))}
      </View>

      <ScrollView className="flex-1 px-4 py-5">
        {step === 1 && (
          <>
            <Text className="text-xl font-bold text-[#1B4D3E] mb-4">What are you shipping?</Text>
            <View className="mb-4">
              <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">GOODS TYPE</Text>
              <TextInput className="bg-gray-50 rounded-xl px-4 py-3.5 text-base border border-gray-100" placeholder="e.g. Textiles, Electronics" placeholderTextColor="#9CA3AF" value={form.goodsType} onChangeText={t => setForm(p => ({...p, goodsType: t}))} />
            </View>
            <View className="mb-6">
              <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1.5 ml-1">WEIGHT (KG)</Text>
              <TextInput className="bg-gray-50 rounded-xl px-4 py-3.5 text-base border border-gray-100" placeholder="500" placeholderTextColor="#9CA3AF" keyboardType="number-pad" value={form.weight} onChangeText={t => setForm(p => ({...p, weight: t}))} />
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <Text className="text-xl font-bold text-[#1B4D3E] mb-4">Pickup & Drop</Text>
            <View className="p-4 bg-gray-50 rounded-2xl border border-gray-100 mb-4">
              <View className="flex-row justify-between items-center mb-3">
                <Text className="font-bold text-emerald-700">📍 Pickup Location</Text>
                <TouchableOpacity onPress={handleUseMyLocation}><Text className="text-[10px] font-bold text-[#1B4D3E] underline">USE MY LOCATION</Text></TouchableOpacity>
              </View>
              <TextInput className="bg-white border border-gray-200 rounded-lg px-3 py-2.5 mb-2 text-sm" placeholder="Street Address" placeholderTextColor="#9CA3AF" value={pickup.address} onChangeText={t => setPickup(p => ({...p, address: t}))} />
              <TextInput className="bg-white border border-gray-200 rounded-lg px-3 py-2.5 text-sm" placeholder="City" placeholderTextColor="#9CA3AF" value={pickup.city} onChangeText={t => setPickup(p => ({...p, city: t}))} />
            </View>
            <View className="p-4 bg-gray-50 rounded-2xl border border-gray-100 mb-4">
              <Text className="font-bold text-red-700 mb-3">📍 Drop Location</Text>
              <TextInput className="bg-white border border-gray-200 rounded-lg px-3 py-2.5 mb-2 text-sm" placeholder="Street Address" placeholderTextColor="#9CA3AF" value={drop.address} onChangeText={t => setDrop(p => ({...p, address: t}))} />
              <TextInput className="bg-white border border-gray-200 rounded-lg px-3 py-2.5 text-sm" placeholder="City" placeholderTextColor="#9CA3AF" value={drop.city} onChangeText={t => setDrop(p => ({...p, city: t}))} />
            </View>
          </>
        )}

        {step === 3 && (
          <>
            <Text className="text-xl font-bold text-[#1B4D3E] mb-4">Select Vehicle</Text>
            {VEHICLE_OPTIONS.map(v => (
              <TouchableOpacity key={v.value} onPress={() => setForm(p => ({...p, vehicleRequired: v.value}))} className={`p-4 rounded-2xl border-2 mb-3 flex-row items-center ${form.vehicleRequired === v.value ? 'border-[#1B4D3E] bg-[#1B4D3E]/5' : 'border-gray-200 bg-white'}`}>
                <Text className="text-2xl mr-3">{v.label.split(' ')[0]}</Text>
                <View className="flex-1">
                  <Text className={`font-bold ${form.vehicleRequired === v.value ? 'text-[#1B4D3E]' : 'text-gray-700'}`}>{v.label.split(' ').slice(1).join(' ')}</Text>
                  <Text className="text-xs text-gray-400">{v.desc}</Text>
                </View>
                {form.vehicleRequired === v.value && <View className="w-5 h-5 rounded-full bg-[#1B4D3E] items-center justify-center"><Text className="text-white text-xs">✓</Text></View>}
              </TouchableOpacity>
            ))}
            <View className="flex-row justify-between items-center bg-gray-50 p-4 rounded-xl border border-gray-100 mt-2">
              <Text className="font-bold text-gray-700">Add Cargo Insurance</Text>
              <Switch value={form.insuranceOpted} onValueChange={v => setForm(p => ({...p, insuranceOpted: v}))} trackColor={{ false: '#d1d5db', true: '#34d399' }} thumbColor={form.insuranceOpted ? '#10b981' : '#f3f4f6'} />
            </View>
          </>
        )}

        {step === 4 && (
          <>
            <Text className="text-xl font-bold text-[#1B4D3E] mb-4">Review & Confirm</Text>
            <View className="bg-gray-50 p-4 rounded-2xl border border-gray-100 mb-4">
              {[
                ['Goods', form.goodsType],
                ['Weight', `${form.weight} kg`],
                ['Vehicle', form.vehicleRequired.replace('_', ' ')],
                ['Pickup', `${pickup.address}, ${pickup.city}`],
                ['Drop', `${drop.address}, ${drop.city}`],
                ['Insurance', form.insuranceOpted ? 'Yes' : 'No'],
              ].map(([label, value]) => (
                <View key={label as string} className="flex-row justify-between py-2.5 border-b border-gray-100">
                  <Text className="text-xs text-gray-400 font-bold">{label}</Text>
                  <Text className="text-sm text-gray-700 text-right flex-1 ml-4">{value}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        <View className="h-24" />
      </ScrollView>

      {/* Bottom nav */}
      <View className="px-4 pb-6 pt-3 bg-white border-t border-gray-100 flex-row gap-3">
        {step > 1 && (
          <TouchableOpacity className="flex-1 bg-white py-4 rounded-xl items-center border border-gray-200" onPress={() => setStep(s => s - 1)}>
            <Text className="text-[#1B4D3E] font-bold">← Back</Text>
          </TouchableOpacity>
        )}
        {step < 4 ? (
          <TouchableOpacity className="flex-1 bg-[#1B4D3E] py-4 rounded-xl items-center" onPress={() => setStep(s => s + 1)}>
            <Text className="text-white font-bold">Next →</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity className="flex-1 bg-[#1B4D3E] py-4 rounded-xl items-center flex-row justify-center" onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
            <Text className="text-white font-bold">{loading ? 'Posting...' : 'Confirm & Post'}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}
