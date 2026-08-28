import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, ActivityIndicator, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import api from '../../services/api';
import StatCard from '@/components/ui/StatCard';
import LoadCard from '@/components/ui/LoadCard';
import EmptyState from '@/components/ui/EmptyState';
import StarRating from '@/components/ui/StarRating';
import useLiveLocationSharing from '../../hooks/useLiveLocationSharing';

const QUICK_ACTIONS = [
  { icon: '📦', label: 'Loads', route: '/(driver)/loads' },
  { icon: '🗺️', label: 'Trips', route: '/(driver)/trips' },
  { icon: '💰', label: 'Wallet', route: '/(driver)/wallet' },
  { icon: '📄', label: 'Docs', route: '/(driver)/documents' },
  { icon: '📅', label: 'Prebook', route: '/(driver)/prebooking' },
  { icon: '🔔', label: 'Alerts', route: '/(driver)/notifications' },
  { icon: '🎧', label: 'Support', route: '/(driver)/support' },
  { icon: '⚙️', label: 'Settings', route: '/(driver)/settings' },
];

export default function DriverDashboard() {
  const { user } = useAuth();
  const [loads, setLoads] = useState<any[] | null>(null);
  const [isAvailable, setIsAvailable] = useState(user?.driverProfile?.isAvailable ?? false);
  const [refreshing, setRefreshing] = useState(false);
  const locationSharing = useLiveLocationSharing();

  const loadData = async () => {
    try {
      const res = await api.get('/shipments/assigned-to-me');
      setLoads(res.data.shipments || []);
    } catch { setLoads([]); }
  };

  useEffect(() => { setTimeout(() => loadData(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await loadData(); setRefreshing(false); };

  const toggleAvailability = async () => {
    const next = !isAvailable;
    setIsAvailable(next);
    try { await api.patch('/drivers/availability', { isAvailable: next }); }
    catch { setIsAvailable(!next); }
  };

  if (!user) {
    return <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#1B4D3E" /></View>;
  }

  const pendingResponse = loads?.filter(s => s.status === 'assigned').length ?? 0;
  const activeLoads = loads?.filter(s => ['accepted', 'picked_up', 'in_transit'].includes(s.status)).length ?? 0;
  const delivered = loads?.filter(s => s.status === 'delivered').length ?? 0;

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView className="flex-1 px-4 py-5" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}>
        {/* Welcome */}
        <View className="mb-5">
          <Text className="text-2xl font-bold text-primary">Welcome, {user.name?.split(' ')[0]}</Text>
          <Text className="text-muted mt-0.5 text-sm">Manage your loads and earnings</Text>
        </View>

        {/* Availability Toggle */}
        <View className="bg-white p-4 rounded-2xl border border-primary/10 mb-4 shadow-sm shadow-primary/5">
          <View className="flex-row justify-between items-center">
            <View>
              <Text className="text-[10px] font-bold tracking-wider text-muted">AVAILABILITY</Text>
              <Text className="text-sm text-gray-600 mt-1">
                {isAvailable ? "You're visible for new loads" : "You're not accepting loads"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={toggleAvailability}
              className={`rounded-xl px-5 py-2.5 ${isAvailable ? 'bg-primary' : 'border border-primary/20'}`}
            >
              <Text className={`font-bold text-sm ${isAvailable ? 'text-accent' : 'text-primary/70'}`}>
                {isAvailable ? '✓ Available' : 'Go Available'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Live Tracking Toggle */}
        <View className="bg-white p-4 rounded-2xl border border-primary/10 mb-4 shadow-sm shadow-primary/5">
          <View className="flex-row justify-between items-center">
            <View>
              <Text className="font-bold text-primary">Live Tracking</Text>
              <Text className="text-muted text-xs mt-1">
                {locationSharing.isSharing ? 'Sharing location in background' : 'Tracking paused'}
              </Text>
            </View>
            <Switch
              value={locationSharing.isSharing}
              onValueChange={locationSharing.toggle}
              trackColor={{ false: '#d1d5db', true: '#00E676' }}
              thumbColor={locationSharing.isSharing ? '#1B4D3E' : '#f3f4f6'}
            />
          </View>
          {locationSharing.error ? <Text className="text-red-500 text-xs mt-2">{locationSharing.error}</Text> : null}
        </View>

        {/* Stats */}
        <View className="flex-row gap-3 mb-4">
          <StatCard label="AWAITING" value={loads === null ? '—' : pendingResponse} />
          <StatCard label="ACTIVE" value={loads === null ? '—' : activeLoads} />
          <StatCard label="DELIVERED" value={loads === null ? '—' : delivered} color="#10B981" />
        </View>

        {/* Rating */}
        <View className="bg-white p-4 rounded-2xl border border-primary/10 mb-5 shadow-sm shadow-primary/5">
          <Text className="text-[10px] font-bold tracking-wider text-muted mb-2">YOUR RATING</Text>
          <StarRating value={user.driverProfile?.rating || 0} size={18} showValue />
          <Text className="text-[10px] text-muted mt-1">
            {user.driverProfile?.reviewsCount || 0} review{user.driverProfile?.reviewsCount === 1 ? '' : 's'}
          </Text>
        </View>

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

        {/* Assigned Loads */}
        <Text className="font-bold text-lg text-primary mb-3">Assigned Loads</Text>
        {loads === null ? (
          <ActivityIndicator color="#1B4D3E" />
        ) : loads.length === 0 ? (
          <EmptyState title="No loads assigned" body="Go available and the admin will match you with a nearby shipment." icon="🚚" />
        ) : (
          loads.filter(l => ['assigned', 'accepted', 'picked_up', 'in_transit'].includes(l.status)).map(load => (
            <LoadCard
              key={load._id}
              shipment={load}
              showActions={load.status === 'assigned'}
              onPress={() => router.push({ pathname: '/(driver)/load-detail' as any, params: { id: load._id } })}
              onAccept={async () => {
                try { await api.patch(`/shipments/${load._id}/accept`); loadData(); } catch {}
              }}
              onReject={async () => {
                try { await api.patch(`/shipments/${load._id}/reject`); loadData(); } catch {}
              }}
            />
          ))
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
