import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import api from '../../services/api';
import StatCard from '@/components/ui/StatCard';
import ShipmentCard from '@/components/ui/ShipmentCard';
import EmptyState from '@/components/ui/EmptyState';

const QUICK_ACTIONS = [
  { icon: '📦', label: 'Post', route: '/(shipper)/post-shipment' },
  { icon: '🚚', label: 'Shipments', route: '/(shipper)/shipments' },
  { icon: '📋', label: 'Orders', route: '/(shipper)/orders' },
  { icon: '🛒', label: 'Products', route: '/(shipper)/products' },
  { icon: '🔔', label: 'Alerts', route: '/(shipper)/notifications' },
  { icon: '🎧', label: 'Support', route: '/(shipper)/support' },
  { icon: '?', label: 'Plan', route: '/(shipper)/subscription' },
  { icon: '⚙️', label: 'Settings', route: '/(shipper)/settings' },
];

export default function ShipperDashboard() {
  const { user } = useAuth();
  const [shipments, setShipments] = useState<any[] | null>(null);
  const [orders, setOrders] = useState<any[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [sRes, oRes] = await Promise.all([
        api.get('/shipments/my').catch(() => ({ data: { shipments: [] } })),
        api.get('/orders/shipper').catch(() => ({ data: { orders: [] } })),
      ]);
      setShipments(sRes.data.shipments || sRes.data || []);
      setOrders(oRes.data.orders || oRes.data || []);
    } catch {
      setShipments([]);
      setOrders([]);
    }
  };

  useEffect(() => { setTimeout(() => loadData(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await loadData(); setRefreshing(false); };

  if (!user) return <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#1B4D3E" /></View>;

  const inTransit = shipments?.filter(s => s.status === 'in_transit').length ?? 0;
  const delivered = shipments?.filter(s => s.status === 'delivered').length ?? 0;
  const pending = orders?.filter(o => o.status === 'pending').length ?? 0;

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 py-5"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {/* Welcome Banner */}
        <View className="bg-primary rounded-2xl p-5 mb-5 shadow-lg shadow-primary/30">
          <Text className="text-accent text-[10px] font-bold tracking-widest mb-1">SHIPPER DASHBOARD</Text>
          <Text className="text-white text-xl font-bold">Hello, {user.name?.split(' ')[0]} 👋</Text>
          <Text className="text-white/60 text-sm mt-1">{user.company || 'Manage your freight operations'}</Text>
          <TouchableOpacity
            className="mt-4 bg-accent/20 border border-accent/30 rounded-xl px-4 py-2.5 self-start"
            onPress={() => router.push('/(shipper)/post-shipment' as any)}
          >
            <Text className="text-accent font-bold text-sm">+ Post New Shipment</Text>
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View className="flex-row gap-3 mb-5">
          <StatCard label="TOTAL" value={shipments === null ? '�' : shipments.length} />
          <StatCard label="IN TRANSIT" value={shipments === null ? '�' : inTransit} color="#F59E0B" />
          <StatCard label="DELIVERED" value={shipments === null ? '�' : delivered} color="#10B981" />
        </View>

        {/* Pending Orders Alert */}
        {pending > 0 && (
          <TouchableOpacity
            className="bg-warning/10 border border-warning/30 rounded-2xl p-4 mb-5 flex-row items-center"
            onPress={() => router.push('/(shipper)/orders' as any)}
          >
            <Text className="text-2xl mr-3">🛎️</Text>
            <View className="flex-1">
              <Text className="font-bold text-warning">New Orders</Text>
              <Text className="text-sm text-gray-600">{pending} order{pending > 1 ? 's' : ''} waiting for your action</Text>
            </View>
            <Text className="text-warning font-bold">�</Text>
          </TouchableOpacity>
        )}

        {/* Quick Actions */}
        <View className="flex-row flex-wrap gap-3 mb-6">
          {QUICK_ACTIONS.map(action => (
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
        {shipments === null ? (
          <ActivityIndicator color="#1B4D3E" />
        ) : shipments.length === 0 ? (
          <EmptyState title="No shipments yet" body="Post your first shipment to start moving cargo." icon="??" />
        ) : (
          shipments.slice(0, 5).map(s => (
            <ShipmentCard
              key={s._id}
              shipment={s}
              onPress={() => router.push({ pathname: '/(shipper)/shipments' as any })}
              showDriver
            />
          ))
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
