import { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';

import ProtectedRoute from './components/common/ProtectedRoute';
import DashboardRedirect from './components/common/DashboardRedirect';
import RouteFallback from './components/common/RouteFallback';
import RouteErrorBoundary from './components/common/RouteErrorBoundary';
import lazyPage from './utils/lazyPage';
import 'leaflet/dist/leaflet.css';

import DashboardLayout from './components/common/DashboardLayout';
import FlashContainer from './components/common/FlashContainer';

// Each page loads only when it is opened.
const Landing = lazyPage(() => import('./pages/Landing'));
const Login = lazyPage(() => import('./pages/Login'));
const Signup = lazyPage(() => import('./pages/Signup'));
const VerifyOtp = lazyPage(() => import('./pages/VerifyOtp'));
const ForgotPassword = lazyPage(() => import('./pages/ForgotPassword'));
const ResetPassword = lazyPage(() => import('./pages/ResetPassword'));
const BuyerDashboard = lazyPage(() => import('./pages/BuyerDashboard'));
const AdminDashboard = lazyPage(() => import('./pages/AdminDashboard'));
const PostShipment = lazyPage(() => import('./pages/PostShipment'));
const AdminShipments = lazyPage(() => import('./pages/AdminShipments'));
const AdminAssign = lazyPage(() => import('./pages/AdminAssign'));
const AdminDrivers = lazyPage(() => import('./pages/AdminDrivers'));
const About = lazyPage(() => import('./pages/About'));
const Pricing = lazyPage(() => import('./pages/Pricing'));
const Contact = lazyPage(() => import('./pages/Contact'));
const Faqs = lazyPage(() => import('./pages/Faqs'));
const Terms = lazyPage(() => import('./pages/Terms'));
const Privacy = lazyPage(() => import('./pages/Privacy'));
const HowItWorksPage = lazyPage(() => import('./pages/HowItWorksPage'));
const Industries = lazyPage(() => import('./pages/Industries'));
const AdminComplaints = lazyPage(() => import('./pages/AdminComplaints'));
const AdminReports = lazyPage(() => import('./pages/AdminReports'));
const AdminLiveMap = lazyPage(() => import('./pages/AdminLiveMap'));
const AdminPayouts = lazyPage(() => import('./pages/AdminPayouts'));
const AdminSettings = lazyPage(() => import('./pages/AdminSettings'));
const AdminUsers = lazyPage(() => import('./pages/AdminUsers'));
const AdminNotifications = lazyPage(() => import('./pages/AdminNotifications'));
const ComplaintsPage = lazyPage(() => import('./pages/ComplaintsPage'));
const Profile = lazyPage(() => import('./pages/Profile'));
const DriverDashboard = lazyPage(() => import('./pages/DriverDashboard'));
const DriverActiveTrip = lazyPage(() => import('./pages/DriverActiveTrip'));
const DriverTrips = lazyPage(() => import('./pages/DriverTrips'));
const DriverWallet = lazyPage(() => import('./pages/DriverWallet'));
const DocumentCenter = lazyPage(() => import('./pages/DocumentCenter'));
const DriverSupport = lazyPage(() => import('./pages/DriverSupport'));
const DriverSettings = lazyPage(() => import('./pages/DriverSettings'));
const DriverNotifications = lazyPage(() => import('./pages/DriverNotifications'));
const ShipperDashboard = lazyPage(() => import('./pages/ShipperDashboard'));
const ShipperShipments = lazyPage(() => import('./pages/ShipperShipments'));
const ShipperShipmentTracking = lazyPage(() => import('./pages/ShipperShipmentTracking'));
const ShipperProducts = lazyPage(() => import('./pages/ShipperProducts'));
const ShipperOrders = lazyPage(() => import('./pages/ShipperOrders'));
const ShipperBulkUpload = lazyPage(() => import('./pages/ShipperBulkUpload'));
const ShipperSubscription = lazyPage(() => import('./pages/ShipperSubscription'));
const ShipperSupport = lazyPage(() => import('./pages/ShipperSupport'));
const ShipperSettings = lazyPage(() => import('./pages/ShipperSettings'));
const ShipperNotifications = lazyPage(() => import('./pages/ShipperNotifications'));
const ShipperProfile = lazyPage(() => import('./pages/ShipperProfile'));
const AgencyDashboard = lazyPage(() => import('./pages/AgencyDashboard'));
const AgencyOverview = lazyPage(() => import('./pages/AgencyOverview'));
const AvailableTrucks = lazyPage(() => import('./pages/AvailableTrucks'));
const AgencyTrips = lazyPage(() => import('./pages/AgencyTrips'));
const Onboarding = lazyPage(() => import('./pages/Onboarding'));
const AgencySupport = lazyPage(() => import('./pages/Agency/Support'));
const AgencyDrivers = lazyPage(() => import('./pages/Agency/Drivers'));
const AgencySettings = lazyPage(() => import('./pages/Agency/Settings'));
const BuyerOrderTracking = lazyPage(() => import('./pages/BuyerOrderTracking'));
const BuyerShop = lazyPage(() => import('./pages/BuyerShop'));
const BuyerCheckout = lazyPage(() => import('./pages/BuyerCheckout'));
const BookShipment = lazyPage(() => import('./pages/buyer/BookShipment'));
const OrderDetails = lazyPage(() => import('./pages/buyer/OrderDetails'));
const PaymentHistory = lazyPage(() => import('./pages/buyer/PaymentHistory'));
const Notifications = lazyPage(() => import('./pages/buyer/Notifications'));
const SavedAddresses = lazyPage(() => import('./pages/buyer/SavedAddresses'));
const Support = lazyPage(() => import('./pages/buyer/Support'));
const Settings = lazyPage(() => import('./pages/buyer/Settings'));
const Invoices = lazyPage(() => import('./pages/buyer/Invoices'));
const AdminAIPricing = lazyPage(() => import('./pages/AdminAIPricing'));
const AdminPrebookings = lazyPage(() => import('./pages/AdminPrebookings'));
const AgencyFleetTracking = lazyPage(() => import('./pages/AgencyFleetTracking'));
const BuyerPrebooking = lazyPage(() => import('./pages/BuyerPrebooking'));
const ShipperPrebooking = lazyPage(() => import('./pages/ShipperPrebooking'));
const DriverPrebooking = lazyPage(() => import('./pages/DriverPrebooking'));
const AgencyPrebooking = lazyPage(() => import('./pages/AgencyPrebooking'));

/** A page that fails to load shows a retry instead of a blank screen. */
function PageBoundary({ children }) {
  const { pathname } = useLocation();
  return (
    <RouteErrorBoundary path={pathname}>
      <Suspense fallback={<RouteFallback />}>{children}</Suspense>
    </RouteErrorBoundary>
  );
}

function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <FlashContainer />
        <BrowserRouter>
          <PageBoundary>
          <Routes>
            {/* Public Routes */}
              <Route path="/" element={<Landing />} />
              <Route path="/about" element={<About />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/faqs" element={<Faqs />} />
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/industries" element={<Industries />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/verify-otp" element={<VerifyOtp />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route path="/dashboard" element={<DashboardRedirect />} />

              {/* Buyer Routes */}
              <Route
                path="/buyer/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['buyer']}>
                    <BuyerShop />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/prebooking"
                element={
                  <ProtectedRoute allowedRoles={['buyer']}>
                    <BuyerPrebooking />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/settings"
                element={
                  <ProtectedRoute allowedRoles={["buyer"]}>
                    <Settings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/invoices"
                element={
                  <ProtectedRoute allowedRoles={["buyer"]}>
                    <Invoices />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/support"
                element={
                  <ProtectedRoute allowedRoles={["buyer"]}>
                    <Support />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/addresses"
                element={
                    <ProtectedRoute allowedRoles={["buyer"]}>
                        <SavedAddresses />
                    </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/notifications"
                element={
                  <ProtectedRoute allowedRoles={["buyer"]}>
                    <Notifications />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/orders/:orderId"
                element={
                  <ProtectedRoute allowedRoles={["buyer"]}>
                    <OrderDetails />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/payments"
                element={
                  <ProtectedRoute allowedRoles={["buyer"]}>
                    <PaymentHistory />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/vehicle-selection"
                element={<Navigate to="/buyer/book-shipment" replace />}
              />
              <Route
                path="/buyer/orders"
                element={
                  <ProtectedRoute allowedRoles={['buyer']}>
                    <BuyerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/order-confirmation"
                element={<Navigate to="/buyer/orders" replace />}
              />
              <Route
                path="/buyer/book-shipment"
                element={
                  <ProtectedRoute allowedRoles={['buyer']}>
                    <BookShipment />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/checkout"
                element={
                  <ProtectedRoute allowedRoles={['buyer']}>
                    <BuyerCheckout />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/buyer/orders/:orderId/track"
                element={
                  <ProtectedRoute allowedRoles={['buyer']}>
                    <BuyerOrderTracking />
                  </ProtectedRoute>
                }
              />
              {/* Shipper Routes */}
              <Route
                path="/shipper/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/prebooking"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperPrebooking />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/profile"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/documents"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <DocumentCenter />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/shipments"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperShipments />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/shipments/:shipmentId/track"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperShipmentTracking />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/products"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperProducts />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/orders"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperOrders />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/bulk-upload"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperBulkUpload />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/subscription"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperSubscription />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/post-shipment"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <PostShipment />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/notifications"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperNotifications />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/support"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperSupport />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/shipper/settings"
                element={
                  <ProtectedRoute allowedRoles={['shipper']}>
                    <ShipperSettings />
                  </ProtectedRoute>
                }
              />

              {/* Driver Routes */}
              <Route
                path="/driver/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/driver/prebooking"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverPrebooking />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/driver/loads"
                element={<Navigate to="/driver/dashboard" replace />}
              />
              <Route
                path="/driver/trip/:id"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverActiveTrip />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/driver/trips"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverTrips />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/driver/wallet"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverWallet />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/driver/documents"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DocumentCenter />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/driver/notifications"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverNotifications />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/driver/support"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverSupport />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/driver/settings"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverSettings />
                  </ProtectedRoute>
                }
              /> 

              {/* Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/shipments"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminShipments />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/shipments/:id"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminAssign />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/drivers"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDrivers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/complaints"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminComplaints />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminReports />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/live-map"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminLiveMap />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminSettings />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/notifications"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminNotifications />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/ai-pricing"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminAIPricing />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/payouts"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminPayouts />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminUsers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/prebookings"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminPrebookings />
                  </ProtectedRoute>
                }
              />

              {/* Shared Routes */}
              <Route
                path="/complaints"
                element={
                  <ProtectedRoute allowedRoles={['buyer', 'shipper', 'driver', 'agency', 'admin']}>
                    <ComplaintsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute>
                    <Onboarding />
                  </ProtectedRoute>
                }
              />

              {/* UNIVERSAL PROFILE ROUTE */}
              <Route
                path="/driver/profile"
                element={
                  <ProtectedRoute allowedRoles={['buyer', 'shipper', 'driver', 'agency', 'admin']}>
                    <DashboardLayout
                      title="My Profile"
                      subtitle="Manage your personal details, company settings, and account security."
                    >
                      <Profile />
                    </DashboardLayout>
                  </ProtectedRoute>
                }
              />

              {/* --- AGENCY DASHBOARD (NESTED ROUTES) --- */}
              <Route
                path="/agency"
                element={
                  <ProtectedRoute allowedRoles={['agency']}>
                    <AgencyDashboard />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AgencyOverview />} />
                <Route path="overview" element={<AgencyOverview />} />
                <Route path="dashboard" element={<AgencyOverview />} />
                <Route path="trips" element={<AgencyTrips />} />
                <Route path="fleet" element={<AvailableTrucks />} />
                <Route path="fleet/map" element={<AgencyFleetTracking />} />
                <Route path="drivers" element={<AgencyDrivers />} />
                <Route path="prebooking" element={<AgencyPrebooking />} />

                {/* Old addresses, kept so saved links still work. */}
                <Route path="orders-received" element={<Navigate to="/agency/trips" replace />} />
                <Route path="available-trucks" element={<Navigate to="/agency/fleet" replace />} />
                <Route path="manage-fleet" element={<Navigate to="/agency/fleet" replace />} />
                <Route path="truck-tracking" element={<Navigate to="/agency/fleet/map" replace />} />
                <Route path="fleet-locations" element={<Navigate to="/agency/fleet/map" replace />} />
                <Route path="support" element={<AgencySupport />} />
                <Route path="settings" element={<AgencySettings />} />
              </Route>

              {/* Fallback Missing Page Handling */}
              <Route
                path="*"
                element={
                  <div className="min-h-[100dvh] flex flex-col items-center justify-center p-8 text-center bg-bg-primary text-text-primary">
                    <p className="text-sm font-semibold uppercase tracking-widest text-emerald-500 mb-2">404</p>
                    <h1 className="text-3xl font-bold mb-3">Page not found</h1>
                    <p className="text-sm opacity-75 max-w-md mb-6">
                      The page you are looking for does not exist or has been moved.
                    </p>
                    <a
                      href="/"
                      className="px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-semibold transition-colors"
                    >
                      Back to Home
                    </a>
                  </div>
                }
              />
            </Routes>
          </PageBoundary>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
  );
}

export default App;