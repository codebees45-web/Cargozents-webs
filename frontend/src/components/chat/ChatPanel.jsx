import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import api from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

const ChatPanel = ({ shipmentId, onClose }) => {
  const { user } = useAuth();
  const token = localStorage.getItem('loadshare_token');
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef(null);
  const socketRef = useRef(null);

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const { data } = await api.get(`/chat/${shipmentId}`);
        setMessages(data.messages);
      } catch (err) {
        console.error('Failed to load messages', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();

    // Initialize Socket
    const socket = io(import.meta.env.VITE_API_URL.replace('/api', ''), {
      auth: { token },
    });
    socketRef.current = socket;

    socket.emit('join-chat', shipmentId);

    socket.on('new-message', (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    return () => {
      socket.emit('leave-chat', shipmentId);
      socket.disconnect();
    };
  }, [shipmentId, token]);

  useEffect(() => {
    // Scroll to bottom on new message
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    try {
      // Optimistic append can be done here, but we rely on server response to ensure persistence
      await api.post(`/chat/${shipmentId}`, { content: newMessage });
      setNewMessage('');
    } catch (err) {
      console.error('Failed to send message', err);
    }
  };

  return (
    <div className="fixed bottom-16 sm:bottom-0 right-4 left-4 sm:left-auto sm:w-96 bg-white border border-primary/20 rounded-xl sm:rounded-b-none sm:rounded-t-xl shadow-2xl flex flex-col z-50 h-[70dvh] sm:h-[500px] max-h-[80dvh]">
      {/* Header */}
      <div className="bg-primary text-white px-4 py-3 rounded-t-xl flex justify-between items-center">
        <div>
          <h3 className="font-bold text-sm">Shipment Chat</h3>
          <p className="text-xs text-white/70">ID: {shipmentId.slice(-8).toUpperCase()}</p>
        </div>
        <button onClick={onClose} className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 flex items-center justify-center text-white/80 hover:text-white transition" aria-label="Close chat">
          ✕
        </button>
      </div>

      {/* Messages Area */}
      <div className="flex-1 p-4 overflow-y-auto bg-secondary/5" ref={scrollRef}>
        {loading ? (
          <p className="text-center text-xs text-[#5B7A70] mt-4">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-xs text-[#5B7A70] mt-4">No messages yet. Say hello!</p>
        ) : (
          <div className="space-y-4">
            {messages.map((msg, idx) => {
              const isMine = msg.sender?._id === user?._id;
              return (
                <div key={msg._id || idx} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                  {!isMine && <span className="text-[10px] text-[#5B7A70] mb-1 ml-1">{msg.sender?.name} ({msg.sender?.role})</span>}
                  <div 
                    className={`px-4 py-2 rounded-2xl max-w-[85%] text-sm ${
                      isMine 
                        ? 'bg-accent text-primary rounded-tr-none' 
                        : 'bg-white border border-primary/10 text-primary rounded-tl-none shadow-sm'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <span className="text-[9px] text-[#5B7A70] mt-1 mr-1">
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Input Area */}
      <form onSubmit={handleSend} className="p-3 bg-white border-t border-primary/10 flex gap-2">
        <input 
          type="text" 
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 min-w-0 bg-secondary/10 border border-primary/15 rounded-full px-4 py-2 text-base sm:text-sm text-primary focus:outline-none focus:border-accent min-h-[44px] sm:min-h-0"
        />
        <button 
          type="submit" 
          disabled={!newMessage.trim()}
          className="bg-primary text-white rounded-full p-2 w-11 h-11 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center disabled:opacity-50 transition hover:bg-primary/90"
        >
          ➤
        </button>
      </form>
    </div>
  );
};

export default ChatPanel;
