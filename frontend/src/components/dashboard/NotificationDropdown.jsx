import React, { useState, useEffect, useRef } from 'react';
import { Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';
import api from '../../services/api';

const NotificationDropdown = ({ className = '' }) => {
  const { isDark } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const dropdownRef = useRef(null);

  const fetchNotifications = async () => {
    try {
      const response = await api.get('/notifications/my');
      setNotifications(response.data.notifications || []);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // Poll every 3 minutes
    const interval = setInterval(fetchNotifications, 3 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasRecent = notifications.some(n => {
    const hoursSince = (new Date() - new Date(n.createdAt)) / (1000 * 60 * 60);
    return hoursSince < 24;
  });

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`relative flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border transition-all ${
          isDark
            ? 'border-primary/20 text-[#5B7A70] hover:bg-secondary/40 hover:text-primary'
            : 'border-primary/10 text-[#5B7A70] hover:bg-gray-100 hover:text-primary'
        }`}
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        
        {/* Glowing Indicator */}
        {hasRecent && (
          <>
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent" />
            <span className="absolute right-2 top-2 h-2 w-2 animate-ping rounded-full bg-accent opacity-75" />
          </>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={`fixed inset-x-3 top-16 sm:inset-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 sm:w-80 overflow-hidden rounded-xl border shadow-2xl z-50 ${
              isDark 
                ? 'border-primary/20 bg-gradient-to-br from-[#0A110E] to-[#0c1411] shadow-black/50 backdrop-blur-xl' 
                : 'border-primary/10 bg-white/95 shadow-primary/10 backdrop-blur-xl'
            }`}
          >
            <div className="border-b border-primary/10 px-4 py-3">
              <h3 className="font-display font-semibold text-primary">Notifications</h3>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {isLoading ? (
                <div className="flex justify-center py-6">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-accent/20 border-t-accent" />
                </div>
              ) : notifications.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <Bell className="mx-auto h-8 w-8 text-[#5B7A70]/50 mb-2" />
                  <p className="text-sm text-[#5B7A70]">No notifications right now.</p>
                </div>
              ) : (
                <div className="divide-y divide-primary/5">
                  {notifications.map((n) => (
                    <div 
                      key={n._id} 
                      className={`p-4 transition hover:bg-primary/5 ${
                        isDark ? 'hover:bg-white/5' : 'hover:bg-black/5'
                      }`}
                    >
                      <p className="text-sm text-primary">{n.message}</p>
                      <p className="mt-1 font-mono-ls text-[10px] text-[#5B7A70]">
                        {new Date(n.createdAt).toLocaleString(undefined, { 
                          month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' 
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className={`border-t p-2 text-center ${isDark ? 'border-primary/10 bg-black/20' : 'border-primary/10 bg-gray-50'}`}>
              <span className="text-[10px] uppercase tracking-wider text-[#5B7A70]">Real-time updates</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationDropdown;
