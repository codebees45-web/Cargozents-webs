import React, { useCallback, useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { SkeletonText } from '../ui/Skeleton';
import api from '../../services/api';
import useVisiblePolling from '../../hooks/useVisiblePolling';

const NotificationDropdown = ({ className = '' }) => {
  const { t, i18n } = useTranslation('common');
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const response = await api.get('/notifications/my');
      setNotifications(response.data.notifications || []);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Checked every 3 minutes while the page is visible, so the list can be
  // up to 3 minutes old. Paused while the tab or app is hidden.
  useVisiblePolling(fetchNotifications, 3 * 60 * 1000);

  // Close on a click outside, or on Escape (focus goes back to the bell).
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setIsOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const hasRecent = notifications.some((n) => (new Date() - new Date(n.createdAt)) / (1000 * 60 * 60) < 24);

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative flex h-11 w-11 items-center justify-center rounded-lg border border-primary/15 text-muted transition-colors hover:bg-secondary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        aria-label={t('ui.notifications')}
        aria-expanded={isOpen}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />

        {hasRecent && (
          <>
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent opacity-75 motion-safe:animate-ping" />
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
            className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-xl border border-primary/15 bg-background shadow-2xl sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80"
          >
            <div className="border-b border-primary/10 px-4 py-3">
              <h3 className="font-display font-semibold text-primary">{t('ui.notifications')}</h3>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {isLoading ? (
                <div role="status" className="p-4">
                  <span className="sr-only">{t('ui.loading')}</span>
                  <SkeletonText lines={3} />
                </div>
              ) : notifications.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <Bell className="mx-auto mb-2 h-8 w-8 text-muted" aria-hidden="true" />
                  <p className="text-sm text-muted">{t('ui.noNotifications')}</p>
                </div>
              ) : (
                <div className="divide-y divide-primary/10">
                  {notifications.map((n) => (
                    <div key={n._id} className="p-4 transition-colors hover:bg-secondary">
                      <p className="text-sm text-primary">{n.message}</p>
                      <p className="mt-1 font-mono-ls text-xs text-muted">
                        {new Date(n.createdAt).toLocaleString(i18n.language, {
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationDropdown;
