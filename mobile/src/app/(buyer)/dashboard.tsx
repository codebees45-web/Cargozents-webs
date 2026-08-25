import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import api from '../../services/api';
import StatCard from '@/components/ui/StatCard';
import LoadCard from '@/components/ui/LoadCard';
import EmptyState from '@/components/ui/EmptyState';

const QUICK_ACTIONS = [
  { icon: '📦', label: 'Book', route: '/(buyer)/book-shipment' },
  { icon: '📋', label: 'Orders', route: '/(buyer)/orders' },
  { icon: '💳', label: 'Payments', route: '/(buyer)/payments' },
  { icon: '🧾', label: 'Invoices', route: '/(buyer)/invoices' },
  { icon: '📍', label: 'Addresses', route: '/(buyer)/addresses' },
  { icon: '🔔', label: 'Alerts', route: '/(buyer)/notifications' },
  { icon: '🎧', label: 'Support', route: '/(buyer)/support' },
  { icon: '⚙️', label: 'Settings', route: '/(buyer)/settings' },
];

export default function BuyerDashboard() {
  const { user } = useAuth();
  const [shipments, setShipments] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const res = await api.get('/shipments');
      setShipments(res.data.shipments || []);
    } catch (err) {
      console.error('Failed to load buyer data', err);
      setShipments([]);
    }
  };

  useEffect(() => { setTimeout(() => loadData(), 0); }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  if (!user || shipments === null) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#1B4D3E" />
      </View>
    );
  }

  const inTransit = shipments.filter(s => s.status === 'in_transit').length;
  const delivered = shipments.filter(s => s.status === 'delivered').length;

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 py-5"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {/* Welcome */}
        <View className="mb-5">
          <Text className="text-2xl font-bold text-primary">Hello, {user.name?.split(' ')[0]}</Text>
          <Text className="text-muted mt-0.5 text-sm">Manage your freight logistics</Text>
        </View>

        {/* Stats */}
        <View className="flex-row gap-3 mb-5">
          <StatCard label="TOTAL POSTED" value={shipments.length} />
          <StatCard label="IN TRANSIT" value={inTransit} color="#F59E0B" />
          <StatCard label="DELIVERED" value={delivered} color="#10B981" />
        </View>

        {/* Quick Actions Grid */}
        <View className="flex-row flex-wrap gap-3 mb-6">
          {QUICK_ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.label}
              className="bg-white p-3 rounded-2xl border border-primary/10 items-center shadow-sm shadow-primary/5"
              style={{ width: '22.5%' }}
              onPress={() => router.push(action.route as any)}
            >
              <Text className="text-xl mb-1">{action.icon}</Text>
              <Text className="text-[10px] font-bold text-muted">{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Shipments */}
        <Text className="font-bold text-lg text-primary mb-3">Recent Shipments</Text>

        {shipments.length === 0 ? (
          <EmptyState
            title="No shipments yet"
            body="Post your first shipment to get started with CargoZents."
            icon="📦"
          />
        ) : (
          shipments.slice(0, 5).map(shipment => (
            <LoadCard
              key={shipment._id}
              shipment={shipment}
              onPress={() => router.push({ pathname: '/(buyer)/order-details' as any, params: { id: shipment._id } })}
            />
          ))
        )}

        <View className="h-24" />
      </ScrollView>

      {/* Post Shipment FAB */}
      <TouchableOpacity
        className="absolute bottom-6 left-5 right-5 bg-primary py-4 rounded-2xl items-center flex-row justify-center"
        style={{ shadowColor: '#1B4D3E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 8 }}
        onPress={() => router.push('/(buyer)/post-shipment')}
      >
        <Text className="text-accent font-bold text-base uppercase tracking-wide">+ Post New Shipment</Text>
      </TouchableOpacity>
    </View>
  );
}
