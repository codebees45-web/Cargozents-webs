import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

export default function OrderConfirmation() {
  const params = useLocalSearchParams<{ orderId?: string }>();
  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
      <View className="items-center">
        <View className="w-20 h-20 rounded-full bg-emerald-100 items-center justify-center mb-6">
          <Text className="text-4xl">✅</Text>
        </View>
        <Text className="text-2xl font-bold text-[#1B4D3E] mb-2">Order Confirmed!</Text>
        <Text className="text-gray-500 text-center text-sm mb-8">
          Your shipment has been posted successfully. We&apos;ll match you with the best available vehicle and driver.
        </Text>
        {params.orderId && (
          <Text className="text-xs text-gray-400 mb-6">Order ID: {params.orderId}</Text>
        )}
        <TouchableOpacity
          className="bg-[#1B4D3E] py-4 px-10 rounded-xl items-center mb-3 w-full"
          onPress={() => router.replace('/(buyer)/orders' as any)}
        >
          <Text className="text-white font-bold text-base">View My Orders</Text>
        </TouchableOpacity>
        <TouchableOpacity
          className="bg-white py-4 px-10 rounded-xl items-center w-full border border-gray-200"
          onPress={() => router.replace('/(buyer)/dashboard' as any)}
        >
          <Text className="text-[#1B4D3E] font-bold text-base">Back to Dashboard</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
