import React, { useState } from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity,
  ActivityIndicator, KeyboardAvoidingView, Platform, Alert
} from 'react-native';
import { router } from 'expo-router';
import api from '../../services/api';

const VEHICLE_TYPES = ['Mini Truck', 'Small Truck', 'Medium Truck', 'Large Truck', 'Trailer', 'Container'];
const CARGO_TYPES = ['General', 'Fragile', 'Perishable', 'Hazardous', 'Electronics', 'Furniture', 'Machinery'];

const STEPS = ['Pickup & Drop', 'Cargo Details', 'Pricing & Notes'];

export default function PostShipment() {
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    pickupCity: '', pickupAddress: '', pickupPincode: '',
    dropCity: '', dropAddress: '', dropPincode: '',
    weight: '', truckType: '', cargoType: '',
    description: '', estimatedPrice: '', notes: '',
  });

  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = async () => {
    if (!form.pickupCity || !form.dropCity || !form.weight || !form.truckType) {
      Alert.alert('Missing Fields', 'Please fill all required fields.');
      return;
    }
    try {
      setLoading(true);
      await api.post('/shipments', {
        pickup: { city: form.pickupCity, address: form.pickupAddress, pincode: form.pickupPincode },
        drop: { city: form.dropCity, address: form.dropAddress, pincode: form.dropPincode },
        weight: parseFloat(form.weight) || 0,
        truckType: form.truckType,
        cargoType: form.cargoType,
        description: form.description,
        estimatedPrice: parseFloat(form.estimatedPrice) || 0,
        notes: form.notes,
      });
      Alert.alert('Success', 'Shipment posted successfully!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to post shipment');
    } finally { setLoading(false); }
  };

  const Field = ({ label, value, onChangeText, placeholder, keyboardType = 'default', multiline = false }: any) => (
    <View className="mb-4">
      <Text className="text-[10px] font-bold tracking-wider text-muted mb-1.5 ml-1">{label}</Text>
      <TextInput
        className={`bg-white rounded-xl px-4 py-3.5 text-base border border-primary/10 ${multiline ? 'h-24' : ''}`}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'auto'}
      />
    </View>
  );

  const ChipSelector = ({ label, options, selected, onSelect }: any) => (
    <View className="mb-4">
      <Text className="text-[10px] font-bold tracking-wider text-muted mb-2 ml-1">{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2">
          {options.map((opt: string) => (
            <TouchableOpacity
              key={opt}
              onPress={() => onSelect(opt)}
              className={`px-3.5 py-2 rounded-xl border-2 ${selected === opt ? 'bg-primary border-primary' : 'border-primary/20 bg-white'}`}
            >
              <Text className={`text-sm font-bold ${selected === opt ? 'text-accent' : 'text-muted'}`}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );

  return (
    <KeyboardAvoidingView className="flex-1 bg-gray-50" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Step indicator */}
      <View className="bg-white px-4 py-3 border-b border-primary/10">
        <View className="flex-row gap-2">
          {STEPS.map((s, i) => (
            <View key={i} className="flex-1">
              <View className={`h-1.5 rounded-full ${i <= step ? 'bg-primary' : 'bg-gray-200'}`} />
              <Text className={`text-[9px] mt-1 font-bold text-center ${i <= step ? 'text-primary' : 'text-gray-400'}`}>{s}</Text>
            </View>
          ))}
        </View>
      </View>

      <ScrollView className="flex-1 px-4 pt-5">
        {step === 0 && (
          <>
            <Text className="text-base font-bold text-primary mb-4">📍 Pickup Location</Text>
            <Field label="PICKUP CITY *" value={form.pickupCity} onChangeText={(v: string) => set('pickupCity', v)} placeholder="e.g. Mumbai" />
            <Field label="PICKUP ADDRESS" value={form.pickupAddress} onChangeText={(v: string) => set('pickupAddress', v)} placeholder="Street, locality..." />
            <Field label="PINCODE" value={form.pickupPincode} onChangeText={(v: string) => set('pickupPincode', v)} placeholder="400001" keyboardType="numeric" />
            <View className="border-t border-primary/10 my-4" />
            <Text className="text-base font-bold text-primary mb-4">🏁 Drop Location</Text>
            <Field label="DROP CITY *" value={form.dropCity} onChangeText={(v: string) => set('dropCity', v)} placeholder="e.g. Delhi" />
            <Field label="DROP ADDRESS" value={form.dropAddress} onChangeText={(v: string) => set('dropAddress', v)} placeholder="Street, locality..." />
            <Field label="PINCODE" value={form.dropPincode} onChangeText={(v: string) => set('dropPincode', v)} placeholder="110001" keyboardType="numeric" />
          </>
        )}
        {step === 1 && (
          <>
            <Text className="text-base font-bold text-primary mb-4">📦 Cargo Information</Text>
            <Field label="WEIGHT (KG) *" value={form.weight} onChangeText={(v: string) => set('weight', v)} placeholder="e.g. 1500" keyboardType="numeric" />
            <ChipSelector label="TRUCK TYPE *" options={VEHICLE_TYPES} selected={form.truckType} onSelect={(v: string) => set('truckType', v)} />
            <ChipSelector label="CARGO TYPE" options={CARGO_TYPES} selected={form.cargoType} onSelect={(v: string) => set('cargoType', v)} />
            <Field label="DESCRIPTION" value={form.description} onChangeText={(v: string) => set('description', v)} placeholder="Describe your cargo..." multiline />
          </>
        )}
        {step === 2 && (
          <>
            <Text className="text-base font-bold text-primary mb-4">💰 Pricing & Notes</Text>
            <Field label="ESTIMATED PRICE (?)" value={form.estimatedPrice} onChangeText={(v: string) => set('estimatedPrice', v)} placeholder="e.g. 25000" keyboardType="numeric" />
            <Field label="ADDITIONAL NOTES" value={form.notes} onChangeText={(v: string) => set('notes', v)} placeholder="Special instructions..." multiline />

            {/* Summary */}
            <View className="bg-white border border-primary/10 rounded-2xl p-4 mt-2 mb-4">
              <Text className="font-bold text-primary mb-3">Order Summary</Text>
              {[
                ['From', form.pickupCity],
                ['To', form.dropCity],
                ['Weight', form.weight ? `${form.weight} kg` : '�'],
                ['Truck', form.truckType || '�'],
                ['Cargo', form.cargoType || '�'],
              ].map(([k, v]) => (
                <View key={k} className="flex-row justify-between py-1 border-b border-gray-50">
                  <Text className="text-muted text-sm">{k}</Text>
                  <Text className="text-primary font-bold text-sm">{v}</Text>
                </View>
              ))}
            </View>
          </>
        )}
        <View className="h-6" />
      </ScrollView>

      {/* Navigation Buttons */}
      <View className="px-4 pb-6 pt-3 bg-white border-t border-primary/10 flex-row gap-3">
        {step > 0 && (
          <TouchableOpacity
            className="flex-1 border-2 border-primary py-4 rounded-xl items-center"
            onPress={() => setStep(s => s - 1)}
          >
            <Text className="text-primary font-bold">? Back</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          className="flex-1 bg-primary py-4 rounded-xl items-center flex-row justify-center"
          onPress={step < STEPS.length - 1 ? () => setStep(s => s + 1) : handleSubmit}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
          <Text className="text-accent font-bold">
            {step < STEPS.length - 1 ? 'Next ?' : 'Post Shipment'}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
