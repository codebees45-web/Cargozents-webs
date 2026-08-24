import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import EmptyState from '@/components/ui/EmptyState';

export default function BuyerCheckout() {
  return (
    <ScrollView className="flex-1 bg-gray-50 px-4 py-5">
      <EmptyState
        title="Cart is empty"
        body="Browse products from shippers and add items to your cart to checkout."
        icon="🛒"
      />
      <TouchableOpacity
        className="bg-[#1B4D3E] py-3.5 rounded-xl items-center mt-4"
        onPress={() => router.back()}
      >
        <Text className="text-white font-bold">Browse Products</Text>
      </TouchableOpacity>
      <View className="h-6" />
    </ScrollView>
  );
}
