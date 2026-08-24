import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

export default function BuyerInvoices() {
  const [invoices, setInvoices] = useState<any[] | null>(null);
  useEffect(() => {
    api.get('/orders/my-orders')
      .then(res => {
        const orders = res.data.orders || res.data || [];
        setInvoices(orders.filter((o: any) => o.invoiceNo || o.status === 'delivered'));
      })
      .catch(() => setInvoices([]));
  }, []);

  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      {invoices === null ? (
        <ActivityIndicator size="large" color="#1B4D3E" className="mt-10" />
      ) : invoices.length === 0 ? (
        <EmptyState title="No invoices yet" body="Invoices are generated for delivered orders." icon="🧾" />
      ) : (
        invoices.map((inv, i) => (
          <View key={inv._id || i} className="bg-white p-4 rounded-2xl border border-gray-100 mb-3">
            <View className="flex-row justify-between items-center mb-2">
              <Text className="text-sm font-bold text-[#1B4D3E]">{inv.invoiceNo || `INV-${(inv._id || '').slice(-6)}`}</Text>
              <Text className="text-sm font-bold text-gray-800">₹{Number(inv.pricing?.totalAmount || inv.totalAmount || 0).toLocaleString('en-IN')}</Text>
            </View>
            <Text className="text-xs text-gray-500">{inv.pickup?.city} → {inv.delivery?.city || inv.drop?.city}</Text>
            {inv.createdAt && (
              <Text className="text-[10px] text-gray-400 mt-2">
                {new Date(inv.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </Text>
            )}
          </View>
        ))
      )}
      <View className="h-6" />
    </ScrollView>
  );
}
