import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api';

/**
 * For each waiting job, asks the server which trucks finish a trip near its
 * pickup. `jobs` is [{ id, lng, lat, vehicleType?, weight? }].
 * Returns { checks: { [id]: { loading, failed, trips } }, recheck }.
 */
export default function usePrebookChecks(jobs) {
  const [checks, setChecks] = useState({});
  const jobsRef = useRef(jobs);
  jobsRef.current = jobs;
  const key = jobs.map((j) => j.id).join(',');

  const recheck = useCallback(() => {
    jobsRef.current.forEach((job) => {
      setChecks((c) => ({ ...c, [job.id]: { ...c[job.id], loading: true, failed: false } }));
      api
        .get('/shipments/prebooking-check', {
          params: { lng: job.lng, lat: job.lat, vehicleType: job.vehicleType || undefined, weight: job.weight || undefined },
        })
        .then(({ data }) => setChecks((c) => ({ ...c, [job.id]: { loading: false, failed: false, trips: data.nearbyActiveTrips || [] } })))
        .catch(() => setChecks((c) => ({ ...c, [job.id]: { ...c[job.id], loading: false, failed: true } })));
    });
  }, []);

  useEffect(() => {
    recheck();
  }, [key, recheck]);

  return { checks, recheck };
}
