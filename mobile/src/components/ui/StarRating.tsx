import React from 'react';
import { View, Text } from 'react-native';

interface StarRatingProps {
  value: number;
  maxStars?: number;
  size?: number;
  showValue?: boolean;
}

export default function StarRating({ value = 0, maxStars = 5, size = 16, showValue = false }: StarRatingProps) {
  const stars = [];
  for (let i = 1; i <= maxStars; i++) {
    if (i <= Math.floor(value)) {
      stars.push('★');
    } else if (i - value < 1 && i - value > 0) {
      stars.push('★'); // half star shown as full for simplicity
    } else {
      stars.push('☆');
    }
  }

  return (
    <View className="flex-row items-center">
      <Text style={{ fontSize: size, color: '#F59E0B', letterSpacing: 2 }}>
        {stars.join('')}
      </Text>
      {showValue && (
        <Text className="text-gray-500 text-sm ml-2 font-bold">{value.toFixed(1)}</Text>
      )}
    </View>
  );
}
