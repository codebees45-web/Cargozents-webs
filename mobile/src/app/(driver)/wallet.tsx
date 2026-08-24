import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import api from '../../services/api';

interface Wallet {
  totalEarnings: number;
  thisMonthEarnings: number;
  completedTrips: number;
  transactions: {
    shipmentId: string;
    route: string;
    goodsType: string;
    amount: number;
    deliveredAt: string;
    isBackhaulMatch: boolean;
  }[];
}

function StatCard({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View className="flex-1 bg-white p-4 rounded-2xl border border-gray-100">
      <Text className="text-[10px] font-bold text-gray-500 mb-1">{label}</Text>
      <Text className={`text-2xl font-bold ${accent ? 'text-emerald-600' : 'text-[#1B4D3E]'}`}>
        {value}
      </Text>
    </View>
  );
}

export default function DriverWalletScreen() {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchWallet = async () => {
    try {
      const res = await api.get('/drivers/wallet');
      setWallet(res.data.wallet);
    } catch (err) {
      setError('Could not load your wallet.');
      console.error('Failed to load wallet:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchWallet();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    setError('');
    fetchWallet();
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#1B4D3E" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 py-5"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        <Text className="text-2xl font-bold text-[#1B4D3E] mb-1">Wallet</Text>
        <Text className="text-gray-500 text-sm mb-5">Earnings from your completed deliveries</Text>

        {error ? (
          <View className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
            <Text className="text-red-600 text-sm text-center">{error}</Text>
          </View>
        ) : null}

        {/* Stats */}
        <View className="flex-row gap-3 mb-6">
          <StatCard
            label="TOTAL EARNINGS"
            value={wallet ? `₹${wallet.totalEarnings.toLocaleString('en-IN')}` : '—'}
            accent
          />
          <StatCard
            label="THIS MONTH"
            value={wallet ? `₹${wallet.thisMonthEarnings.toLocaleString('en-IN')}` : '—'}
          />
        </View>

        <View className="mb-6">
          <StatCard
            label="COMPLETED TRIPS"
            value={wallet ? String(wallet.completedTrips) : '—'}
          />
        </View>

        {/* Transactions */}
        <Text className="font-bold text-lg text-[#1B4D3E] mb-3">Transactions</Text>

        {!wallet || wallet.transactions.length === 0 ? (
          <View className="bg-white p-8 rounded-2xl items-center border border-gray-100">
            <Text className="text-3xl mb-2">💰</Text>
            <Text className="font-bold text-[#1B4D3E] mb-1">No earnings yet</Text>
            <Text className="text-gray-500 text-xs text-center">
              Complete a delivery and it'll show up here as a credited transaction.
            </Text>
          </View>
        ) : (
          wallet.transactions.map((txn) => (
            <View
              key={txn.shipmentId}
              className="bg-white p-4 rounded-2xl border border-gray-100 mb-3"
            >
              <View className="flex-row justify-between items-start">
                <View className="flex-1 mr-3">
                  <Text className="text-[10px] text-gray-500 font-bold mb-0.5">{txn.route}</Text>
                  <Text className="text-sm text-[#1B4D3E]">
                    {txn.goodsType}
                    {txn.isBackhaulMatch && (
                      <Text className="text-emerald-500 text-xs"> BACKHAUL MATCH</Text>
                    )}
                  </Text>
                  <Text className="text-[10px] text-gray-400 mt-1">
                    {new Date(txn.deliveredAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
                <Text className="text-lg font-bold text-emerald-600">
                  +₹{txn.amount.toLocaleString('en-IN')}
                </Text>
              </View>
            </View>
          ))
        )}

        <Text className="text-gray-400 text-[10px] mt-4 text-center px-4 mb-8">
          Earnings shown here are computed from completed delivery prices. Payout scheduling and
          withdrawal aren't wired up yet — this is a running earnings ledger.
        </Text>
      </ScrollView>
    </View>
  );
}
