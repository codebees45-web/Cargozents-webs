import { Stack } from 'expo-router';

export default function BuyerLayout() {
  return (
    <Stack>
      <Stack.Screen 
        name="dashboard" 
        options={{ 
          title: "Buyer Dashboard",
          headerStyle: { backgroundColor: '#1B4D3E' },
          headerTintColor: '#fff'
        }} 
      />
      <Stack.Screen 
        name="post-shipment" 
        options={{ 
          title: "Post New Shipment",
          headerStyle: { backgroundColor: '#1B4D3E' },
          headerTintColor: '#fff',
          presentation: 'modal'
        }} 
      />
    </Stack>
  );
}
