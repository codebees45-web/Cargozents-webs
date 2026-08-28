import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, RefreshControl, ActivityIndicator,
  TouchableOpacity, Modal, TextInput, Alert
} from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';
import StatusBadge from '@/components/ui/StatusBadge';

export default function ShipperPrebooking() {
  const [prebookings, setPrebookings] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({ pickupCity: '', dropCity: '', date: '', weight: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/prebookings/shipper');
      setPrebookings(res.data.prebookings || res.data || []);
    } catch { setPrebookings([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const cancel = (id: string) => {
    Alert.alert('Cancel Prebooking', 'Are you sure?', [
      { text: 'No' },
      { text: 'Yes', style: 'destructive', onPress: async () => {
        try { await api.patch(`/prebookings/${id}/cancel`); load(); } catch {}
      }},
    ]);
  };

  const submit = async () => {
    if (!form.pickupCity || !form.dropCity || !form.date) {
      Alert.alert('Missing Fields', 'Please fill pickup city, drop city and date.');
      return;
    }
    try {
      setSaving(true);
      await api.post('/prebookings', { ...form, role: 'shipper' });
      setModalVisible(false);
      setForm({ pickupCity: '', dropCity: '', date: '', weight: '', notes: '' });
      load();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to create prebooking');
    } finally { setSaving(false); }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {prebookings === null ? (
          <ActivityIndicator color="#1B4D3E" className="mt-10" />
        ) : prebookings.length === 0 ? (
          <EmptyState title="No pre-bookings" body="Schedule your future shipments in advance." icon="📅" />
        ) : (
          prebookings.map(pb => (
            <View key={pb._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10 shadow-sm shadow-primary/5">
              <View className="flex-row justify-between items-start mb-2">
                <View className="flex-1">
                  <Text className="font-bold text-primary">
                    {pb.pickupCity || pb.pickup?.city} {'->'} {pb.dropCity || pb.drop?.city}
                  </Text>
                  <Text className="text-muted text-xs mt-0.5">
                    {'📅'} {pb.date ? new Date(pb.date).toLocaleDateString('en-IN') : 'No date set'}
                  </Text>
                </View>
                <StatusBadge status={pb.status || 'pending'} />
              </View>
              {!!pb.weight && <Text className="text-muted text-xs">{'⚖️'} {pb.weight} kg</Text>}
              {!!pb.notes && <Text className="text-muted text-xs mt-1 italic">"{pb.notes}"</Text>}
              {pb.status === 'pending' && (
                <TouchableOpacity onPress={() => cancel(pb._id)} className="mt-3 border border-red-200 rounded-xl py-2 items-center">
                  <Text className="text-red-500 font-bold text-sm">Cancel Prebooking</Text>
                </TouchableOpacity>
              )}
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
        <Text className="text-accent font-bold text-base">+ New Pre-Booking</Text>
      </TouchableOpacity>

      <Modal visible={modalVisible} transparent animationType="slide">
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white rounded-t-3xl px-5 pt-5 pb-8">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-lg font-bold text-primary">New Pre-Booking</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}><Text className="text-muted text-lg">{'✕'}</Text></TouchableOpacity>
            </View>
            {[
              { k: 'pickupCity', l: 'PICKUP CITY *', p: 'e.g. Mumbai' },
              { k: 'dropCity', l: 'DROP CITY *', p: 'e.g. Delhi' },
              { k: 'date', l: 'PREFERRED DATE * (YYYY-MM-DD)', p: '2024-03-15' },
              { k: 'weight', l: 'ESTIMATED WEIGHT (KG)', p: '5000', kb: 'numeric' },
              { k: 'notes', l: 'NOTES', p: 'Any special requirements...' },
            ].map(f => (
              <View key={f.k} className="mb-3">
                <Text className="text-[10px] font-bold text-muted mb-1 ml-1">{f.l}</Text>
                <TextInput
                  className="bg-gray-50 rounded-xl px-4 py-3 border border-primary/10"
                  placeholder={f.p}
                  placeholderTextColor="#9CA3AF"
                  value={(form as any)[f.k]}
                  onChangeText={(v: string) => set(f.k, v)}
                  keyboardType={(f as any).kb || 'default'}
                />
              </View>
            ))}
            <TouchableOpacity
              className="bg-primary py-4 rounded-xl items-center flex-row justify-center mt-2"
              onPress={submit}
              disabled={saving}
            >
              {saving ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-accent font-bold">Confirm Pre-Booking</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
