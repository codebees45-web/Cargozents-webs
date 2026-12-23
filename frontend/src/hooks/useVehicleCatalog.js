import { useCallback, useEffect, useState } from 'react';
import pricingService from '../services/pricingService';
import { setVehicleCatalog } from '../utils/fareEstimate';

// One fetch per page load; every screen shares the same truck list.
let cache = null;
let inflight = null;

const load = () => {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = pricingService
      .getVehicleCatalog()
      .then((data) => {
        cache = Array.isArray(data?.vehicles) ? data.vehicles : [];
        setVehicleCatalog(cache);
        return cache;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
};

/** The shared freight truck catalog served by the backend. */
export default function useVehicleCatalog() {
  const [vehicles, setVehicles] = useState(cache || []);
  const [loading, setLoading] = useState(!cache);
  const [error, setError] = useState(null);

  const fetchCatalog = useCallback(() => {
    setLoading(true);
    setError(null);
    return load()
      .then((list) => setVehicles(list))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!cache) fetchCatalog();
  }, [fetchCatalog]);

  return { vehicles, loading, error, retry: fetchCatalog };
}

/** Smallest class whose limit fits the weight, or null when none fits. */
export const smallestFittingClass = (vehicles, weightKg) => {
  const w = Number(weightKg) || 0;
  return [...vehicles].sort((a, b) => a.maxWeightKg - b.maxWeightKg).find((v) => v.maxWeightKg >= w) || null;
};
