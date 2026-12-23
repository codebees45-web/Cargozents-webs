import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import LoadCard from '../components/common/LoadCard';
import api from '../services/api';
import { useAuth } from '../hooks/useAuth';
import socket from '../services/socketService';
import WebRTCCallModal from '../components/common/WebRTCCallModal';
import ShipmentChatWidget from '../components/chat/ShipmentChatWidget';

// Loads that still need the driver's attention or are actively underway.
// Delivered/rejected loads live on the Trip History page instead.
const ACTIVE_STATUSES = ['assigned', 'accepted', 'picked_up', 'in_transit'];

const DriverLoads = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const { user } = useAuth();
  const [loads, setLoads] = useState(null);
  const [error, setError] = useState('');
  const [isAvailable, setIsAvailable] = useState(user?.driverProfile?.isAvailable ?? false);

  const [nearby, setNearby] = useState(null);
  const [nearbyError, setNearbyError] = useState('');
  const [claimingId, setClaimingId] = useState(null);

  const [incomingCall, setIncomingCall] = useState(null);
  const [activeChatId, setActiveChatId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let roomIds = [];
    // Re-run on every (re)connect: the server forgets rooms on disconnect.
    const joinRooms = () => roomIds.forEach((id) => socket.emit('join-chat', id));
    socket.on('connect', joinRooms);
    socket.connect();

    api
      .get('/shipments/assigned-to-me')
      .then((res) => {
        if (cancelled) return;
        const all = res.data.shipments || [];
        const activeLoads = all.filter((s) => ACTIVE_STATUSES.includes(s.status));
        setLoads(activeLoads);

        // Join socket rooms to receive calls for all active loads
        roomIds = activeLoads.map((s) => s._id);
        if (socket.connected) joinRooms();
      })
      .catch(() => !cancelled && setError('Could not load your assignments.'));
      
    const handleIncomingCall = (data) => {
      setIncomingCall(data);
    };
    
    socket.on('incoming-call', handleIncomingCall);

    return () => {
      cancelled = true;
      socket.off('incoming-call', handleIncomingCall);
      socket.off('connect', joinRooms);
    };
  }, []);

  // Open loads near this driver's truck. Refreshed every 30s; the first
  // driver to accept a load gets it.
  const loadNearby = () =>
    api
      .get('/shipments/available-loads')
      .then(({ data }) => {
        setNearby(data.loads || []);
        setNearbyError('');
      })
      .catch(() => setNearbyError('Could not load nearby loads.'));

  useEffect(() => {
    loadNearby();
    const timer = setInterval(loadNearby, 30000);
    return () => clearInterval(timer);
  }, []);

  const claimLoad = async (load) => {
    setClaimingId(load.shipment._id);
    setNearbyError('');
    try {
      const { data } = await api.patch(`/shipments/${load.shipment._id}/claim`, { vehicleId: load.vehicleId });
      setLoads((prev) => [data.shipment, ...(prev || [])]);
      setNearby((prev) => (prev || []).filter((l) => l.shipment._id !== load.shipment._id));
    } catch (err) {
      setNearbyError(err.response?.data?.message || 'Could not accept this load.');
      if (err.response?.status === 409) {
        setNearby((prev) => (prev || []).filter((l) => l.shipment._id !== load.shipment._id));
      }
    } finally {
      setClaimingId(null);
    }
  };

  const updateLoadInList = (updated) => {
    setLoads((prev) => {
      const next = prev.map((s) => (s._id === updated._id ? updated : s));
      // Delivered/rejected loads roll off this view once their status changes.
      return next.filter((s) => ACTIVE_STATUSES.includes(s.status));
    });
  };

  const toggleAvailability = async () => {
    const next = !isAvailable;
    setIsAvailable(next);
    try {
      await api.patch('/drivers/availability', { isAvailable: next });
      loadNearby();
    } catch {
      setIsAvailable(!next);
    }
  };

  const awaitingResponse = loads?.filter((s) => s.status === 'assigned') || [];
  const inProgress = loads?.filter((s) => s.status !== 'assigned') || [];

  return (
    <DashboardLayout title={t('dashboard:auto.availableloads', "Available loads")} subtitle={t('dashboard:auto.loadsassignedto', "Loads assigned to you, awaiting response or in progress.")}>
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-primary/10 bg-secondary/20 px-5 py-4">
        <div>
          <p className="font-mono-ls text-[11px] text-[#5B7A70]">{t('dashboard:auto.availability', "AVAILABILITY")}</p>
          <p className="mt-1 text-sm text-primary">
            {isAvailable ? 'You\u2019re visible for new loads' : 'You\u2019re not accepting loads right now'}
          </p>
        </div>
        <button
          onClick={toggleAvailability}
          className={`w-full sm:w-auto min-h-[44px] sm:min-h-0 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            isAvailable ? 'bg-success text-dark' : 'border border-primary/20 text-primary'
          }`}
        >
          {isAvailable ? 'Available' : 'Go available'}
        </button>
      </div>

      {error && <p className="mb-6 text-sm text-danger">{error}</p>}

      <section className="mb-10">
        <h2 className="font-display text-lg font-semibold text-primary">Loads near you</h2>
        <p className="mt-1 text-xs text-[#5B7A70]">
          Open loads your truck can carry, nearest pickup first. The first driver to accept gets the load.
        </p>
        {nearbyError && <p className="mt-3 text-sm text-danger">{nearbyError}</p>}
        <div className="mt-4">
          {nearby === null ? (
            <TruckLoader fullScreen={false} />
          ) : !isAvailable ? (
            <EmptyState title="You're offline" body="Go available to see loads near your truck." />
          ) : nearby.length === 0 ? (
            <EmptyState
              title="No open loads nearby"
              body="Loads that match your truck and are close to your current location will appear here."
            />
          ) : (
            <div className="space-y-3">
              {nearby.map((load) => (
                <div
                  key={load.shipment._id}
                  className="flex flex-col gap-3 rounded-xl border border-primary/10 bg-secondary/10 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-mono-ls text-[11px] text-[#5B7A70]">
                      {load.shipment.pickup?.city} → {load.shipment.drop?.city}
                    </p>
                    <p className="mt-1 text-sm text-primary">
                      {load.shipment.goodsType} · {load.shipment.weight} kg · {load.distanceToPickupKm} km to pickup
                      {load.isBackhaulMatch ? ' · on your way back' : ''}
                    </p>
                    <p className="mt-1 text-xs text-[#5B7A70]">
                      {load.registrationNumber}
                      {load.shipment.estimatedPrice ? ` · ₹${Number(load.shipment.estimatedPrice).toLocaleString('en-IN')}` : ''}
                      {load.shipment.scheduledDate ? ` · ${new Date(load.shipment.scheduledDate).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <button
                    onClick={() => claimLoad(load)}
                    disabled={claimingId === load.shipment._id}
                    className="w-full sm:w-auto min-h-[44px] sm:min-h-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-primary transition hover:shadow-glow disabled:opacity-60"
                  >
                    {claimingId === load.shipment._id ? 'Accepting…' : 'Accept load'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:auto.awaitingyourres', "Awaiting your response")}</h2>
        <div className="mt-4">
          {loads === null ? (
            <TruckLoader fullScreen={false} />
          ) : awaitingResponse.length === 0 ? (
            <EmptyState
              title={t('dashboard:auto.nothingwaitingo', "Nothing waiting on you")}
              body="If an admin assigns you a load directly, it'll show up here for you to accept or reject."
            />
          ) : (
            <div className="space-y-4">
              {awaitingResponse.map((s) => (
                <LoadCard key={s._id} shipment={s} onUpdated={updateLoadInList} onOpenChat={setActiveChatId} />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:auto.inprogress', "In progress")}</h2>
        <div className="mt-4">
          {loads === null ? (
            <TruckLoader fullScreen={false} />
          ) : inProgress.length === 0 ? (
            <EmptyState title={t('dashboard:auto.noactiveloads', "No active loads")} body={t('dashboard:auto.loadsyouveaccep', "Loads you've accepted will show up here until they're delivered.")} />
          ) : (
            <div className="space-y-4">
              {inProgress.map((s) => (
                <LoadCard key={s._id} shipment={s} onUpdated={updateLoadInList} onOpenChat={setActiveChatId} />
              ))}
            </div>
          )}
        </div>
      </section>

      {incomingCall && (
        <WebRTCCallModal
          isOpen={!!incomingCall}
          onClose={() => setIncomingCall(null)}
          roomId={incomingCall.roomId}
          isInitiator={false}
          incomingCallData={incomingCall}
          callerName={incomingCall.callerName || 'Shipper'}
        />
      )}

      {activeChatId && <ShipmentChatWidget key={activeChatId} shipmentId={activeChatId} defaultOpen={true} />}
    </DashboardLayout>
  );
};

export default DriverLoads;