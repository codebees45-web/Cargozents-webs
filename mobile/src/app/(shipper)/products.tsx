import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
  RefreshControl, Modal, TextInput, Alert
} from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

interface Product {
  _id: string;
  name: string;
  description?: string;
  unit?: string;
  weight?: number;
  category?: string;
}

export default function ShipperProducts() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [form, setForm] = useState({ name: '', description: '', unit: '', weight: '', category: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/products');
      setProducts(res.data.products || res.data || []);
    } catch { setProducts([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const openAdd = () => {
    setEditProduct(null);
    setForm({ name: '', description: '', unit: '', weight: '', category: '' });
    setModalVisible(true);
  };

  const openEdit = (p: Product) => {
    setEditProduct(p);
    setForm({ name: p.name, description: p.description || '', unit: p.unit || '', weight: String(p.weight || ''), category: p.category || '' });
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.name) { Alert.alert('Error', 'Product name is required'); return; }
    try {
      setSaving(true);
      const payload = { ...form, weight: parseFloat(form.weight) || 0 };
      if (editProduct) {
        await api.put(`/products/${editProduct._id}`, payload);
      } else {
        await api.post('/products', payload);
      }
      setModalVisible(false);
      load();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Failed to save product');
    } finally { setSaving(false); }
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Product', 'Are you sure?', [
      { text: 'Cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try { await api.delete(`/products/${id}`); load(); } catch {}
      }},
    ]);
  };

  const set = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }));

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {products === null ? (
          <ActivityIndicator color="#1B4D3E" className="mt-10" />
        ) : products.length === 0 ? (
          <EmptyState title="No products" body="Add your product catalog to speed up shipment posting." icon="🛒" />
        ) : (
          products.map(p => (
            <View key={p._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10 shadow-sm shadow-primary/5">
              <View className="flex-row justify-between items-start">
                <View className="flex-1 mr-3">
                  <Text className="font-bold text-primary text-base">{p.name}</Text>
                  {!!p.description && <Text className="text-muted text-xs mt-1">{p.description}</Text>}
                  <View className="flex-row flex-wrap gap-2 mt-2">
                    {!!p.unit && <View className="bg-secondary/40 px-2 py-0.5 rounded-lg"><Text className="text-[10px] font-bold text-primary">{p.unit}</Text></View>}
                    {!!p.weight && <View className="bg-secondary/40 px-2 py-0.5 rounded-lg"><Text className="text-[10px] font-bold text-primary">{p.weight} kg</Text></View>}
                    {!!p.category && <View className="bg-mint px-2 py-0.5 rounded-lg"><Text className="text-[10px] font-bold text-primary">{p.category}</Text></View>}
                  </View>
                </View>
                <View className="flex-row gap-2">
                  <TouchableOpacity onPress={() => openEdit(p)} className="bg-primary/10 px-3 py-2 rounded-xl">
                    <Text className="text-xs font-bold text-primary">Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(p._id)} className="bg-red-50 px-3 py-2 rounded-xl">
                    <Text className="text-xs font-bold text-red-500">Del</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ))
        )}
        <View className="h-24" />
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity
        className="absolute bottom-6 left-5 right-5 bg-primary py-4 rounded-2xl items-center flex-row justify-center"
        style={{ shadowColor: '#1B4D3E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 }}
        onPress={openAdd}
      >
        <Text className="text-accent font-bold text-base">+ Add Product</Text>
      </TouchableOpacity>

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View className="flex-1 bg-black/40 justify-end">
          <View className="bg-white rounded-t-3xl px-5 pt-5 pb-8">
            <View className="flex-row justify-between items-center mb-5">
              <Text className="text-lg font-bold text-primary">{editProduct ? 'Edit Product' : 'Add Product'}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)} className="p-2">
                <Text className="text-muted text-lg">?</Text>
              </TouchableOpacity>
            </View>
            {[
              { key: 'name', label: 'PRODUCT NAME *', placeholder: 'e.g. Rice Bags' },
              { key: 'description', label: 'DESCRIPTION', placeholder: 'Brief description...' },
              { key: 'category', label: 'CATEGORY', placeholder: 'e.g. Food & Grains' },
              { key: 'unit', label: 'UNIT', placeholder: 'e.g. Bags, Boxes, Tonnes' },
              { key: 'weight', label: 'WEIGHT PER UNIT (KG)', placeholder: '50', kbType: 'numeric' },
            ].map(f => (
              <View key={f.key} className="mb-3">
                <Text className="text-[10px] font-bold text-muted mb-1 ml-1">{f.label}</Text>
                <TextInput
                  className="bg-gray-50 rounded-xl px-4 py-3 border border-primary/10"
                  placeholder={f.placeholder}
                  placeholderTextColor="#9CA3AF"
                  value={(form as any)[f.key]}
                  onChangeText={(v: string) => set(f.key, v)}
                  keyboardType={(f as any).kbType || 'default'}
                />
              </View>
            ))}
            <TouchableOpacity
              className="bg-primary py-4 rounded-xl items-center mt-2 flex-row justify-center"
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
              <Text className="text-accent font-bold text-base">{editProduct ? 'Save Changes' : 'Add Product'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
