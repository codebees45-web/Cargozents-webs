import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator } from 'react-native';
import api from '../../services/api';
import EmptyState from '@/components/ui/EmptyState';

export default function AdminReports() {
  const [reports, setReports] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await api.get('/admin/reports');
      setReports(res.data);
    } catch { setReports({}); }
  };

  useEffect(() => { setTimeout(() => load(), 0); }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const MetricCard = ({ label, value, subtitle, color = '#1B4D3E' }: any) => (
    <View className="bg-white rounded-2xl p-4 mb-3 border border-primary/10 shadow-sm shadow-primary/5">
      <Text className="text-[10px] font-bold tracking-wider text-muted mb-1">{label}</Text>
      <Text className="text-2xl font-bold" style={{ color }}>{value ?? '—'}</Text>
      {!!subtitle && <Text className="text-muted text-xs mt-1">{subtitle}</Text>}
    </View>
  );

  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#1B4D3E" />}
      >
        {reports === null ? <ActivityIndicator color="#1B4D3E" className="mt-10" /> : (
          <>
            <Text className="text-lg font-bold text-primary mb-4">Platform Overview</Text>
            <View className="flex-row gap-3 mb-2">
              <View className="flex-1">
                <MetricCard label="TOTAL REVENUE" value={`?${(reports.totalRevenue || 0).toLocaleString('en-IN')}`} color="#1B4D3E" />
              </View>
              <View className="flex-1">
                <MetricCard label="THIS MONTH" value={`?${(reports.monthlyRevenue || 0).toLocaleString('en-IN')}`} color="#10B981" />
              </View>
            </View>
            <View className="flex-row gap-3 mb-2">
              <View className="flex-1">
                <MetricCard label="TOTAL SHIPMENTS" value={reports.totalShipments} />
              </View>
              <View className="flex-1">
                <MetricCard label="COMPLETED" value={reports.completedShipments} color="#10B981" />
              </View>
            </View>
            <View className="flex-row gap-3 mb-4">
              <View className="flex-1">
                <MetricCard label="TOTAL DRIVERS" value={reports.totalDrivers} />
              </View>
              <View className="flex-1">
                <MetricCard label="ACTIVE DRIVERS" value={reports.activeDrivers} color="#3B82F6" />
              </View>
            </View>
            <MetricCard label="TOTAL USERS" value={reports.totalUsers} subtitle="Buyers, shippers, drivers, agencies" />
            <MetricCard label="CANCELLATION RATE" value={`${((reports.cancellationRate || 0) * 100).toFixed(1)}%`} color="#EF4444" subtitle="Percentage of cancelled shipments" />
            <MetricCard label="AVG DELIVERY TIME" value={reports.avgDeliveryDays ? `${reports.avgDeliveryDays} days` : '—'} subtitle="Average days from pickup to delivery" />
          </>
        )}
        <View className="h-10" />
      </ScrollView>
    </View>
  );
}
