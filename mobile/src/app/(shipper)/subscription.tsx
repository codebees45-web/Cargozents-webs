import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import api from '../../services/api';

const PLAN_FEATURES: Record<string, string[]> = {
  basic: ['Up to 10 shipments/month', 'Basic support', 'Email notifications', 'Shipment tracking'],
  professional: ['Up to 50 shipments/month', 'Priority support', 'All notifications', 'Analytics dashboard', 'Bulk upload', 'API access'],
  enterprise: ['Unlimited shipments', '24/7 dedicated support', 'All notifications', 'Advanced analytics', 'Bulk upload', 'API access', 'Custom integrations', 'Account manager'],
};

const PLAN_COLORS: Record<string, string> = {
  basic: '#5B7A70',
  professional: '#1B4D3E',
  enterprise: '#0F2F28',
};

export default function ShipperSubscription() {
  const [plans, setPlans] = useState<any[]>([]);
  const [current, setCurrent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [plansRes, curRes] = await Promise.all([
          api.get('/subscriptions/plans').catch(() => ({ data: [] })),
          api.get('/subscriptions/current').catch(() => ({ data: null })),
        ]);
        setPlans(plansRes.data.plans || plansRes.data || []);
        setCurrent(curRes.data.subscription || curRes.data);
      } catch { setPlans([]); }
      finally { setLoading(false); }
    };
    setTimeout(() => load(), 0);
  }, []);

  const handleSubscribe = async (planId: string, planName: string) => {
    Alert.alert('Subscribe', `Subscribe to ${planName} plan?`, [
      { text: 'Cancel' },
      {
        text: 'Subscribe',
        onPress: async () => {
          try {
            setSubscribing(planId);
            await api.post('/subscriptions/subscribe', { planId });
            Alert.alert('Success', `You are now on the ${planName} plan!`);
          } catch (err: any) {
            Alert.alert('Error', err.response?.data?.message || 'Failed to subscribe');
          } finally { setSubscribing(null); }
        },
      },
    ]);
  };

  if (loading) return <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#1B4D3E" /></View>;

  // Use static plans if API returns nothing
  const displayPlans = plans.length > 0 ? plans : [
    { _id: 'basic', name: 'Basic', price: 999, duration: 'month' },
    { _id: 'professional', name: 'Professional', price: 2999, duration: 'month' },
    { _id: 'enterprise', name: 'Enterprise', price: 7999, duration: 'month' },
  ];

  return (
    <ScrollView className="flex-1 bg-gray-50">
      <View className="px-4 pt-5">
        {/* Current Plan Banner */}
        {current && (
          <View className="bg-primary rounded-2xl p-4 mb-5">
            <Text className="text-accent text-[10px] font-bold tracking-widest">CURRENT PLAN</Text>
            <Text className="text-white text-xl font-bold mt-1">{current.plan?.name || current.planName || 'Active Plan'}</Text>
            {current.expiresAt && (
              <Text className="text-white/60 text-sm mt-1">
                Expires: {new Date(current.expiresAt).toLocaleDateString('en-IN')}
              </Text>
            )}
          </View>
        )}

        <Text className="text-lg font-bold text-primary mb-1">Choose a Plan</Text>
        <Text className="text-muted text-sm mb-5">Select the plan that suits your business needs</Text>

        {displayPlans.map((plan, i) => {
          const tier = plan.name?.toLowerCase() || 'basic';
          const color = PLAN_COLORS[tier] || '#1B4D3E';
          const features = PLAN_FEATURES[tier] || [];
          const isCurrent = current?.plan?._id === plan._id || current?.planId === plan._id;
          const isLoading = subscribing === plan._id;

          return (
            <View
              key={plan._id}
              className={`rounded-2xl p-5 mb-4 border-2 ${isCurrent ? 'border-primary' : 'border-primary/10 bg-white'}`}
              style={isCurrent ? { backgroundColor: '#F0F7F4' } : {}}
            >
              {isCurrent && (
                <View className="bg-primary self-start px-2.5 py-1 rounded-full mb-3">
                  <Text className="text-accent text-[10px] font-bold">CURRENT PLAN</Text>
                </View>
              )}
              <View className="flex-row justify-between items-start mb-3">
                <View>
                  <Text className="text-xl font-bold" style={{ color }}>{plan.name}</Text>
                  <Text className="text-muted text-sm">Per {plan.duration || 'month'}</Text>
                </View>
                <View className="items-end">
                  <Text className="text-2xl font-bold text-primary">?{plan.price?.toLocaleString('en-IN') || '—'}</Text>
                </View>
              </View>

              {features.map(f => (
                <View key={f} className="flex-row items-center mb-1.5">
                  <Text className="text-success mr-2 text-sm">?</Text>
                  <Text className="text-muted text-sm">{f}</Text>
                </View>
              ))}

              {!isCurrent && (
                <TouchableOpacity
                  className="mt-4 py-3 rounded-xl items-center flex-row justify-center"
                  style={{ backgroundColor: color }}
                  onPress={() => handleSubscribe(plan._id, plan.name)}
                  disabled={!!subscribing}
                >
                  {isLoading ? <ActivityIndicator color="#fff" className="mr-2" /> : null}
                  <Text className="text-white font-bold">Select {plan.name}</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
        <View className="h-10" />
      </View>
    </ScrollView>
  );
}
