import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

export default function BuyerPayments() {
  const [payments, setPayments] = useState<any[] | null>(null);
  useEffect(() => {
    api.get('/buyer/payments')
      .then(res => setPayments(res.data.payments || res.data || []))
      .catch(() => setPayments([]));
  }, []);

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      {payments === null ? (
        <ActivityIndicator size="large" color="#1B4D3E" className="mt-10" />
      ) : payments.length === 0 ? (
        <EmptyState title="No payments yet" body="Payment history will appear here once you complete your first order." icon="💳" />
      ) : (
        payments.map((p, i) => (
          <View key={p._id || i} className="bg-white p-4 rounded-2xl border border-gray-100 mb-3">
            <View className="flex-row justify-between items-center mb-2">
              <Text className="text-sm font-bold text-gray-800">₹{Number(p.amount || 0).toLocaleString('en-IN')}</Text>
              <View className={`px-2.5 py-1 rounded-full ${p.status === 'completed' || p.status === 'paid' ? 'bg-green-50' : 'bg-amber-50'}`}>
                <Text className={`text-[10px] font-bold ${p.status === 'completed' || p.status === 'paid' ? 'text-green-700' : 'text-amber-700'}`}>
                  {(p.status || 'pending').toUpperCase()}
                </Text>
              </View>
            </View>
            <Text className="text-xs text-gray-500">{p.orderId || p.description || 'Payment'}</Text>
            {p.createdAt && (
              <Text className="text-[10px] text-gray-400 mt-2">
                {new Date(p.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </Text>
            )}
          </View>
        ))
      )}
      <View className="h-6" />
    </ScrollView>
  );
}
