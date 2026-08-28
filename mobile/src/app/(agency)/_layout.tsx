import { Stack } from 'expo-router';

export default function AgencyLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#1B4D3E' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <Stack.Screen name="dashboard" options={{ title: 'Agency Dashboard' }} />
      <Stack.Screen name="orders" options={{ title: 'Orders Received' }} />
      <Stack.Screen name="fleet" options={{ title: 'Fleet Management' }} />
      <Stack.Screen name="drivers" options={{ title: 'Drivers' }} />
      <Stack.Screen name="fleet-tracking" options={{ title: 'Fleet Tracking' }} />
      <Stack.Screen name="support" options={{ title: 'Support' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="prebooking" options={{ title: 'Pre-Bookings' }} />
    </Stack>
  );
}
