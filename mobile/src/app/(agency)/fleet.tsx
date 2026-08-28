import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  RefreshControl, Modal, TextInput, Alert
} from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

const TRUCK_TYPES = ['Mini Truck', 'Small Truck', 'Medium Truck', 'Large Truck', 'Trailer', 'Container'];
const STATUS_OPTIONS = ['available', 'busy', 'maintenance'];

export default function AgencyFleet() {
  const [fleet, setFleet] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({ vehicleNumber: '', truckType: '', capacity: '', driverName: '', status: 'available' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/agency/fleet');
      setFleet(res.data.fleet || res.data || []);
    } catch { setFleet([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const handleAdd = async () => {
    if (!form.vehicleNumber || !form.truckType) {
      Alert.alert('Missing', 'Vehicle number and type are required.');
      return;
    }
    try {
      setSaving(true);
      await api.post('/agency/fleet', { ...form, capacity: parseFloat(form.capacity) || 0 });
      setModalVisible(false);
      setForm({ vehicleNumber: '', truckType: '', capacity: '', driverName: '', status: 'available' });
      load();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed');
    } finally { setSaving(false); }
  };

  const deleteTruck = (id: string) => {
    Alert.alert('Remove Truck', 'Remove this truck from fleet?', [
      { text: 'Cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try { await api.delete(`/agency/fleet/${id}`); load(); } catch {}
      }},
    ]);
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const statusColor = (s: string) => s === 'available' ? 'text-success' : s === 'busy' ? 'text-warning' : 'text-red-500';
  const statusBg = (s: string) => s === 'available' ? 'bg-success/10' : s === 'busy' ? 'bg-warning/10' : 'bg-red-50';

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {fleet === null ? (
          <ActivityIndicator color="#1B4D3E" className="mt-10" />
        ) : fleet.length === 0 ? (
          <EmptyState title="No trucks" body="Add trucks to your fleet to start accepting orders." icon="??" />
        ) : (
          fleet.map(truck => (
            <View key={truck._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10 shadow-sm shadow-primary/5">
              <View className="flex-row justify-between items-start">
                <View className="flex-1">
                  <Text className="font-bold text-primary text-base">{truck.vehicleNumber}</Text>
                  <Text className="text-muted text-sm">{truck.truckType}</Text>
                  {!!truck.capacity && <Text className="text-xs text-muted mt-0.5">Capacity: {truck.capacity} ton</Text>}
                  {!!truck.driverName && <Text className="text-xs text-muted">?? {truck.driverName}</Text>}
                </View>
                <View className="items-end gap-2">
                  <View className={`px-2.5 py-1 rounded-full ${statusBg(truck.status || 'available')}`}>
                    <Text className={`text-[10px] font-bold capitalize ${statusColor(truck.status || 'available')}`}>{truck.status || 'available'}</Text>
                  </View>
                  <TouchableOpacity onPress={() => deleteTruck(truck._id)} className="bg-red-50 px-2 py-1 rounded-lg">
                    <Text className="text-red-500 text-xs font-bold">Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))
        )}
        <View className="h-24" />
      </ScrollView>

      <TouchableOpacity
        className="absolute bottom-6 left-5 right-5 bg-primary py-4 rounded-2xl items-center"
        style={{ shadowColor: '#1B4D3E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 }}
        onPress={() => setModalVisible(true)}
      >
        <Text className="text-accent font-bold text-base">+ Add Truck</Text>
      </TouchableOpacity>

      <Modal visible={modalVisible} transparent animationType="slide">
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white rounded-t-3xl px-5 pt-5 pb-8">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-lg font-bold text-primary">Add Truck</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}><Text className="text-muted text-lg">?</Text></TouchableOpacity>
            </View>
            <View className="mb-3">
              <Text className="text-[10px] font-bold text-muted mb-1 ml-1">VEHICLE NUMBER *</Text>
              <TextInput className="bg-gray-50 rounded-xl px-4 py-3 border border-primary/10" placeholder="MH 01 AB 1234" placeholderTextColor="#9CA3AF" value={form.vehicleNumber} onChangeText={(v: string) => set('vehicleNumber', v)} />
            </View>
            <View className="mb-3">
              <Text className="text-[10px] font-bold text-muted mb-2 ml-1">TRUCK TYPE *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {TRUCK_TYPES.map(t => (
                    <TouchableOpacity key={t} onPress={() => set('truckType', t)} className={`px-3 py-2 rounded-xl border-2 ${form.truckType === t ? 'bg-primary border-primary' : 'border-primary/20 bg-white'}`}>
                      <Text className={`text-xs font-bold ${form.truckType === t ? 'text-accent' : 'text-muted'}`}>{t}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
            <View className="mb-3">
              <Text className="text-[10px] font-bold text-muted mb-1 ml-1">CAPACITY (TONNES)</Text>
              <TextInput className="bg-gray-50 rounded-xl px-4 py-3 border border-primary/10" placeholder="e.g. 10" placeholderTextColor="#9CA3AF" value={form.capacity} onChangeText={(v: string) => set('capacity', v)} keyboardType="numeric" />
            </View>
            <View className="mb-3">
              <Text className="text-[10px] font-bold text-muted mb-1 ml-1">DRIVER NAME (OPTIONAL)</Text>
              <TextInput className="bg-gray-50 rounded-xl px-4 py-3 border border-primary/10" placeholder="Assigned driver name" placeholderTextColor="#9CA3AF" value={form.driverName} onChangeText={(v: string) => set('driverName', v)} />
            </View>
            <View className="mb-4">
              <Text className="text-[10px] font-bold text-muted mb-2 ml-1">STATUS</Text>
              <View className="flex-row gap-2">
                {STATUS_OPTIONS.map(s => (
                  <TouchableOpacity key={s} onPress={() => set('status', s)} className={`flex-1 py-2 rounded-xl border-2 items-center ${form.status === s ? 'bg-primary border-primary' : 'border-primary/20 bg-white'}`}>
                    <Text className={`text-xs font-bold capitalize ${form.status === s ? 'text-accent' : 'text-muted'}`}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <TouchableOpacity className="bg-primary py-4 rounded-xl items-center flex-row justify-center" onPress={handleAdd} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-accent font-bold">Add Truck</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
