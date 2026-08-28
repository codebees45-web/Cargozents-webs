import { Stack } from 'expo-router';

export default function AdminLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#0F2F28' },
        headerTintColor: '#00E676',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <Stack.Screen name="dashboard" options={{ title: 'Admin Dashboard' }} />
      <Stack.Screen name="drivers" options={{ title: 'Manage Drivers' }} />
      <Stack.Screen name="shipments" options={{ title: 'All Shipments' }} />
      <Stack.Screen name="reports" options={{ title: 'Reports' }} />
      <Stack.Screen name="payouts" options={{ title: 'Payouts' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="settings" options={{ title: 'Admin Settings' }} />
      <Stack.Screen name="prebookings" options={{ title: 'Pre-Bookings' }} />
    </Stack>
  );
}
