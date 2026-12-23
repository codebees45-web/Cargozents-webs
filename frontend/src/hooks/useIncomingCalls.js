import { useEffect, useState } from 'react';
import socket from '../services/socketService';

/**
 * Joins the chat/call rooms for the given trips and returns the latest
 * incoming call (or null). Rooms are re-joined on every reconnect because
 * the server forgets them when the socket drops.
 */
export default function useIncomingCalls(roomIds = []) {
  const [incomingCall, setIncomingCall] = useState(null);
  const key = roomIds.filter(Boolean).map(String).sort().join(',');

  useEffect(() => {
    const ids = key ? key.split(',') : [];
    const join = () => ids.forEach((id) => socket.emit('join-chat', id));
    const onCall = (data) => setIncomingCall(data);
    socket.on('connect', join);
    socket.on('incoming-call', onCall);
    if (!socket.connected) socket.connect();
    else join();
    return () => {
      socket.off('connect', join);
      socket.off('incoming-call', onCall);
    };
  }, [key]);

  return { incomingCall, clearCall: () => setIncomingCall(null) };
}
