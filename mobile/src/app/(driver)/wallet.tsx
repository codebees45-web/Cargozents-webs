import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import api from '../../services/api';
import StatCard from '@/components/ui/StatCard';
import EmptyState from '@/components/ui/EmptyState';

export default function DriverWallet() {
  const [wallet, setWallet] = useState<any>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const res = await api.get('/drivers/wallet');
      setWallet(res.data.wallet); setError('');
    } catch { setError('Could not load wallet.'); }
  };

  useEffect(() => { setTimeout(() => loadData(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await loadData(); setRefreshing(false); };

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}>
      {error ? <Text className="text-red-500 text-sm mb-4">{error}</Text> : null}

      <View className="flex-row gap-3 mb-6">
        <StatCard label="TOTAL EARNINGS" value={wallet ? `₹${wallet.totalEarnings?.toLocaleString('en-IN')}` : '—'} />
        <StatCard label="THIS MONTH" value={wallet ? `₹${wallet.thisMonthEarnings?.toLocaleString('en-IN')}` : '—'} color="#10B981" />
      </View>
      <View className="flex-row gap-3 mb-6">
        <StatCard label="COMPLETED TRIPS" value={wallet?.completedTrips ?? '—'} />
      </View>

      <Text className="font-bold text-lg text-[#1B4D3E] mb-3">Transactions</Text>
      {wallet === null ? (
        <ActivityIndicator color="#1B4D3E" />
      ) : !wallet.transactions?.length ? (
        <EmptyState title="No earnings yet" body="Complete a delivery and it'll show up here." icon="💰" />
      ) : (
        wallet.transactions.map((t: any) => (
          <View key={t.shipmentId} className="bg-white p-4 rounded-2xl border border-gray-100 mb-3">
            <View className="flex-row justify-between items-center mb-2">
              <View className="flex-1">
                <Text className="text-[10px] font-bold tracking-wider text-gray-400">{t.route}</Text>
                <Text className="text-sm text-gray-700 mt-1">
                  {t.goodsType}
                  {t.isBackhaulMatch && <Text className="text-emerald-500 text-xs"> BACKHAUL</Text>}
                </Text>
              </View>
              <Text className="text-lg font-bold text-emerald-500">+₹{t.amount?.toLocaleString('en-IN')}</Text>
            </View>
            <Text className="text-[10px] text-gray-400">
              {new Date(t.deliveredAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
            </Text>
          </View>
        ))
      )}

      <Text className="text-xs text-gray-400 mt-4 mb-6">
        Earnings shown are from completed deliveries. Payout scheduling coming soon.
      </Text>
    </ScrollView>
  );
}
