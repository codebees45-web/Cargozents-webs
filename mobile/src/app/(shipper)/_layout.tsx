import { Stack } from 'expo-router';

export default function ShipperLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#1B4D3E' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <Stack.Screen name="dashboard" options={{ title: 'Shipper Dashboard' }} />
      <Stack.Screen name="shipments" options={{ title: 'My Shipments' }} />
      <Stack.Screen name="post-shipment" options={{ title: 'Post Shipment' }} />
      <Stack.Screen name="products" options={{ title: 'Products' }} />
      <Stack.Screen name="orders" options={{ title: 'Orders' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="support" options={{ title: 'Support' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="profile" options={{ title: 'My Profile' }} />
      <Stack.Screen name="subscription" options={{ title: 'Subscription' }} />
      <Stack.Screen name="prebooking" options={{ title: 'Pre-Bookings' }} />
    </Stack>
  );
}
