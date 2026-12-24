import { useEffect, useRef } from 'react';
import socket from '../services/socketService';

/**
 * Calls `onUpdate` as soon as the server says an order's status changed
 * ("status-update" in the order's room). The event carries only the new
 * status, never a delivery code, because the driver is in the same room;
 * the caller should reload the order to get what this person may see.
 * Re-joins the room after every reconnect. Polling stays as the backup.
 *
 * @param {string|undefined} orderId
 * @param {(payload: { bookingId: string, status: string }) => void} onUpdate
 */
export default function useBookingUpdates(orderId, onUpdate) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    if (!orderId) return undefined;

    const join = () => socket.emit('join-booking', orderId);
    const handle = (payload) => {
      if (String(payload?.bookingId) === String(orderId)) onUpdateRef.current(payload);
    };

    socket.on('connect', join);
    socket.on('status-update', handle);
    if (socket.connected) join();
    else socket.connect();

    return () => {
      socket.emit('leave-booking', orderId);
      socket.off('connect', join);
      socket.off('status-update', handle);
    };
  }, [orderId]);
}
