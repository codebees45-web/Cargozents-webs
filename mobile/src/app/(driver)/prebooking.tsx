import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, Modal, TextInput, Alert } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';

export default function DriverPrebooking() {
  const [prebookings, setPrebookings] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ fromCity: '', toCity: '', date: '', truckType: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const TRUCK_TYPES = ['Mini Truck', 'Small Truck', 'Medium Truck', 'Large Truck', 'Trailer'];

  const load = async () => {
    try {
      const res = await api.get('/prebookings/driver');
      setPrebookings(res.data.prebookings || res.data || []);
    } catch { setPrebookings([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const cancel = (id: string) => {
    Alert.alert('Cancel', 'Cancel this pre-booking?', [
      { text: 'No' },
      { text: 'Yes', style: 'destructive', onPress: async () => {
        try { await api.patch(`/prebookings/${id}/cancel`); load(); } catch {}
      }},
    ]);
  };

  const submit = async () => {
    if (!form.fromCity || !form.toCity || !form.date) { Alert.alert('Missing', 'Fill required fields.'); return; }
    try {
      setSaving(true);
      await api.post('/prebookings', { pickupCity: form.fromCity, dropCity: form.toCity, date: form.date, truckType: form.truckType, notes: form.notes, role: 'driver' });
      setModal(false);
      setForm({ fromCity: '', toCity: '', date: '', truckType: '', notes: '' });
      load();
    } catch (err: any) { Alert.alert('Error', err.response?.data?.message || 'Failed');
    } finally { setSaving(false); }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView className="flex-1 px-4 pt-4" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}>
        {prebookings === null ? <ActivityIndicator color="#1B4D3E" className="mt-10" /> :
         prebookings.length === 0 ? <EmptyState title="No pre-bookings" body="Pre-book your route to get matched with loads." icon="📅" /> :
         prebookings.map(pb => (
          <View key={pb._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10">
            <View className="flex-row justify-between mb-2">
              <View className="flex-1">
                <Text className="font-bold text-primary">{pb.pickupCity || pb.fromCity} ? {pb.dropCity || pb.toCity}</Text>
                <Text className="text-muted text-xs mt-0.5">{'📅'} {pb.date ? new Date(pb.date).toLocaleDateString('en-IN') : '�'}</Text>
                {!!pb.truckType && <Text className="text-muted text-xs">{'🚛'} {pb.truckType}</Text>}
              </View>
              <StatusBadge status={pb.status || 'pending'} />
            </View>
            {!!pb.notes && <Text className="text-muted text-xs italic">"{pb.notes}"</Text>}
            {pb.status === 'pending' && (
              <TouchableOpacity onPress={() => cancel(pb._id)} className="mt-2 border border-red-200 rounded-xl py-2 items-center">
                <Text className="text-red-500 font-bold text-sm">Cancel</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        <View className="h-24" />
      </ScrollView>

      <TouchableOpacity
        className="absolute bottom-6 left-5 right-5 bg-primary py-4 rounded-2xl items-center"
        style={{ shadowColor: '#1B4D3E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 }}
        onPress={() => setModal(true)}
      >
        <Text className="text-accent font-bold text-base">+ New Pre-Booking</Text>
      </TouchableOpacity>

      <Modal visible={modal} transparent animationType="slide">
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white rounded-t-3xl px-5 pt-5 pb-8">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-lg font-bold text-primary">New Pre-Booking</Text>
              <TouchableOpacity onPress={() => setModal(false)}><Text className="text-muted text-lg">?</Text></TouchableOpacity>
            </View>
            {[
              { k: 'fromCity', l: 'FROM CITY *', p: 'e.g. Mumbai' },
              { k: 'toCity', l: 'TO CITY *', p: 'e.g. Delhi' },
              { k: 'date', l: 'DATE * (YYYY-MM-DD)', p: '2024-03-15' },
              { k: 'notes', l: 'NOTES', p: 'Any preferences...' },
            ].map(f => (
              <View key={f.k} className="mb-3">
                <Text className="text-[10px] font-bold text-muted mb-1 ml-1">{f.l}</Text>
                <TextInput className="bg-gray-50 rounded-xl px-4 py-3 border border-primary/10" placeholder={f.p} placeholderTextColor="#9CA3AF" value={(form as any)[f.k]} onChangeText={(v: string) => set(f.k, v)} />
              </View>
            ))}
            <View className="mb-4">
              <Text className="text-[10px] font-bold text-muted mb-2 ml-1">TRUCK TYPE</Text>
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
            <TouchableOpacity className="bg-primary py-4 rounded-xl items-center flex-row justify-center" onPress={submit} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-accent font-bold">Confirm Pre-Booking</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
