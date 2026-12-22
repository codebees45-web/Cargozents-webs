import { useEffect, useRef, useState } from 'react';
import socket from '../../services/socketService';
import { flash } from '../../utils/flash';

/**
 * A WebRTC Voice Calling Modal.
 * It handles both initiating calls and receiving incoming calls via Socket.IO signaling.
 */
const WebRTCCallModal = ({ 
  isOpen, 
  onClose, 
  roomId, 
  isInitiator, 
  incomingCallData,
  callerName = 'Driver'
}) => {
  const [callState, setCallState] = useState('idle'); // idle, ringing, calling, connected
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const callStartedRef = useRef(false);

  const ICE_SERVERS = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  };

  useEffect(() => {
    if (!isOpen) {
      callStartedRef.current = false;
      return;
    }

    if (isInitiator && !callStartedRef.current) {
      callStartedRef.current = true;
      setCallState('calling');
      startCall();
    } else if (incomingCallData) {
      setCallState('ringing');
    }

    // Socket Event Listeners for Signaling
    const handleCallAnswered = async (data) => {
      try {
        if (peerConnectionRef.current) {
          await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(data.answer));
          setCallState('connected');
        }
      } catch (err) {
        console.error('Error setting remote description:', err);
      }
    };

    const handleIceCandidate = async (data) => {
      try {
        if (peerConnectionRef.current) {
          await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(data.candidate));
        }
      } catch (err) {
        console.error('Error adding ICE candidate:', err);
      }
    };

    const handleCallEnded = () => {
      endCallLocally();
      onClose();
    };

    socket.on('call-answered', handleCallAnswered);
    socket.on('ice-candidate', handleIceCandidate);
    socket.on('call-ended', handleCallEnded);

    return () => {
      socket.off('call-answered', handleCallAnswered);
      socket.off('ice-candidate', handleIceCandidate);
      socket.off('call-ended', handleCallEnded);
      endCallLocally();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isInitiator, incomingCallData]);

  const setupPeerConnection = async () => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionRef.current = pc;

    // Send ICE candidates to peer
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('ice-candidate', {
          roomId,
          candidate: event.candidate,
        });
      }
    };

    // Receive remote stream
    pc.ontrack = (event) => {
      if (remoteAudioRef.current && event.streams && event.streams[0]) {
        remoteAudioRef.current.srcObject = event.streams[0];
        remoteStreamRef.current = event.streams[0];
      }
    };

    // Get local microphone stream
    if (!navigator.mediaDevices?.getUserMedia) {
      flash.error('Voice calling requires microphone support over HTTPS.');
      endCallLocally();
      onClose();
      throw new Error('getUserMedia not available');
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStreamRef.current = stream;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    } catch (err) {
      console.error('Microphone access denied or error:', err);
      const name = err?.name || '';
      const msg =
        name === 'NotAllowedError' || name === 'PermissionDeniedError'
          ? 'Microphone permission blocked. Allow mic access in browser settings or call the driver directly by phone.'
          : name === 'NotFoundError' || name === 'DevicesNotFoundError'
          ? 'No microphone found on this device. Please call the driver directly by phone.'
          : 'Could not access microphone. Please check your device settings or call the driver directly.';
      flash.error(msg);
      endCallLocally();
      onClose();
      throw err;
    }

    return pc;
  };

  const startCall = async () => {
    try {
      const pc = await setupPeerConnection();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      
      socket.emit('call-user', {
        roomId,
        offer,
      });
    } catch (err) {
      console.error('Error starting call:', err);
    }
  };

  const answerCall = async () => {
    try {
      const pc = await setupPeerConnection();
      await pc.setRemoteDescription(new RTCSessionDescription(incomingCallData.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit('make-answer', {
        roomId,
        answer,
      });
      setCallState('connected');
    } catch (err) {
      console.error('Error answering call:', err);
    }
  };

  const endCallLocally = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
    }
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    callStartedRef.current = false;
  };

  const handleHangUp = () => {
    socket.emit('end-call', { roomId });
    endCallLocally();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full sm:w-80 rounded-t-2xl sm:rounded-2xl border border-primary/20 bg-secondary p-6 pb-safe shadow-2xl text-center">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
          <svg className="h-10 w-10 text-primary animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
          </svg>
        </div>
        
        <h3 className="text-xl font-display font-bold text-primary">
          {callState === 'ringing' ? 'Incoming Call...' : callerName}
        </h3>
        <p className="mt-1 text-sm text-muted">
          {callState === 'calling' && 'Ringing...'}
          {callState === 'connected' && 'Call in progress...'}
        </p>

        {/* Hidden Audio Element to play remote stream */}
        <audio ref={remoteAudioRef} autoPlay />

        <div className="mt-8 flex justify-center gap-4">
          {callState === 'ringing' && (
            <button
              onClick={answerCall}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-success text-white hover:bg-success/90 shadow-glow"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </button>
          )}
          
          <button
            onClick={handleHangUp}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-danger text-white hover:bg-danger/90"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default WebRTCCallModal;
