import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import api from '../../services/api';

const ADMIN_ACTIONS = [
  { icon: '👥', label: 'Drivers', route: '/(admin)/drivers' },
  { icon: '🚚', label: 'Shipments', route: '/(admin)/shipments' },
  { icon: '📊', label: 'Reports', route: '/(admin)/reports' },
  { icon: '💰', label: 'Payouts', route: '/(admin)/payouts' },
  { icon: '🔔', label: 'Broadcast', route: '/(admin)/notifications' },
  { icon: '📅', label: 'Prebooks', route: '/(admin)/prebookings' },
  { icon: '⚙️', label: 'Settings', route: '/(admin)/settings' },
];

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/admin/stats');
      setStats(res.data);
    } catch { setStats({}); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const StatItem = ({ label, value, color = '#1B4D3E' }: any) => (
    <View className="flex-1 bg-white/10 rounded-2xl p-4 items-center" style={{ minWidth: '30%' }}>
      <Text className="text-2xl font-bold" style={{ color: color === '#1B4D3E' ? '#00E676' : color }}>{value ?? '—'}</Text>
      <Text className="text-white/60 text-[9px] mt-0.5 text-center font-bold tracking-wider">{label}</Text>
    </View>
  );

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00E676" />}
      >
        {/* Admin Header */}
        <View className="bg-navy px-5 pt-6 pb-8">
          <View className="flex-row justify-between items-start mb-5">
            <View>
              <Text className="text-accent text-[10px] font-bold tracking-widest">ADMIN PANEL</Text>
              <Text className="text-white text-2xl font-bold mt-1">Hey, {user?.name?.split(' ')[0]} ??</Text>
              <Text className="text-white/50 text-sm">CargoZents Control Center</Text>
            </View>
            <TouchableOpacity onPress={() => logout()} className="bg-white/10 px-3 py-2 rounded-xl">
              <Text className="text-white/70 text-xs font-bold">Logout</Text>
            </TouchableOpacity>
          </View>

          {/* Stats Grid */}
          {stats === null ? (
            <ActivityIndicator color="#00E676" />
          ) : (
            <View className="flex-row flex-wrap gap-3">
              <StatItem label="TOTAL USERS" value={stats.totalUsers} />
              <StatItem label="TOTAL DRIVERS" value={stats.totalDrivers} />
              <StatItem label="TOTAL SHIPMENTS" value={stats.totalShipments} />
              <StatItem label="PENDING" value={stats.pendingShipments} color="#F59E0B" />
              <StatItem label="IN TRANSIT" value={stats.activeShipments} color="#3B82F6" />
              <StatItem label="DELIVERED" value={stats.deliveredShipments} color="#10B981" />
            </View>
          )}
        </View>

        {/* Revenue Card */}
        {stats?.totalRevenue !== undefined && (
          <View className="mx-4 -mt-4 bg-white rounded-2xl p-4 shadow-lg shadow-primary/10 mb-4">
            <Text className="text-muted text-[10px] font-bold tracking-wider">TOTAL REVENUE</Text>
            <Text className="text-3xl font-bold text-primary mt-1">?{stats.totalRevenue?.toLocaleString('en-IN') || '0'}</Text>
            <Text className="text-muted text-xs mt-0.5">All time earnings</Text>
          </View>
        )}

        <View className="px-4 pt-4">
          <Text className="text-lg font-bold text-primary mb-3">Admin Actions</Text>
          <View className="flex-row flex-wrap gap-3 mb-6">
            {ADMIN_ACTIONS.map(a => (
              <TouchableOpacity
                key={a.label}
                className="bg-white p-3 rounded-2xl border border-primary/10 items-center shadow-sm shadow-primary/5"
                style={{ width: '22.5%' }}
                onPress={() => router.push(a.route as any)}
              >
                <Text className="text-xl mb-1">{a.icon}</Text>
                <Text className="text-[10px] font-bold text-muted text-center">{a.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
