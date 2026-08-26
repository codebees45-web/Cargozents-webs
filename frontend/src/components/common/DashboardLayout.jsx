import Logo from './Logo';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../context/CartContext';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import ThemeToggle from './ThemeToggle';
import NotificationDropdown from '../dashboard/NotificationDropdown';

const navByRole = {
  buyer: [
    { labelKey: 'sidebar.dashboard', href: '/buyer/dashboard' },
    { labelKey: 'sidebar.bookShipment', href: '/buyer/book-shipment' },
    { labelKey: 'sidebar.orders', href: '/buyer/orders' },
    { labelKey: 'sidebar.preBooking', href: '/buyer/prebooking' },
    { labelKey: 'sidebar.payments', href: '/buyer/payments' },
    { labelKey: 'sidebar.invoices', href: '/buyer/invoices' },
    { labelKey: 'sidebar.addresses', href: '/buyer/addresses' },
    { labelKey: 'sidebar.notifications', href: '/buyer/notifications' },
    { labelKey: 'sidebar.support', href: '/buyer/support' },
    { labelKey: 'sidebar.settings', href: '/buyer/settings' },
    { labelKey: 'sidebar.profile', href: '/driver/profile' },
  ],
  shipper: [
    { labelKey: 'sidebar.overview', href: '/shipper/dashboard' },
    { labelKey: 'sidebar.products', href: '/shipper/products' },
    { labelKey: 'sidebar.shipments', href: '/shipper/shipments' },
    { labelKey: 'sidebar.orders', href: '/shipper/orders' },
    { labelKey: 'sidebar.preBooking', href: '/shipper/prebooking' },
    { labelKey: 'sidebar.bulkUpload', href: '/shipper/bulk-upload' },
    { labelKey: 'sidebar.subscription', href: '/shipper/subscription' },
    { labelKey: 'sidebar.support', href: '/shipper/support' },
    { labelKey: 'sidebar.settings', href: '/shipper/settings' },
    { labelKey: 'sidebar.profile', href: '/driver/profile' },
  ],
  driver: [
    { labelKey: 'sidebar.overview', href: '/driver/dashboard' },
    { labelKey: 'sidebar.loads', href: '/driver/loads' },
    { labelKey: 'sidebar.preBooking', href: '/driver/prebooking' },
    { labelKey: 'sidebar.trips', href: '/driver/trips' },
    { labelKey: 'sidebar.wallet', href: '/driver/wallet' },
    { labelKey: 'sidebar.documents', href: '/driver/documents' },
    { labelKey: 'sidebar.support', href: '/driver/support' },
    { labelKey: 'sidebar.settings', href: '/driver/settings' },
    { labelKey: 'sidebar.profile', href: '/driver/profile' },
  ],
  agency: [
    { labelKey: 'sidebar.overview', href: '/agency/overview' },
    { labelKey: 'sidebar.ordersReceived', href: '/agency/orders-received' },
    { labelKey: 'sidebar.preBooking', href: '/agency/prebooking' },
    { labelKey: 'sidebar.fleet', href: '/agency/available-trucks' },
    { labelKey: 'sidebar.drivers', href: '/agency/drivers' },
    { labelKey: 'sidebar.truckTracking', href: '/agency/truck-tracking' },
    { labelKey: 'sidebar.fleetLocations', href: '/agency/fleet-locations' },
    { labelKey: 'sidebar.support', href: '/agency/support' },
    { labelKey: 'sidebar.settings', href: '/agency/settings' },
    { labelKey: 'sidebar.profile', href: '/driver/profile' },
  ],
  admin: [
    { labelKey: 'sidebar.overview', href: '/admin/dashboard' },
    { labelKey: 'sidebar.shipments', href: '/admin/shipments' },
    { labelKey: 'sidebar.prebookings', href: '/admin/prebookings' },
    { labelKey: 'sidebar.drivers', href: '/admin/drivers' },
    { labelKey: 'sidebar.users', href: '/admin/users' },
    { labelKey: 'sidebar.complaints', href: '/admin/complaints' },
    { labelKey: 'sidebar.notifications', href: '/admin/notifications' },
    { labelKey: 'sidebar.reports', href: '/admin/reports' },
    { labelKey: 'sidebar.payouts', href: '/admin/payouts' },
    { labelKey: 'sidebar.liveMap', href: '/admin/live-map' },
    { labelKey: 'sidebar.settings', href: '/admin/settings' },
    { labelKey: 'sidebar.profile', href: '/driver/profile' },
    { labelKey: 'sidebar.aiPricing', href: '/admin/ai-pricing' },
  ],
};

const DashboardLayout = ({ title, subtitle, children }) => {
  const { user, logout } = useAuth();
  const { t } = useTranslation(['dashboard', 'common']);
  
  // Provide a safe fallback if user role isn't recognized immediately
  const normalizedRole = user?.role ? String(user.role).toLowerCase().trim() : '';
  const nav = navByRole[normalizedRole] || navByRole.driver; 
  const { totalItems } = useCart();
  const location = useLocation();

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 overflow-y-auto border-r border-primary/10 bg-secondary/20 px-5 py-8 md:block">
        <a href="/" className="block transition hover:opacity-80">
          <Logo />
        </a>
        <nav className="mt-10 space-y-1">
          {nav.map((item) => {
            return (
              <NavLink
                key={item.href}
                to={item.href}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-300 ${
                    isActive
                      ? 'bg-primary/20 text-primary font-semibold shadow-[0_0_15px_rgba(var(--color-primary-rgb),0.15)] border border-primary/20 backdrop-blur-md'
                      : 'text-[#5B7A70] hover:bg-secondary/40 hover:text-primary hover:translate-x-1'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                    {t(item.labelKey, { ns: 'dashboard' }).toUpperCase()}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1">
        <header className="flex items-center justify-between border-b border-primary/10 px-6 py-5 md:px-10">
          <div>
            <h1 className="font-display text-xl font-bold text-primary">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-[#5B7A70]">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-4">
            {user?.role === 'buyer' && (
              <Link to="/buyer/checkout" className="relative rounded-lg p-2 text-primary/70 transition hover:bg-primary/5 hover:text-primary">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {totalItems > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent font-mono-ls text-[9px] font-bold text-primary">
                    {totalItems}
                  </span>
                )}
              </Link>
            )}
            <NotificationDropdown />
            <ThemeToggle className="scale-[0.85] mr-2" />
            <span className="font-mono-ls text-[11px] text-[#5B7A70]">
              {user?.name?.toUpperCase() || ''} &middot; {user?.role ? t(`common:roles.${user.role}`, { defaultValue: user.role }).toUpperCase() : ''}
            </span>
            <button
              onClick={logout}
              className="rounded-lg border border-primary/15 px-3 py-1.5 text-xs text-primary/70 transition hover:border-danger/50 hover:text-danger"
            >
              {t('dashboard:sidebar.logout')}
            </button>
          </div>
        </header>
        <main className="px-6 py-8 md:px-10 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;