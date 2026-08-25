import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl, TextInput, TouchableOpacity, Alert } from 'react-native';
import api from '../../services/api';
import StatCard from '@/components/ui/StatCard';
import EmptyState from '@/components/ui/EmptyState';

export default function DriverWallet() {
  const [wallet, setWallet] = useState<any>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  const loadData = async () => {
    try {
      const res = await api.get('/drivers/wallet');
      setWallet(res.data.wallet); setError('');
    } catch { setError('Could not load wallet.'); }
  };

  useEffect(() => { setTimeout(() => loadData(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await loadData(); setRefreshing(false); };

  const handleWithdraw = async () => {
    const amount = Number(withdrawAmount);
    if (!amount || amount < 100) return Alert.alert('Invalid Amount', 'Minimum withdrawal is ₹100');
    if (amount > (wallet?.availableBalance || 0)) return Alert.alert('Error', 'Insufficient available balance');
    
    setWithdrawing(true);
    try {
      await api.post('/drivers/wallet/withdraw', { amount, bankDetails: { upiId: 'driver@upi' } });
      Alert.alert('Success', 'Withdrawal requested successfully');
      setWithdrawAmount('');
      loadData();
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.message || 'Could not request withdrawal');
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}>
      {error ? <Text className="text-red-500 text-sm mb-4">{error}</Text> : null}

      <View className="flex-row gap-3 mb-3">
        <StatCard label="AVAILABLE BALANCE" value={wallet ? `₹${wallet.availableBalance?.toLocaleString('en-IN')}` : '—'} color="#1B4D3E" />
      </View>
      
      {wallet && wallet.availableBalance > 0 && (
        <View className="bg-white p-4 rounded-2xl border border-gray-100 mb-6">
          <Text className="text-xs font-bold text-gray-500 mb-2">REQUEST WITHDRAWAL (UPI)</Text>
          <View className="flex-row gap-2">
            <TextInput 
              value={withdrawAmount} 
              onChangeText={setWithdrawAmount} 
              keyboardType="numeric" 
              placeholder="Amount (₹)" 
              className="flex-1 border border-gray-200 rounded-xl px-4 h-12 bg-gray-50"
            />
            <TouchableOpacity 
              disabled={withdrawing} 
              onPress={handleWithdraw} 
              className={`bg-[#1B4D3E] px-6 rounded-xl justify-center items-center ${withdrawing ? 'opacity-50' : ''}`}
            >
              <Text className="text-white font-bold">{withdrawing ? '...' : 'Withdraw'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View className="flex-row gap-3 mb-6">
        <StatCard label="TOTAL EARNINGS" value={wallet ? `₹${wallet.totalEarnings?.toLocaleString('en-IN')}` : '—'} />
        <StatCard label="THIS MONTH" value={wallet ? `₹${wallet.thisMonthEarnings?.toLocaleString('en-IN')}` : '—'} color="#10B981" />
      </View>

      <Text className="font-bold text-lg text-[#1B4D3E] mb-3">Recent Payouts</Text>
      {wallet?.payouts?.length > 0 ? (
        wallet.payouts.map((p: any) => (
          <View key={p._id} className="bg-white p-4 rounded-2xl border border-gray-100 mb-3 flex-row justify-between items-center">
            <View>
              <Text className="font-bold text-gray-800">₹{p.amount.toLocaleString('en-IN')}</Text>
              <Text className="text-xs text-gray-500 mt-1">{new Date(p.createdAt).toLocaleDateString()}</Text>
            </View>
            <View className={`px-3 py-1 rounded-full ${p.status === 'completed' ? 'bg-green-100' : p.status === 'rejected' ? 'bg-red-100' : 'bg-yellow-100'}`}>
              <Text className={`text-xs font-bold ${p.status === 'completed' ? 'text-green-700' : p.status === 'rejected' ? 'text-red-700' : 'text-yellow-700'}`}>
                {p.status.toUpperCase()}
              </Text>
            </View>
          </View>
        ))
      ) : (
        <Text className="text-sm text-gray-400 mb-6 italic">No withdrawal requests yet.</Text>
      )}

      <Text className="font-bold text-lg text-[#1B4D3E] mb-3 mt-4">Trip Earnings</Text>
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

      <View className="h-10" />
    </ScrollView>
  );
}
