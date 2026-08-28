import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, Modal, TextInput, Alert } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

export default function AdminNotifications() {
  const [notifications, setNotifications] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', targetRole: 'all' });
  const [sending, setSending] = useState(false);

  const ROLES = [{ l: 'All Users', v: 'all' }, { l: 'Drivers', v: 'driver' }, { l: 'Buyers', v: 'buyer' }, { l: 'Shippers', v: 'shipper' }];

  const load = async () => {
    try {
      const res = await api.get('/admin/notifications');
      setNotifications(res.data.notifications || res.data || []);
    } catch { setNotifications([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const send = async () => {
    if (!form.title || !form.message) { Alert.alert('Missing', 'Title and message required.'); return; }
    try {
      setSending(true);
      await api.post('/admin/notifications', form);
      setModal(false);
      setForm({ title: '', message: '', targetRole: 'all' });
      load();
      Alert.alert('Sent', 'Notification broadcast sent!');
    } catch (err: any) { Alert.alert('Error', err.response?.data?.message || 'Failed');
    } finally { setSending(false); }
  };

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {notifications === null ? <ActivityIndicator color="#1B4D3E" className="mt-10" /> :
         notifications.length === 0 ? <EmptyState title="No notifications sent" body="Broadcast notifications to users." icon="??" /> :
         notifications.map(n => (
          <View key={n._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10">
            <Text className="font-bold text-primary">{n.title}</Text>
            <Text className="text-muted text-sm mt-1">{n.message}</Text>
            <View className="flex-row justify-between mt-2">
              {n.targetRole && <View className="bg-primary/10 px-2 py-0.5 rounded-full"><Text className="text-[10px] font-bold text-primary capitalize">{n.targetRole}</Text></View>}
              <Text className="text-gray-400 text-[10px]">{n.createdAt ? new Date(n.createdAt).toLocaleDateString('en-IN') : ''}</Text>
            </View>
          </View>
        ))}
        <View className="h-24" />
      </ScrollView>

      <TouchableOpacity
        className="absolute bottom-6 left-5 right-5 bg-primary py-4 rounded-2xl items-center"
        style={{ shadowColor: '#1B4D3E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 }}
        onPress={() => setModal(true)}
      >
        <Text className="text-accent font-bold text-base">?? Send Broadcast</Text>
      </TouchableOpacity>

      <Modal visible={modal} transparent animationType="slide">
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white rounded-t-3xl px-5 pt-5 pb-8">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-lg font-bold text-primary">Broadcast Notification</Text>
              <TouchableOpacity onPress={() => setModal(false)}><Text className="text-muted text-lg">?</Text></TouchableOpacity>
            </View>
            <View className="mb-3">
              <Text className="text-[10px] font-bold text-muted mb-2 ml-1">TARGET AUDIENCE</Text>
              <View className="flex-row gap-2">
                {ROLES.map(r => (
                  <TouchableOpacity key={r.v} onPress={() => set('targetRole', r.v)} className={`flex-1 py-2 rounded-xl border-2 items-center ${form.targetRole === r.v ? 'bg-primary border-primary' : 'border-primary/20 bg-white'}`}>
                    <Text className={`text-xs font-bold ${form.targetRole === r.v ? 'text-accent' : 'text-muted'}`}>{r.l}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View className="mb-3">
              <Text className="text-[10px] font-bold text-muted mb-1 ml-1">TITLE *</Text>
              <TextInput className="bg-gray-50 rounded-xl px-4 py-3 border border-primary/10" placeholder="Notification title" placeholderTextColor="#9CA3AF" value={form.title} onChangeText={(v: string) => set('title', v)} />
            </View>
            <View className="mb-4">
              <Text className="text-[10px] font-bold text-muted mb-1 ml-1">MESSAGE *</Text>
              <TextInput className="bg-gray-50 rounded-xl px-4 py-3 border border-primary/10 h-24" placeholder="Notification message..." placeholderTextColor="#9CA3AF" value={form.message} onChangeText={(v: string) => set('message', v)} multiline textAlignVertical="top" />
            </View>
            <TouchableOpacity className="bg-primary py-4 rounded-xl items-center flex-row justify-center" onPress={send} disabled={sending}>
              {sending ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-accent font-bold">Send Broadcast</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
