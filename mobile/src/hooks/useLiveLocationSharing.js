import { useCallback, useEffect, useState } from 'react';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import api from '../services/api';

const LOCATION_TASK_NAME = 'background-location-task';

// Define the background task outside of any component
TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
  if (error) {
    console.error("Background Location Error:", error);
    return;
  }
  if (data) {
    const { locations } = data;
    const loc = locations[0];
    if (loc) {
      try {
        // Send to backend (requires robust auth token handling in background, often secure store)
        await api.post('/driver/location', {
          coordinates: [loc.coords.longitude, loc.coords.latitude],
          accuracy: loc.coords.accuracy,
        });
      } catch (err) {
        console.error("Failed to send background location", err);
      }
    }
  }
});

export default function useLiveLocationSharing({ vehicleId, shipmentId } = {}) {
  const [isSharing, setIsSharing] = useState(false);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  const start = useCallback(async () => {
    setStatus('requesting');
    setError('');

    try {
      // Request Foreground Permissions
      const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
      if (foregroundStatus !== 'granted') {
        throw new Error('Permission to access location was denied');
      }

      // Request Background Permissions
      const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
      if (backgroundStatus !== 'granted') {
        throw new Error('Permission to access background location was denied');
      }

      // Start the background tracking
      await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
        accuracy: Location.Accuracy.Balanced,
        distanceInterval: 50, // update every 50 meters
        deferredUpdatesInterval: 10000, // minimum interval of 10 seconds
        foregroundService: {
          notificationTitle: "CargoZents Driver",
          notificationBody: "Sharing your live location",
          notificationColor: "#1B4D3E",
        },
      });

      setStatus('active');
      setIsSharing(true);
    } catch (err) {
      setError(err.message || 'Could not start location tracking');
      setStatus('error');
    }
  }, []);

  const stop = useCallback(async () => {
    try {
      const isRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
      if (isRegistered) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
      }
    } catch (e) {
      console.error(e);
    }
    setIsSharing(false);
    setStatus('idle');
  }, []);

  const toggle = useCallback(() => {
    if (isSharing || status === 'requesting') stop();
    else start();
  }, [isSharing, status, start, stop]);

  return { isSharing, status, error, toggle, start, stop };
}
