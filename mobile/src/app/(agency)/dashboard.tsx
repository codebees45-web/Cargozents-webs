import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import api from '../../services/api';
import StatCard from '@/components/ui/StatCard';
import EmptyState from '@/components/ui/EmptyState';

const QUICK_ACTIONS = [
  { icon: '??', label: 'Orders', route: '/(agency)/orders' },
  { icon: '??', label: 'Fleet', route: '/(agency)/fleet' },
  { icon: '??', label: 'Drivers', route: '/(agency)/drivers' },
  { icon: '???', label: 'Tracking', route: '/(agency)/fleet-tracking' },
  { icon: '??', label: 'Prebook', route: '/(agency)/prebooking' },
  { icon: '??', label: 'Support', route: '/(agency)/support' },
  { icon: '??', label: 'Settings', route: '/(agency)/settings' },
];

export default function AgencyDashboard() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [ovRes, ordRes] = await Promise.all([
        api.get('/agency/overview').catch(() => ({ data: {} })),
        api.get('/orders/agency').catch(() => ({ data: { orders: [] } })),
      ]);
      setOverview(ovRes.data);
      setOrders(ordRes.data.orders || ordRes.data || []);
    } catch { setOverview({}); setOrders([]); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  if (!user) return <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#1B4D3E" /></View>;

  const pendingOrders = orders.filter(o => o.status === 'pending').length;
  const activeOrders = orders.filter(o => ['accepted', 'in_transit'].includes(o.status)).length;
  const completedOrders = orders.filter(o => o.status === 'delivered').length;

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 py-5"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {/* Welcome Banner */}
        <View className="bg-primary rounded-2xl p-5 mb-5 shadow-lg shadow-primary/30">
          <Text className="text-accent text-[10px] font-bold tracking-widest mb-1">AGENCY PORTAL</Text>
          <Text className="text-white text-xl font-bold">Welcome, {user.name?.split(' ')[0]} ??</Text>
          <Text className="text-white/60 text-sm mt-1">{user.company || 'Manage your fleet operations'}</Text>
        </View>

        {/* Stats */}
        <View className="flex-row gap-3 mb-5">
          <StatCard label="PENDING" value={pendingOrders} color="#F59E0B" />
          <StatCard label="ACTIVE" value={activeOrders} color="#3B82F6" />
          <StatCard label="DELIVERED" value={completedOrders} color="#10B981" />
        </View>

        {/* Fleet Summary */}
        {overview && (overview.totalTrucks !== undefined || overview.availableTrucks !== undefined) && (
          <View className="bg-white rounded-2xl p-4 mb-5 border border-primary/10">
            <Text className="text-[10px] font-bold tracking-wider text-muted mb-3">FLEET SUMMARY</Text>
            <View className="flex-row gap-3">
              <View className="flex-1 bg-secondary/30 rounded-xl p-3 items-center">
                <Text className="text-2xl font-bold text-primary">{overview.totalTrucks ?? '—'}</Text>
                <Text className="text-[10px] text-muted mt-0.5">TOTAL</Text>
              </View>
              <View className="flex-1 bg-success/10 rounded-xl p-3 items-center">
                <Text className="text-2xl font-bold text-success">{overview.availableTrucks ?? '—'}</Text>
                <Text className="text-[10px] text-muted mt-0.5">AVAILABLE</Text>
              </View>
              <View className="flex-1 bg-warning/10 rounded-xl p-3 items-center">
                <Text className="text-2xl font-bold text-warning">{overview.activeTrucks ?? '—'}</Text>
                <Text className="text-[10px] text-muted mt-0.5">ACTIVE</Text>
              </View>
            </View>
          </View>
        )}

        {/* Alert: Pending Orders */}
        {pendingOrders > 0 && (
          <TouchableOpacity
            className="bg-warning/10 border border-warning/30 rounded-2xl p-4 mb-5 flex-row items-center"
            onPress={() => router.push('/(agency)/orders' as any)}
          >
            <Text className="text-2xl mr-3">???</Text>
            <View className="flex-1">
              <Text className="font-bold text-warning">Pending Orders</Text>
              <Text className="text-sm text-gray-600">{pendingOrders} order{pendingOrders > 1 ? 's' : ''} need attention</Text>
            </View>
            <Text className="text-warning font-bold">›</Text>
          </TouchableOpacity>
        )}

        {/* Quick Actions */}
        <View className="flex-row flex-wrap gap-3 mb-6">
          {QUICK_ACTIONS.map(a => (
            <TouchableOpacity
              key={a.label}
              className="bg-white p-3 rounded-2xl border border-primary/10 items-center shadow-sm shadow-primary/5"
              style={{ width: '22.5%' }}
              onPress={() => router.push(a.route as any)}
            >
              <Text className="text-xl mb-1">{a.icon}</Text>
              <Text className="text-[10px] font-bold text-muted">{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Orders */}
        <Text className="font-bold text-lg text-primary mb-3">Recent Orders</Text>
        {orders.length === 0 ? (
          <EmptyState title="No orders yet" body="Orders from shippers will appear here." icon="??" />
        ) : (
          orders.slice(0, 4).map(o => (
            <View key={o._id} className="bg-white rounded-2xl p-4 mb-3 border border-primary/10">
              <View className="flex-row justify-between">
                <Text className="font-bold text-primary">#{o._id?.slice(-6).toUpperCase()}</Text>
                <View className={`px-2.5 py-1 rounded-full ${o.status === 'pending' ? 'bg-warning/10' : o.status === 'delivered' ? 'bg-success/10' : 'bg-blue-50'}`}>
                  <Text className={`text-[10px] font-bold capitalize ${o.status === 'pending' ? 'text-warning' : o.status === 'delivered' ? 'text-success' : 'text-blue-600'}`}>{o.status}</Text>
                </View>
              </View>
              {!!o.pickup?.city && <Text className="text-muted text-xs mt-1">?? {o.pickup.city} ? {o.drop?.city}</Text>}
            </View>
          ))
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
