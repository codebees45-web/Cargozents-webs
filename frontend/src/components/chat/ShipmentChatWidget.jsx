import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import api, { getSocketUrl } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { Send, X, MessageSquare, Loader2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const SOCKET_URL = getSocketUrl();

// `open` + `onOpenChange` let a screen open the chat from its own button
// (e.g. a driver card); `hideLauncher` then drops the floating button so it
// never sits on top of the screen's main action.
const ShipmentChatWidget = ({ shipmentId, defaultOpen = false, open, onOpenChange, hideLauncher = false }) => {
  const { user } = useAuth();
  const { isDark } = useTheme();

  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const controlled = typeof open === 'boolean';
  const isOpen = controlled ? open : ownOpen;
  const setIsOpen = (v) => (controlled ? onOpenChange?.(v) : setOwnOpen(v));
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  
  const socketRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setUnreadCount(0);
    }
  }, [messages, isOpen]);

  // Socket connection & fetching messages
  useEffect(() => {
    if (!shipmentId) return;

    // Fetch initial messages
    const fetchMessages = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/chat/${shipmentId}`);
        if (data.success) {
          setMessages(data.messages || []);
        }
      } catch (err) {
        console.error("Failed to fetch messages:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();

    // Setup Socket
    const token = localStorage.getItem('loadshare_token');
    socketRef.current = io(SOCKET_URL, {
      withCredentials: true,
      auth: { token },
    });

    socketRef.current.on('connect', () => {
      socketRef.current.emit('join-chat', shipmentId);
    });

    socketRef.current.on('new-message', (message) => {
      setMessages((prev) => [...prev, message]);
      setIsOpen((prevOpen) => {
        if (!prevOpen) {
          setUnreadCount((prev) => prev + 1);
        }
        return prevOpen;
      });
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.emit('leave-chat', shipmentId);
        socketRef.current.disconnect();
      }
    };
  }, [shipmentId]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    const content = newMessage;
    setNewMessage(''); // optimistic clear

    try {
      await api.post(`/chat/${shipmentId}`, { content });
      // The socket event will append the message to the list for everyone
    } catch (err) {
      console.error("Failed to send message:", err);
    }
  };

  if (!shipmentId) return null;
  if (hideLauncher && !isOpen) return null;

  return (
    <div className={`fixed right-4 sm:bottom-6 sm:right-6 flex flex-col items-end ${hideLauncher ? 'bottom-4 z-[60]' : 'bottom-20 z-40'}`}>
      {/* Chat Window */}
      {isOpen && (
        <div className={`mb-3 sm:mb-4 w-[calc(100vw-2rem)] max-w-[350px] sm:w-[350px] overflow-hidden rounded-2xl border shadow-2xl transition-all duration-300 ease-in-out ${isDark ? 'border-primary/20 bg-[#0A110E]' : 'border-gray-200 bg-white'}`}>
          {/* Header */}
          <div className="flex items-center justify-between border-b border-primary/10 bg-secondary/80 px-4 py-3 backdrop-blur-md">
            <div className="flex items-center space-x-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-primary">
                <MessageSquare className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-primary">Shipment Chat</h3>
                <p className="text-[10px] text-primary/60">Real-time messaging</p>
              </div>
            </div>
            <button 
              onClick={() => setIsOpen(false)}
              className="rounded-full min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 p-1.5 flex items-center justify-center text-primary/60 transition-colors hover:bg-primary/10 hover:text-primary"
              aria-label="Close chat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages Area */}
          <div className={`h-[45dvh] max-h-[350px] overflow-y-auto p-4 ${isDark ? 'bg-[#0c1411]' : 'bg-gray-50'}`}>
            {loading ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-accent" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center space-y-2 opacity-50">
                <MessageSquare className="h-8 w-8 text-primary/40" />
                <p className="text-xs text-primary/60">No messages yet. Say hello!</p>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((msg, idx) => {
                  const isMine = msg.sender?._id === user?._id || msg.sender === user?._id;
                  return (
                    <div key={msg._id || idx} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                      <span className="mb-1 text-[10px] text-primary/50">
                        {isMine ? 'You' : msg.sender?.name || 'User'} • {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                        isMine 
                          ? 'rounded-tr-sm bg-accent text-[#0A110E] font-medium' 
                          : `rounded-tl-sm ${isDark ? 'bg-secondary/60 text-primary' : 'bg-white border text-gray-800'}`
                      }`}>
                        {msg.content}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Input Area */}
          <div className={`border-t border-primary/10 p-3 ${isDark ? 'bg-[#0A110E]' : 'bg-white'}`}>
            <form onSubmit={handleSendMessage} className="flex items-center space-x-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message..."
                className={`flex-1 min-w-0 rounded-full border border-primary/15 px-4 py-2 text-base sm:text-sm outline-none transition-colors focus:border-accent min-h-[44px] sm:min-h-0 ${isDark ? 'bg-secondary/40 text-primary placeholder:text-primary/40' : 'bg-gray-100 text-gray-800'}`}
              />
              <button
                type="submit"
                disabled={!newMessage.trim()}
                className="flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-accent text-[#0A110E] transition-transform hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Toggle Button */}
      {!hideLauncher && (
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-accent shadow-lg shadow-accent/30 transition-all duration-300 hover:scale-105 hover:shadow-accent/50 focus:outline-none active:scale-95"
      >
        {isOpen ? (
          <X className="h-6 w-6 text-[#0A110E] transition-transform duration-300 group-hover:rotate-90" />
        ) : (
          <MessageSquare className="h-6 w-6 text-[#0A110E]" />
        )}
        
        {!isOpen && unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 animate-bounce items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-[#0A110E]">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>
      )}
    </div>
  );
};

export default ShipmentChatWidget;
