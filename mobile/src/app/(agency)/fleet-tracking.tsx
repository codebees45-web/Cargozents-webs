import React, { useEffect, useState, useRef } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import MapView, { Marker, Callout } from 'react-native-maps';
import api from '../../services/api';

interface TruckLocation {
  _id: string;
  vehicleNumber: string;
  truckType: string;
  latitude: number;
  longitude: number;
  driver?: { name: string };
  status?: string;
}

export default function AgencyFleetTracking() {
  const [locations, setLocations] = useState<TruckLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<TruckLocation | null>(null);
  const mapRef = useRef<MapView>(null);

  const load = async () => {
    try {
      const res = await api.get('/agency/fleet-locations');
      setLocations(res.data.locations || res.data || []);
    } catch {
      setLocations([]);
    } finally { setLoading(false); }
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#1B4D3E" />
        <Text className="mt-4 text-primary font-medium">Loading fleet locations...</Text>
      </View>
    );
  }

  const initialRegion = locations.length > 0 ? {
    latitude: locations.reduce((sum, l) => sum + (l.latitude || 20.5937), 0) / locations.length,
    longitude: locations.reduce((sum, l) => sum + (l.longitude || 78.9629), 0) / locations.length,
    latitudeDelta: 5,
    longitudeDelta: 5,
  } : {
    latitude: 20.5937,
    longitude: 78.9629,
    latitudeDelta: 15,
    longitudeDelta: 15,
  };

  return (
    <View className="flex-1">
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton
      >
        {locations.map(loc => (
          <Marker
            key={loc._id}
            coordinate={{ latitude: loc.latitude || 20.5937, longitude: loc.longitude || 78.9629 }}
            title={loc.vehicleNumber}
            description={`${loc.truckType} • ${loc.driver?.name || 'No driver'}`}
            onPress={() => setSelected(loc)}
          >
            <View className="bg-primary p-2 rounded-full border-2 border-accent">
              <Text className="text-white text-xs font-bold">??</Text>
            </View>
          </Marker>
        ))}
      </MapView>

      {/* Info overlay */}
      <View className="absolute top-4 left-4 right-4 bg-white/90 rounded-2xl px-4 py-3 flex-row items-center justify-between"
        style={{ shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 5 }}
      >
        <View>
          <Text className="font-bold text-primary">{locations.length} Trucks Tracked</Text>
          <Text className="text-muted text-xs">Updates every 30 seconds</Text>
        </View>
        <TouchableOpacity onPress={load} className="bg-primary/10 px-3 py-2 rounded-xl">
          <Text className="text-primary font-bold text-xs">? Refresh</Text>
        </TouchableOpacity>
      </View>

      {locations.length === 0 && (
        <View className="absolute bottom-10 left-5 right-5 bg-white rounded-2xl p-4 items-center"
          style={{ shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 5 }}
        >
          <Text className="text-2xl mb-2">??</Text>
          <Text className="font-bold text-primary">No Active Trucks</Text>
          <Text className="text-muted text-sm text-center mt-1">Location data will appear here when drivers are sharing their location.</Text>
        </View>
      )}

      {/* Selected truck card */}
      {selected && (
        <View className="absolute bottom-10 left-5 right-5 bg-white rounded-2xl p-4"
          style={{ shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 8 }}
        >
          <View className="flex-row justify-between items-start">
            <View>
              <Text className="font-bold text-primary text-base">{selected.vehicleNumber}</Text>
              <Text className="text-muted text-xs">{selected.truckType}</Text>
              {selected.driver?.name && <Text className="text-muted text-xs mt-0.5">?? {selected.driver.name}</Text>}
            </View>
            <TouchableOpacity onPress={() => setSelected(null)} className="p-2">
              <Text className="text-muted">?</Text>
            </TouchableOpacity>
          </View>
          <View className={`mt-2 self-start px-2.5 py-1 rounded-full ${selected.status === 'available' ? 'bg-success/10' : 'bg-warning/10'}`}>
            <Text className={`text-[10px] font-bold capitalize ${selected.status === 'available' ? 'text-success' : 'text-warning'}`}>
              {selected.status || 'active'}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
