import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TextInput, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

const VEHICLE_OPTIONS = [
  { value: 'mini_truck', label: 'Mini Truck' },
  { value: 'tempo', label: 'Tempo' },
  { value: 'open_body', label: 'Open Body' },
  { value: 'container', label: 'Container' },
  { value: 'trailer', label: 'Trailer' },
];

const DOC_TYPES: Record<string, { label: string; vehicleScoped: boolean }> = {
  driving_license: { label: 'Driving License', vehicleScoped: false },
  selfie: { label: 'Selfie', vehicleScoped: false },
  rc: { label: 'RC (Registration Certificate)', vehicleScoped: true },
  permit: { label: 'Permit', vehicleScoped: true },
  insurance: { label: 'Insurance', vehicleScoped: true },
  vehicle_photo: { label: 'Vehicle Photo', vehicleScoped: true },
};

export default function DriverDocuments() {
  const [vehicles, setVehicles] = useState<any[] | null>(null);
  const [documents, setDocuments] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showVehicleForm, setShowVehicleForm] = useState(false);
  const [showDocForm, setShowDocForm] = useState(false);
  const [vehicleForm, setVehicleForm] = useState({ registrationNumber: '', type: 'mini_truck', capacityWeight: '' });
  const [docForm, setDocForm] = useState({ type: 'driving_license', fileUrl: '', vehicleId: '' });
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    try {
      const [vRes, dRes] = await Promise.all([api.get('/drivers/vehicles/mine'), api.get('/drivers/documents/mine')]);
      setVehicles(vRes.data.vehicles || []);
      setDocuments(dRes.data.documents || []);
    } catch { setError('Could not load data.'); }
  };

  useEffect(() => { setTimeout(() => loadAll(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await loadAll(); setRefreshing(false); };

  const submitVehicle = async () => {
    if (!vehicleForm.registrationNumber || !vehicleForm.capacityWeight) return Alert.alert('Missing', 'Fill all fields');
    setSaving(true);
    try {
      await api.post('/drivers/vehicles', { ...vehicleForm, capacityWeight: Number(vehicleForm.capacityWeight) });
      setVehicleForm({ registrationNumber: '', type: 'mini_truck', capacityWeight: '' });
      setShowVehicleForm(false);
      loadAll();
    } catch (err: any) { Alert.alert('Error', err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  const submitDocument = async () => {
    if (!docForm.fileUrl) return Alert.alert('Missing', 'File URL required');
    setSaving(true);
    try {
      const isVehicleScoped = DOC_TYPES[docForm.type]?.vehicleScoped;
      await api.post('/drivers/documents', { type: docForm.type, fileUrl: docForm.fileUrl, vehicleId: isVehicleScoped ? docForm.vehicleId : undefined });
      setDocForm({ type: 'driving_license', fileUrl: '', vehicleId: '' });
      setShowDocForm(false);
      loadAll();
    } catch (err: any) { Alert.alert('Error', err.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}>
      {error ? <Text className="text-red-500 text-sm mb-4">{error}</Text> : null}

      {/* Vehicles Section */}
      <Text className="font-bold text-lg text-[#1B4D3E] mb-3">My Vehicles</Text>
      <TouchableOpacity className="bg-[#1B4D3E] py-3 rounded-xl items-center mb-3" onPress={() => setShowVehicleForm(!showVehicleForm)}>
        <Text className="text-white font-bold">{showVehicleForm ? 'Cancel' : '+ Register Vehicle'}</Text>
      </TouchableOpacity>

      {showVehicleForm && (
        <View className="bg-white p-4 rounded-2xl border border-gray-100 mb-4">
          <View className="mb-3">
            <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1 ml-1">REG NUMBER</Text>
            <TextInput className="bg-gray-50 rounded-xl px-4 py-3 text-sm border border-gray-100" placeholder="TN01AB1234" placeholderTextColor="#9CA3AF" value={vehicleForm.registrationNumber} onChangeText={t => setVehicleForm(p => ({...p, registrationNumber: t}))} />
          </View>
          <View className="mb-3">
            <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-2 ml-1">VEHICLE TYPE</Text>
            <View className="flex-row flex-wrap gap-2">
              {VEHICLE_OPTIONS.map(v => (
                <TouchableOpacity key={v.value} onPress={() => setVehicleForm(p => ({...p, type: v.value}))} className={`px-3 py-2 rounded-full border ${vehicleForm.type === v.value ? 'bg-[#1B4D3E] border-[#1B4D3E]' : 'bg-white border-gray-200'}`}>
                  <Text className={`text-xs font-bold ${vehicleForm.type === v.value ? 'text-white' : 'text-gray-500'}`}>{v.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View className="mb-3">
            <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1 ml-1">CAPACITY (KG)</Text>
            <TextInput className="bg-gray-50 rounded-xl px-4 py-3 text-sm border border-gray-100" placeholder="1500" placeholderTextColor="#9CA3AF" keyboardType="number-pad" value={vehicleForm.capacityWeight} onChangeText={t => setVehicleForm(p => ({...p, capacityWeight: t}))} />
          </View>
          <TouchableOpacity className="bg-[#1B4D3E] py-3 rounded-xl items-center" onPress={submitVehicle} disabled={saving}>
            <Text className="text-white font-bold">{saving ? 'Registering...' : 'Register Vehicle'}</Text>
          </TouchableOpacity>
        </View>
      )}

      {vehicles === null ? <ActivityIndicator color="#1B4D3E" /> : vehicles.length === 0 ? (
        <EmptyState title="No vehicles" body="Register your first vehicle above." icon="🚚" />
      ) : (
        vehicles.map(v => (
          <View key={v._id} className="bg-white p-4 rounded-2xl border border-gray-100 mb-2">
            <View className="flex-row justify-between items-center">
              <Text className="text-sm font-bold text-gray-700">{v.registrationNumber} · {v.type?.replace('_', ' ')}</Text>
              <View className={`px-2.5 py-1 rounded-full ${v.isVerified ? 'bg-green-50' : 'bg-amber-50'}`}>
                <Text className={`text-[10px] font-bold ${v.isVerified ? 'text-green-700' : 'text-amber-700'}`}>
                  {v.isVerified ? 'VERIFIED' : 'PENDING'}
                </Text>
              </View>
            </View>
          </View>
        ))
      )}

      {/* Documents Section */}
      <Text className="font-bold text-lg text-[#1B4D3E] mt-6 mb-3">My Documents</Text>
      <TouchableOpacity className="bg-[#1B4D3E] py-3 rounded-xl items-center mb-3" onPress={() => setShowDocForm(!showDocForm)}>
        <Text className="text-white font-bold">{showDocForm ? 'Cancel' : '+ Upload Document'}</Text>
      </TouchableOpacity>

      {showDocForm && (
        <View className="bg-white p-4 rounded-2xl border border-gray-100 mb-4">
          <View className="mb-3">
            <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-2 ml-1">DOCUMENT TYPE</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {Object.entries(DOC_TYPES).map(([key, val]) => (
                  <TouchableOpacity key={key} onPress={() => setDocForm(p => ({...p, type: key, vehicleId: ''}))} className={`px-3 py-2 rounded-full border ${docForm.type === key ? 'bg-[#1B4D3E] border-[#1B4D3E]' : 'bg-white border-gray-200'}`}>
                    <Text className={`text-xs font-bold ${docForm.type === key ? 'text-white' : 'text-gray-500'}`}>{val.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
          {DOC_TYPES[docForm.type]?.vehicleScoped && vehicles && vehicles.length > 0 && (
            <View className="mb-3">
              <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-2 ml-1">VEHICLE</Text>
              <View className="flex-row flex-wrap gap-2">
                {vehicles.map(v => (
                  <TouchableOpacity key={v._id} onPress={() => setDocForm(p => ({...p, vehicleId: v._id}))} className={`px-3 py-2 rounded-full border ${docForm.vehicleId === v._id ? 'bg-[#1B4D3E] border-[#1B4D3E]' : 'bg-white border-gray-200'}`}>
                    <Text className={`text-xs font-bold ${docForm.vehicleId === v._id ? 'text-white' : 'text-gray-500'}`}>{v.registrationNumber}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
          <View className="mb-3">
            <Text className="text-[10px] font-bold tracking-wider text-gray-400 mb-1 ml-1">FILE URL</Text>
            <TextInput className="bg-gray-50 rounded-xl px-4 py-3 text-sm border border-gray-100" placeholder="https://..." placeholderTextColor="#9CA3AF" autoCapitalize="none" value={docForm.fileUrl} onChangeText={t => setDocForm(p => ({...p, fileUrl: t}))} />
            <Text className="text-[10px] text-gray-400 mt-1 ml-1">Upload to any image host and paste the link here.</Text>
          </View>
          <TouchableOpacity className="bg-[#1B4D3E] py-3 rounded-xl items-center" onPress={submitDocument} disabled={saving}>
            <Text className="text-white font-bold">{saving ? 'Submitting...' : 'Submit for Review'}</Text>
          </TouchableOpacity>
        </View>
      )}

      {documents === null ? <ActivityIndicator color="#1B4D3E" /> : documents.length === 0 ? (
        <EmptyState title="No documents" body="Submit documents above to get verified." icon="📄" />
      ) : (
        documents.map(d => (
          <View key={d._id} className="bg-white p-4 rounded-2xl border border-gray-100 mb-2">
            <View className="flex-row justify-between items-center">
              <Text className="text-sm font-bold text-gray-700">{DOC_TYPES[d.type]?.label || d.type}{d.vehicle?.registrationNumber ? ` · ${d.vehicle.registrationNumber}` : ''}</Text>
              <View className={`px-2.5 py-1 rounded-full ${d.status === 'approved' ? 'bg-green-50' : d.status === 'rejected' ? 'bg-red-50' : 'bg-amber-50'}`}>
                <Text className={`text-[10px] font-bold ${d.status === 'approved' ? 'text-green-700' : d.status === 'rejected' ? 'text-red-600' : 'text-amber-700'}`}>
                  {d.status?.toUpperCase()}
                </Text>
              </View>
            </View>
            {d.status === 'rejected' && d.rejectionReason && <Text className="text-red-400 text-xs mt-1">{d.rejectionReason}</Text>}
          </View>
        ))
      )}
      <View className="h-6" />
    </ScrollView>
  );
}
