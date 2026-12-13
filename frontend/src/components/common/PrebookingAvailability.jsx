import { useEffect, useState } from 'react';
import api from '../../services/api';

/**
 * PrebookingAvailability — shown after a shipment/order is posted.
 * Checks if there are trucks currently in transit that will finish near
 * the shipment's pickup location, and displays them as pre-booking
 * candidates so the user knows a driver may be matched faster.
 *
 * This is a read-only component — actual assignment is done by admin.
 * It gives shippers/buyers confidence that AI is working on their request.
 */
const PrebookingAvailability = ({ pickupCity, pickupCoordinates, vehicleType, weight }) => {
  const [matches, setMatches] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!pickupCoordinates || pickupCoordinates.length < 2) {
      setLoading(false);
      return;
    }

    const params = new URLSearchParams({
      lng: pickupCoordinates[0],
      lat: pickupCoordinates[1],
      ...(vehicleType && { vehicleType }),
      ...(weight && { weight }),
    });

    api
      .get(`/shipments/prebooking-check?${params}`)
      .then(({ data }) => setMatches(data.nearbyActiveTrips || []))
      .catch(() => setMatches([]))
      .finally(() => setLoading(false));
  }, [pickupCoordinates, vehicleType, weight]);

  if (loading) {
    return (
      <div className="mt-4 rounded-xl border border-warning/15 bg-warning/5 p-4">
        <div className="flex items-center gap-2">
          <span className="animate-pulse text-lg"></span>
          <p className="text-xs text-[#5B7A70]">Checking for trucks finishing nearby…</p>
        </div>
      </div>
    );
  }

  if (!matches || matches.length === 0) return null;

  return (
    <div className="mt-4 rounded-xl border border-warning/20 bg-warning/5 p-5">
      <div className="flex items-center gap-2">
        <span className="text-lg"></span>
        <div>
          <p className="text-sm font-semibold text-primary">AI Pre-Booking Available!</p>
          <p className="text-xs text-[#5B7A70]">
            {matches.length} truck{matches.length > 1 ? 's are' : ' is'} currently delivering
            load{matches.length > 1 ? 's' : ''} finishing near <span className="font-semibold text-warning">{pickupCity || 'your pickup'}</span>.
            Our AI will try to pre-book one for your shipment — potentially getting you a faster pickup and lower price!
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {matches.map((m, idx) => (
          <div
            key={idx}
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-warning/15 bg-background px-4 py-3"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-warning/10 px-2 py-0.5 font-mono-ls text-[10px] text-warning">
                  IN TRANSIT
                </span>
                <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                  {m.vehicleType?.replace('_', ' ')}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5B7A70]">
                Finishing delivery in <span className="font-semibold">{m.dropCity}</span>
                {' · '}{m.distanceFromDropToPickupKm} km from your pickup
                {' · '}ETA ~{m.etaMinutes} min after their current delivery
              </p>
            </div>
            <div className="shrink-0 rounded-lg bg-warning/10 px-3 py-1.5">
              <p className="text-center font-mono-ls text-[10px] text-warning">POTENTIAL</p>
              <p className="text-center text-xs font-bold text-warning">PRE-BOOK</p>
            </div>
          </div>
        ))}
      </div>

      <p className="mt-3 text-[11px] text-[#5B7A70]">
        💡 Pre-booked trucks often arrive <span className="font-semibold text-success">30-50% faster</span> and
        may qualify for a <span className="font-semibold text-success">backhaul discount</span> since
        they&apos;re already in the area. The admin will confirm the best match shortly.
      </p>
    </div>
  );
};

export default PrebookingAvailability;
