import { Fragment, useState, useEffect } from 'react';
import Logo from './Logo';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../context/CartContext';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Menu,
  X,
  ArrowLeft,
  User,
  LayoutDashboard,
  Package,
  Truck,
  MapPin,
  Wallet,
  Users,
  ShoppingBag,
  PlusCircle,
  ClipboardList,
  Route as RouteIcon,
  LifeBuoy,
  MoreHorizontal,
  LogOut,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import NotificationDropdown from '../dashboard/NotificationDropdown';
import { OfflineBanner } from '../ui/ScreenStates';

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
    { labelKey: 'sidebar.profile', href: '/shipper/profile' },
  ],
  driver: [
    { labelKey: 'sidebar.overview', href: '/driver/dashboard' },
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
    { labelKey: 'sidebar.trips', href: '/agency/trips' },
    { labelKey: 'sidebar.fleet', href: '/agency/fleet' },
    { labelKey: 'sidebar.drivers', href: '/agency/drivers' },
    { labelKey: 'sidebar.preBooking', href: '/agency/prebooking' },
    { labelKey: 'sidebar.support', href: '/agency/support' },
    { labelKey: 'sidebar.settings', href: '/agency/settings' },
    { labelKey: 'sidebar.profile', href: '/driver/profile' },
  ],
  // The daily queue first; reports and pricing tools last, out of the way.
  admin: [
    { labelKey: 'sidebar.home', href: '/admin/dashboard' },
    { labelKey: 'sidebar.shipments', href: '/admin/shipments' },
    { labelKey: 'sidebar.liveMap', href: '/admin/live-map' },
    { labelKey: 'sidebar.driversDocs', href: '/admin/drivers' },
    { labelKey: 'sidebar.payouts', href: '/admin/payouts' },
    { labelKey: 'sidebar.complaints', href: '/admin/complaints' },
    { labelKey: 'sidebar.users', href: '/admin/users' },
    { labelKey: 'sidebar.prebookings', href: '/admin/prebookings' },
    { labelKey: 'sidebar.notifications', href: '/admin/notifications' },
    { labelKey: 'sidebar.settings', href: '/admin/settings' },
    { labelKey: 'sidebar.profile', href: '/driver/profile' },
    { labelKey: 'sidebar.reports', href: '/admin/reports', groupKey: 'sidebar.lessOften' },
    { labelKey: 'sidebar.aiPricing', href: '/admin/ai-pricing' },
  ],
};

// Bottom tabs per role, at most 5 including "More". Roles listed in
// NO_MORE_TAB reach everything else through the header menu instead.
const NO_MORE_TAB = new Set(['buyer']);
const mobileTabsByRole = {
  buyer: [
    { labelKey: 'common:tabs.book', label: 'Book', href: '/buyer/book-shipment', icon: PlusCircle },
    { labelKey: 'common:tabs.trips', label: 'Trips', href: '/buyer/orders', icon: Package },
    { labelKey: 'common:tabs.shop', label: 'Shop', href: '/buyer/dashboard', icon: ShoppingBag },
    { labelKey: 'common:tabs.help', label: 'Help', href: '/buyer/support', icon: LifeBuoy },
  ],
  shipper: [
    { labelKey: 'common:tabs.home', label: 'Home', href: '/shipper/dashboard', icon: LayoutDashboard },
    { labelKey: 'common:tabs.orders', label: 'Orders', href: '/shipper/orders', icon: ClipboardList },
    { labelKey: 'common:tabs.shipments', label: 'Shipments', href: '/shipper/shipments', icon: Truck },
    { labelKey: 'common:tabs.products', label: 'Products', href: '/shipper/products', icon: Package },
  ],
  driver: [
    { labelKey: 'common:tabs.home', label: 'Home', href: '/driver/dashboard', icon: LayoutDashboard },
    { labelKey: 'common:tabs.trips', label: 'Trips', href: '/driver/trips', icon: MapPin },
    { labelKey: 'common:tabs.wallet', label: 'Wallet', href: '/driver/wallet', icon: Wallet },
  ],
  agency: [
    { labelKey: 'common:tabs.home', label: 'Home', href: '/agency/overview', icon: LayoutDashboard },
    { labelKey: 'common:tabs.trips', label: 'Trips', href: '/agency/trips', icon: RouteIcon },
    { labelKey: 'common:tabs.fleet', label: 'Fleet', href: '/agency/fleet', icon: Truck },
    { labelKey: 'common:tabs.drivers', label: 'Drivers', href: '/agency/drivers', icon: Users },
  ],
  admin: [
    { labelKey: 'common:tabs.home', label: 'Home', href: '/admin/dashboard', icon: LayoutDashboard },
    { labelKey: 'common:tabs.shipments', label: 'Shipments', href: '/admin/shipments', icon: Truck },
    { labelKey: 'common:tabs.map', label: 'Map', href: '/admin/live-map', icon: MapPin },
    { labelKey: 'common:tabs.drivers', label: 'Drivers', href: '/admin/drivers', icon: Users },
  ],
};

