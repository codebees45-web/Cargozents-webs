import React from 'react';
import { ScrollView, TouchableOpacity, Text, View } from 'react-native';

interface FilterOption {
  label: string;
  value: string;
  count?: number;
}

interface FilterTabsProps {
  options: FilterOption[];
  selected: string;
  onSelect: (value: string) => void;
}

export default function FilterTabs({ options, selected, onSelect }: FilterTabsProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4" contentContainerStyle={{ paddingRight: 16 }}>
      <View className="flex-row gap-2">
        {options.map(opt => (
          <TouchableOpacity
            key={opt.value}
            onPress={() => onSelect(opt.value)}
            className={`flex-row items-center px-4 py-2 rounded-full border ${
              selected === opt.value
                ? 'bg-primary border-primary'
                : 'bg-white border-primary/15'
            }`}
          >
            <Text className={`text-xs font-bold ${selected === opt.value ? 'text-accent' : 'text-muted'}`}>
              {opt.label}
            </Text>
            {opt.count !== undefined && (
              <View className={`ml-1.5 px-1.5 py-0.5 rounded-full ${selected === opt.value ? 'bg-accent/20' : 'bg-primary/10'}`}>
                <Text className={`text-[9px] font-bold ${selected === opt.value ? 'text-accent' : 'text-primary'}`}>
                  {opt.count}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}
