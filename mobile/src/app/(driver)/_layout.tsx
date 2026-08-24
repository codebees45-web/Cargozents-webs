import { Stack } from 'expo-router';

export default function DriverLayout() {
  return (
    <Stack>
      <Stack.Screen 
        name="dashboard" 
        options={{ 
          title: "Driver Dashboard",
          headerStyle: { backgroundColor: '#1B4D3E' },
          headerTintColor: '#fff'
        }} 
      />
    </Stack>
  );
}