const isDetailPath = (pathname) =>
  /\/(track|post-shipment|checkout)/.test(pathname) ||
  /\/driver\/trip\//.test(pathname) ||
  /\/buyer\/orders\/[^/]+$/.test(pathname) ||
  /\/shipper\/shipments\/[^/]+/.test(pathname) ||
  /\/admin\/shipments\/[^/]+/.test(pathname);

const DashboardLayout = ({ title, subtitle, backTo, showMobileTitle = true, children }) => {
  const { user, logout } = useAuth();
  const { t } = useTranslation(['dashboard', 'common']);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const normalizedRole = user?.role ? String(user.role).toLowerCase().trim() : '';
  const nav = navByRole[normalizedRole] || navByRole.driver;
  const mobileTabs = mobileTabsByRole[normalizedRole] || mobileTabsByRole.driver;
  const showMoreTab = !NO_MORE_TAB.has(normalizedRole);
  const { totalItems } = useCart();
  const location = useLocation();
  const navigate = useNavigate();

  // Close drawer automatically on route change
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const showMobileBack = Boolean(backTo) || isDetailPath(location.pathname);

  return (
    <div className="flex min-h-[100dvh] bg-background">
      {/* Desktop Sidebar (>=1024px) — pixel-identical to original */}
      <aside className="sticky top-0 hidden h-[100dvh] w-60 shrink-0 overflow-y-auto border-r border-primary/10 bg-secondary/20 px-5 py-8 lg:block">
        <a href="/" className="block transition hover:opacity-80">
          <Logo />
        </a>
        <nav className="mt-10 space-y-1">
          {nav.map((item) => {
            return (
              <Fragment key={item.href}>
              {item.groupKey && (
                <p className="px-3 pb-1 pt-5 text-xs font-semibold text-muted">{t(item.groupKey, { ns: 'dashboard' })}</p>
              )}
              <NavLink
                to={item.href}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-all duration-300 ${
                    isActive
                      ? 'bg-primary/20 text-primary font-semibold shadow-[0_0_15px_rgba(var(--color-primary-rgb),0.15)] border border-primary/20 backdrop-blur-md'
                      : 'text-muted hover:bg-secondary/40 hover:text-primary hover:translate-x-1'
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
              </Fragment>
            );
          })}
        </nav>
      </aside>

      {/* Mobile & Tablet Slide-Out Navigation Drawer (<1024px) */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: 0.24 }}
              className="relative z-10 flex h-[100dvh] w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-primary/15 bg-background px-5 py-6 pt-safe pb-safe shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-primary/10 pb-4">
                <a href="/" className="transition hover:opacity-80">
                  <Logo size="sm" />
                </a>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-11 w-11 items-center justify-center rounded-lg border border-primary/10 text-primary hover:bg-secondary/40"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* User Summary */}
              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-primary/10 bg-secondary/20 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-primary">{user?.name || 'User'}</p>
                  <p className="font-mono-ls text-xs uppercase tracking-wider text-muted">
                    {user?.role ? t(`common:roles.${user.role}`, { defaultValue: user.role }) : ''}
                  </p>
                </div>
                <ThemeToggle className="scale-[0.85] shrink-0" />
              </div>

              <nav className="mt-5 flex-1 space-y-1">
                {nav.map((item) => (
                  <Fragment key={item.href}>
                  {item.groupKey && (
                    <p className="px-3 pb-1 pt-4 text-xs font-semibold text-muted">{t(item.groupKey, { ns: 'dashboard' })}</p>
                  )}
                  <NavLink
                    to={item.href}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium transition ${
                        isActive
                          ? 'border border-primary/20 bg-primary/15 font-semibold text-primary'
                          : 'text-muted hover:bg-secondary/40 hover:text-primary'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}
                        <span className="truncate">{t(item.labelKey, { ns: 'dashboard' }).toUpperCase()}</span>
                      </>
                    )}
                  </NavLink>
                  </Fragment>
                ))}
              </nav>

              <div className="mt-6 border-t border-primary/10 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    logout();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-danger/25 px-4 py-2.5 text-xs font-semibold text-danger transition hover:bg-danger/10"
                >
                  <LogOut className="h-4 w-4" />
                  {t('dashboard:sidebar.logout')}
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile & Tablet Sticky Header (<1024px) */}
        <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-primary/10 bg-background/95 px-3 py-2.5 pt-safe backdrop-blur-md sm:px-5 lg:hidden">
          <div className="flex min-w-0 items-center gap-1.5">
            {showMobileBack ? (
              <button
                type="button"
                onClick={() => (backTo ? navigate(backTo) : navigate(-1))}
                aria-label="Go back"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-primary transition hover:bg-secondary/40"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-primary transition hover:bg-secondary/40"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            <a href="/" className="truncate transition hover:opacity-80">
              <Logo size="sm" />
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {user?.role === 'buyer' && (
              <Link
                to="/buyer/checkout"
                aria-label="View cart"
                className="relative flex h-11 w-11 items-center justify-center rounded-lg text-primary/80 transition hover:bg-primary/5 hover:text-primary"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {totalItems > 0 && (
                  <span className="absolute right-0.5 top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1 font-mono-ls text-xs font-bold text-primary">
                    {totalItems}
                  </span>
                )}
              </Link>
            )}
            <NotificationDropdown />
            <Link
              to="/driver/profile"
              aria-label="Profile"
              className={`${showMobileBack ? 'hidden min-[380px]:flex' : 'flex'} h-11 w-11 items-center justify-center rounded-lg border border-primary/10 text-primary transition hover:bg-secondary/40`}
            >
              <User className="h-4 w-4" />
            </Link>
            {showMobileBack && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-primary transition hover:bg-secondary/40"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
          </div>
        </header>

        <OfflineBanner />

        {/* Mobile/Tablet Page Title Banner (<1024px) */}
        {showMobileTitle && (title || subtitle) && (
          <div className="border-b border-primary/10 px-4 py-4 sm:px-6 lg:hidden">
            <h1 className="font-display text-lg font-bold text-primary sm:text-xl">{title}</h1>
            {subtitle && <p className="mt-1 text-xs text-muted sm:text-sm">{subtitle}</p>}
          </div>
        )}

        {/* Desktop Header (>=1024px) — pixel-identical to original */}
        <header className="hidden items-center justify-between border-b border-primary/10 px-6 py-5 md:px-10 lg:flex">
          <div>
            <h1 className="font-display text-xl font-bold text-primary">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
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
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1 font-mono-ls text-xs font-bold text-primary">
                    {totalItems}
                  </span>
                )}
              </Link>
            )}
            <NotificationDropdown />
            <ThemeToggle className="scale-[0.85] mr-2" />
            <span className="font-mono-ls text-xs text-muted">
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

        <main className="min-w-0 flex-1 px-4 pt-5 pb-24 sm:px-6 sm:py-8 lg:px-10">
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

      {/* Mobile Bottom Tab Bar (<640px, max 5 items per role) */}
      <nav
        aria-label="Mobile quick navigation"
        style={{ gridTemplateColumns: `repeat(${mobileTabs.length + (showMoreTab ? 1 : 0)}, minmax(0, 1fr))` }}
        className={`mobile-tabbar fixed inset-x-0 bottom-0 z-40 grid border-t border-primary/10 bg-background/95 pb-safe backdrop-blur-md sm:hidden`}
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.href}
              to={tab.href}
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-xs font-medium transition ${
                  isActive ? 'text-primary font-bold' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`h-5 w-5 ${isActive ? 'text-accent' : ''}`} aria-hidden="true" />
                  <span className="truncate max-w-full">{tab.labelKey ? t(tab.labelKey, { defaultValue: tab.label }) : tab.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
        {showMoreTab && (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-xs font-medium text-muted transition hover:text-primary"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            <span>{t('common:ui.more')}</span>
          </button>
        )}
      </nav>
    </div>
  );
};

export default DashboardLayout;
