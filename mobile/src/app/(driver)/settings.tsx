import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';

export default function DriverSettingsScreen() {
  const [duty, setDuty] = useState({ onDuty: true, audioAlerts: true, autoNavigate: false });
  const [security, setSecurity] = useState({ locationSharing: true });
  const [prefs, setPrefs] = useState({ distanceUnit: 'KM' });

  const ToggleRow = ({ label, desc, value, onToggle }: { label: string; desc: string; value: boolean; onToggle: () => void }) => (
    <View className="flex-row justify-between items-center py-4 border-b border-gray-100">
      <View className="flex-1 mr-4">
        <Text className="text-sm font-bold text-[#1B4D3E]">{label}</Text>
        <Text className="text-xs text-gray-500 mt-0.5">{desc}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: '#d1d5db', true: '#34d399' }}
        thumbColor={value ? '#10b981' : '#f3f4f6'}
      />
    </View>
  );

  const handleSave = () => Alert.alert('Saved', 'Your settings have been saved.');

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView className="flex-1 px-4 py-5">
        <Text className="text-2xl font-bold text-[#1B4D3E] mb-1">Settings</Text>
        <Text className="text-gray-500 text-sm mb-5">Configure your on-road preferences</Text>

        {/* Section 1: Duty & Alerts */}
        <View className="bg-white rounded-2xl border border-gray-100 p-4 mb-4">
          <Text className="text-[10px] font-bold text-gray-500 tracking-widest mb-2">ON-DUTY & ALERTS</Text>
          <ToggleRow
            label="Active Duty"
            desc="Accept new booking requests"
            value={duty.onDuty}
            onToggle={() => setDuty({ ...duty, onDuty: !duty.onDuty })}
          />
          <ToggleRow
            label="Audio Alerts"
            desc="Sound notification for new loads"
            value={duty.audioAlerts}
            onToggle={() => setDuty({ ...duty, audioAlerts: !duty.audioAlerts })}
          />
          <ToggleRow
            label="Auto-Start Navigation"
            desc="Auto-open maps on load accept"
            value={duty.autoNavigate}
            onToggle={() => setDuty({ ...duty, autoNavigate: !duty.autoNavigate })}
          />
        </View>

        {/* Section 2: Tracking Privacy */}
        <View className="bg-white rounded-2xl border border-gray-100 p-4 mb-4">
          <Text className="text-[10px] font-bold text-gray-500 tracking-widest mb-2">TRACKING & PRIVACY</Text>
          <ToggleRow
            label="GPS Location Sync"
            desc="Share live GPS to dispatch and buyers"
            value={security.locationSharing}
            onToggle={() => setSecurity({ ...security, locationSharing: !security.locationSharing })}
          />
        </View>

        {/* Section 3: Units */}
        <View className="bg-white rounded-2xl border border-gray-100 p-4 mb-4">
          <Text className="text-[10px] font-bold text-gray-500 tracking-widest mb-2">SYSTEM</Text>
          <View className="flex-row justify-between items-center py-3">
            <Text className="text-sm font-bold text-[#1B4D3E]">Distance Unit</Text>
            <View className="flex-row bg-gray-100 rounded-lg overflow-hidden">
              {['KM', 'Miles'].map(unit => (
                <TouchableOpacity
                  key={unit}
                  className={`px-4 py-2 ${prefs.distanceUnit === unit ? 'bg-[#1B4D3E]' : ''}`}
                  onPress={() => setPrefs({ ...prefs, distanceUnit: unit })}
                >
                  <Text className={`text-xs font-bold ${prefs.distanceUnit === unit ? 'text-white' : 'text-gray-600'}`}>
                    {unit}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Save */}
        <TouchableOpacity
          className="bg-[#1B4D3E] py-4 rounded-xl items-center mb-8"
          onPress={handleSave}
        >
          <Text className="text-white font-bold">Save Settings</Text>
        </TouchableOpacity>

        <View className="h-6" />
      </ScrollView>
    </View>
  );
}
