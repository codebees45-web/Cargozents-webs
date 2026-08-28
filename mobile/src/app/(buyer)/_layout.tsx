import { Stack } from 'expo-router';

export default function BuyerLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#1B4D3E' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <Stack.Screen name="dashboard" options={{ title: 'CargoZents' }} />
      <Stack.Screen name="book-shipment" options={{ title: 'Book Shipment' }} />
      <Stack.Screen name="post-shipment" options={{ title: 'Post Shipment', presentation: 'modal' }} />
      <Stack.Screen name="vehicle-selection" options={{ title: 'Select Vehicle' }} />
      <Stack.Screen name="order-confirmation" options={{ title: 'Order Confirmed', headerBackVisible: false }} />
      <Stack.Screen name="orders" options={{ title: 'My Orders' }} />
      <Stack.Screen name="order-details" options={{ title: 'Order Details' }} />
      <Stack.Screen name="order-tracking" options={{ title: 'Live Tracking' }} />
      <Stack.Screen name="payments" options={{ title: 'Payment History' }} />
      <Stack.Screen name="invoices" options={{ title: 'Invoices' }} />
      <Stack.Screen name="addresses" options={{ title: 'Saved Addresses' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="support" options={{ title: 'Support' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="profile" options={{ title: 'My Profile' }} />
      <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
      <Stack.Screen name="prebooking" options={{ title: 'Pre-Bookings' }} />
    </Stack>
  );
}
