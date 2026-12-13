# Cargozents Web Frontend — Mobile & Tablet Responsive Audit (`MOBILE_AUDIT.md`)

Audit target: `frontend/` (React + Vite + Tailwind CSS)  
Target breakpoints: **Mobile** `<640px` (`320px`, `375px`, `414px`) · **Tablet** `640px–1023px` (`768px`) · **Desktop** `>=1024px` (`1024px`, `1440px`, pixel-identical to current design).

---

## 1. Global & PWA Foundation

| Item | Current Issue at 320px–1023px | Status |
| :--- | :--- | :--- |
| `frontend/index.html` | Missing `viewport-fit=cover`, `theme-color`, Apple PWA meta tags, and `<link rel="manifest">`. | [x] |
| `frontend/src/styles/index.css` | Uses `100vh` (cuts off behind mobile browser chrome), lacks `env(safe-area-inset-*)` utilities, lacks `overflow-x: clip`/`hidden` guard, lacks minimum 44x44px touch target & 16px mobile input font-size rules, lacks responsive Leaflet zoom control sizing (`>=44px` on touch). | [x] |
| `frontend/src/main.jsx` | Suspense fallback uses `h-screen` instead of `min-h-[100dvh]`; needs PWA service worker registration (`virtual:pwa-register`). | [x] |
| `frontend/vite.config.js` & `public/` | Missing `vite-plugin-pwa`, `manifest.webmanifest`, and 192x192 / 512x512 app icons; API calls (`/api/*`) need `NetworkFirst` runtime caching. | [x] |

---

## 2. Shared Layouts, Navigation & Common Components

| Component | Current Issue at 320px–1023px | Status |
| :--- | :--- | :--- |
| `components/common/DashboardLayout.jsx` | Sidebar uses `hidden md:block` with **no mobile/tablet hamburger drawer or mobile bottom tab bar**; header overflows horizontally on 375px (`user.name · role`, `ThemeToggle`, `NotificationDropdown`, `Logout` all in one unwrapping row); `h-screen`/`min-h-screen` instead of `100dvh`; `md:block` squeezes 768px tablet content; lacks safe-area padding & mobile bottom-bar clearance; detail pages lack back button support. | [x] |
| `components/landing/Navbar.jsx` | Nav links (`hidden md:flex`) and Language button (`hidden md:flex`) completely disappear below 768px with **no mobile menu drawer**; on 320px/375px, Logo + ThemeToggle + Log In + Sign Up crowd/overflow the row. | [x] |
| `components/common/AuthLayout.jsx` | `min-h-screen` instead of `min-h-[100dvh]`; fixed `py-12` and `text-3xl` can feel cramped on 320px; needs safe-area padding. | [x] |
| `components/marketing/MarketingLayout.jsx` | `min-h-screen` -> `min-h-[100dvh]`; `pt-32` too tall on mobile (`pt-24 sm:pt-32`). | [x] |
| `components/common/FormInput.jsx` | Uses `text-sm` (14px) which triggers iOS Safari auto-zoom on focus; password toggle button is `< 44x44px` touch target. | [x] |
| `components/common/FormSelect.jsx` | Uses `text-sm` (14px) triggering iOS Safari zoom; needs `text-base sm:text-sm` and min `44px` height on mobile. | [x] |
| `components/common/FormTextarea.jsx` | Uses `text-sm` (14px) triggering iOS Safari zoom; needs `text-base sm:text-sm`. | [x] |
| `components/common/GoogleAddressInput.jsx` | Input lacks explicit `text-base sm:text-sm` (triggers iOS zoom); suggestion dropdown items are compact for touch (`py-2` -> `py-3 sm:py-2`). | [x] |
| `components/common/GeoPointFields.jsx` | Header `USE MY LOCATION` + `PICK ON MAP` can collide with label on 320px (`flex-wrap gap-2` needed); `grid-cols-2` for Lat/Lng is tight on 320px (`grid-cols-1 sm:grid-cols-2`). | [x] |
| `components/common/AdvancedDataGrid.jsx` | Desktop `<table>` only — on 375px requires horizontal scroll with no stacked card view or sticky first column; `px-6 py-4` cells waste horizontal space on mobile. | [x] |
| `components/common/TrackingMap.jsx` | Fixed `h-[400px]` / `min-h-[400px]`, no responsive `h-[55dvh] sm:h-[400px]` (or `60dvh`), doesn't listen to window `resize` / `orientationchange` to call `map.invalidateSize()`, small default Leaflet zoom controls. | [x] |
| `components/common/MapView.jsx` | Fixed `height` prop (e.g. `400px`), doesn't call `map.invalidateSize()` on `resize` / `orientationchange` or `ResizeObserver`, small zoom controls on mobile. | [x] |
| `components/common/NoApiKeyMap.jsx` | Doesn't explicitly listen to `orientationchange` alongside `ResizeObserver`, small Leaflet zoom controls on mobile. | [x] |
| `components/common/DriverTripMap.jsx` | Uses `TrackingMap`; needs mobile-friendly height & spacing. | [x] |
| `components/common/TripRouteMap.jsx` | Uses `TrackingMap`; needs mobile-friendly height & spacing. | [x] |
| `components/common/AddTruckModal.jsx` | Centered modal with `grid-cols-2` & `grid-cols-3` upload slots that squash on 375px; not a full-screen/bottom sheet on mobile (`<640px`); file inputs lack camera/gallery mobile hint (`accept="image/*"`). | [x] |
| `components/common/ProductModal.jsx` | Centered modal with `grid-cols-2` & `grid-cols-3` (`Price/Stock/Weight`) that squash on 375px; not a full-screen/bottom sheet on mobile; cancel/save buttons small on mobile. | [x] |
| `components/common/ReviewModal.jsx` | Centered modal without bottom-sheet behavior on mobile; textarea uses `text-sm` (14px -> iOS zoom). | [x] |
| `components/common/WebRTCCallModal.jsx` | Fixed `w-80` overflows 320px (`w-[calc(100vw-2rem)] max-w-xs`), needs bottom-sheet / safe padding. | [x] |
| `components/common/LanguageModal.jsx` | Centered modal without bottom-sheet adaptation on `<640px`, close button `<44px` height, `max-h-[85dvh] overflow-y-auto` missing for short viewports. | [x] |
| `components/common/LanguageSelector.jsx` | Modal lacks `max-h-[85dvh] overflow-y-auto` & bottom-sheet mobile layout. | [x] |
| `components/common/FloatingCartBar.jsx` | Uses `md:pl-64` (misaligned when tablet uses drawer and overlaps mobile bottom tab bar at `bottom-0`); needs `bottom-16 lg:bottom-0 lg:pl-64` + safe-area bottom offset. | [x] |
| `components/common/LoadCard.jsx` | Top row `flex items-start justify-between` with `shrink-0` button group (`Mark picked up`, `Route & GPS`, `Chat`) overflows 375px horizontally; tap targets `<44px`. | [x] |
| `components/common/LiveLocationToggle.jsx` | `flex items-center justify-between` can squeeze status text + button on 320px (`flex-col sm:flex-row` needed); tap target `<44px`. | [x] |
| `components/common/MatchesPanel.jsx` | Candidate row `flex items-center justify-between` with long badges + Assign button squeezes/overflows 375px (`flex-col sm:flex-row`). | [x] |
| `components/common/PrebookingAvailability.jsx` | Match row `flex items-center justify-between` squeezes on 375px (`flex-col sm:flex-row`). | [x] |
| `components/common/AIPricePredictor.jsx` | Header `flex items-center justify-between` & price/range row `flex items-end gap-2` can wrap awkwardly on 320px (`flex-wrap`). | [x] |
| `components/common/ProductCard.jsx` | ADD / `- +` stepper buttons are `<44px` touch targets on mobile. | [x] |
| `components/chat/ChatPanel.jsx` | Fixed `w-80` + `right-4` (336px) overflows 320px; input uses `text-sm` (iOS zoom); bottom-anchored panel can collide with mobile bottom tab bar. | [x] |
| `components/chat/ShipmentChatWidget.jsx` | Fixed `w-[350px]` + `right-6` (374px) overflows 320px & touches edge on 375px; input `text-sm` (iOS zoom); floating toggle button overlaps mobile bottom tab bar (`bottom-20 lg:bottom-6`). | [x] |
| `components/dashboard/NotificationDropdown.jsx` | Fixed `w-80` anchored `right-0` can overflow left edge of 320px/375px screen; trigger button is `36x36px` (`<44px` on mobile). | [x] |
| `components/dashboard/AnalyticsChart.jsx` | Chart container & axis ticks work, but legend & Y-axis margins can clip on 320px; needs responsive height/padding. | [x] |
| `components/dashboard/RevenueTrendChart.jsx` | `margin={{ left: -20 }}` can clip Y-axis currency labels on narrow 320px/375px screens. | [x] |
| `components/dashboard/StatusDoughnutChart.jsx` | `legend.position: 'right'` crushes doughnut to tiny circle on 375px; must move legend to `'bottom'` below `640px`. | [x] |
| `components/dashboard/TopShippersBarChart.jsx` | `barSize={40}` + `margin={{ left: -20 }}` + horizontal tick labels can clip/overlap on 375px. | [x] |
| `components/dashboard/DriverLeaderboard.jsx` | Fixed `h-[350px]` ok, `px` & `text-sm` fine, needs `min-w-0` / `truncate` on driver name so rating/trips don't overflow on 320px. | [x] |
| `components/complaints/ComplaintForm.jsx` | Inputs use `text-sm` (iOS zoom); submit button needs full-width sticky/prominent touch target on mobile. | [x] |
| `components/complaints/AdminComplaintsPanel.jsx` | Header `flex items-start justify-between` with status `<select>` (`text-[11px]`) squeezes on 320px and triggers iOS zoom. | [x] |

---

## 3. Public & Auth Pages

| Page | Current Issue at 320px–1023px | Status |
| :--- | :--- | :--- |
| `pages/Landing.jsx` + `Hero.jsx`, `ProblemSection.jsx`, `HowItWorks.jsx`, `RolesSection.jsx`, `CtaSection.jsx`, `RouteDiagram.jsx` | `Hero` `min-h-[90vh]` -> `min-h-[90dvh]`, buttons should stretch comfortably & meet 44px touch targets; `ProblemSection` `p-8` tight on 320px; `HowItWorks` oversized background number `text-[90px] -left-6` risks horizontal clip; `CtaSection` `text-4xl` + `mr-3` word spans fine, `blur` orbs safely clipped by `overflow-hidden`; `Footer` nav links need wrap/gap for 320px; `RouteDiagram` needs `invalidateSize` on resize. | [x] |
| `pages/About.jsx`, `Pricing.jsx`, `Contact.jsx`, `Faqs.jsx`, `HowItWorksPage.jsx`, `Industries.jsx`, `Terms.jsx`, `Privacy.jsx` | `Contact.jsx` textarea uses `text-sm` (iOS zoom); `Faqs.jsx` toggle row needs min `44px` touch target; `Pricing.jsx` stacks nicely via `md:grid-cols-3`, minor mobile padding adjustments. | [x] |
| `pages/Login.jsx` | Inherits `FormInput` (needs `16px` mobile input) & `AuthLayout` (`100dvh`); submit & links need `>=44px` touch height. | [x] |
| `pages/Signup.jsx` | `grid-cols-4` role selector squeezes `SHIPPER`/`AGENCY` at 320px–375px (`grid-cols-2 sm:grid-cols-4` needed); `grid-cols-2` agency address fields tight at 320px (`grid-cols-1 sm:grid-cols-2`); `<select>` uses `text-sm` (iOS zoom). | [x] |
| `pages/VerifyOtp.jsx` | OTP input `tracking-[0.5em] text-2xl` can overflow or clip 6th digit on 320px (`tracking-[0.3em] sm:tracking-[0.5em]`); resend button `<44px` height. | [x] |
| `pages/ForgotPassword.jsx` & `pages/ResetPassword.jsx` | Uses `FormInput` & `AuthLayout`; needs `44px` touch targets on links/buttons and `16px` mobile input font-size. | [x] |
| `pages/Onboarding.jsx` | `grid-cols-3` City/State/Pincode and `grid-cols-2` driver license/ID proof & buyer fields squash on 320px–375px (`grid-cols-1 sm:grid-cols-*`); `<select>` uses `text-sm` (iOS zoom); photo upload should support mobile camera/gallery cleanly. | [x] |

---

## 4. Buyer Pages (Role: `buyer`)

| Page / Component | Current Issue at 320px–1023px | Status |
| :--- | :--- | :--- |
| `pages/BuyerShop.jsx` | Search input uses `text-sm` (iOS zoom); category chips `<44px` touch height; `pb-28` needs extra bottom padding when `FloatingCartBar` + mobile bottom nav are both visible. | [x] |
| `pages/BuyerDashboard.jsx` (`/buyer/orders`) | Action pills (`Details`, `Track`, `Rate shipper`, `Reorder`) are `py-1 text-[11px]` (`<44px` touch targets) and can crowd narrow cards; price + actions row needs `flex-wrap gap-2`. | [x] |
| `pages/BuyerCheckout.jsx` | 4-step indicator labels (`CART`, `ADDRESS`, `PAYMENT`, `CONFIRM`) crowd/overflow 320px–375px; cart item row (`name` + `- +` + `₹price`) squeezes on 320px; promo input `text-sm` (iOS zoom); `USE MY LOCATION` / step nav buttons `<44px` height; Razorpay mobile checkout works when script loaded + full viewport. | [x] |
| `pages/BuyerOrderTracking.jsx` | Uses `TrackingMap` (fixed `400px`, no `resize` invalidateSize, small zoom controls); **map is currently below status banner** — on mobile needs map on top + stacked/collapsible shipment details panel below; broken `setShowChat` / `ChatPanel` reference vs imported `ShipmentChatWidget` needs safe cleanup without altering routes/logic; needs prominent mobile back button. | [x] |
| `pages/BuyerPrebooking.jsx` | Info banner & candidate cards fine, minor padding/typography scaling & `min-w-0` wrapping for long addresses. | [x] |
| `pages/buyer/BookShipment.jsx` + `components/buyer/*` | `BookingStepper` has 5 wide steps with `mx-4` + `h-12 w-12` that **overflow 375px horizontally**; right-hand summary panel uses `max-h-[calc(100vh-4rem)]` (`100dvh` needed, sticky only on `lg:`); `GoodsInformation`, `DeliveryContact`, `ShipmentOptions` inputs use default browser `<16px` font-size and `type="text"` instead of `tel`; `UploadDocuments` needs mobile-friendly camera/gallery (`accept="image/*,application/pdf"`) + separate camera capture option; `VehicleRecommendation` header `flex items-center justify-between` crowds on 320px; `ShipmentRouteMap` fixed `400px` without `invalidateSize` on resize. | [x] |
| `pages/buyer/VehicleSelection.jsx` | Continue button sits at bottom of long scroll; needs sticky mobile CTA and responsive padding. | [x] |
| `pages/buyer/OrderConfirmation.jsx` | `px-8 py-6` / `p-8` large on 320px; action buttons need full-width stacking on `<640px`. | [x] |
| `pages/buyer/OrderDetails.jsx` | Detail page lacks a back button when order loads; `flex justify-between` rows collide when pickup/delivery addresses are long (`flex-col sm:flex-row gap-1 sm:gap-4` needed); `RazorpayButton` works cleanly if full-width + `>=44px`. | [x] |
| `pages/buyer/PaymentHistory.jsx` | 7-column `<table>` forces horizontal scroll on mobile; needs stacked mobile card view (`md:hidden`) + sticky/scrollable table on tablet/desktop (`hidden md:block`); search input `text-sm` (iOS zoom). | [x] |
| `pages/buyer/Invoices.jsx` | 6-column `<table>` with **no `overflow-x-auto` and no mobile card view** — directly breaks 375px width! Needs mobile stacked cards + `overflow-x-auto` table. | [x] |
| `pages/buyer/Notifications.jsx` | Search input lacks `text-base sm:text-sm` (iOS zoom); `Mark All as Read` & cards need responsive padding. | [x] |
| `pages/buyer/SavedAddresses.jsx` | Add/Edit modal is centered box (`rounded-xl`) instead of bottom/full-screen sheet on mobile; action buttons `<44px` height on mobile. | [x] |
| `pages/buyer/Support.jsx` | Form inputs/selects/textarea use `text-sm` (iOS zoom); card padding `p-8` tight on 320px; success modal needs bottom-sheet / safe padding. | [x] |
| `pages/buyer/Settings.jsx` | `<select>` uses `text-sm` (iOS zoom); toggle rows need `gap-4` so descriptions don't collide with switch; save button full-width on mobile. | [x] |
| `pages/buyer/BuyerProfile.jsx` & `MyOrders.jsx` | `BuyerProfile` inputs lack `text-base sm:text-sm` (`16px` mobile) & `type="tel"` on phone; `MyOrders` inputs lack `16px` mobile font-size & `p-6` tight on 320px. | [x] |

---

## 5. Shipper Pages (Role: `shipper`)

| Page | Current Issue at 320px–1023px | Status |
| :--- | :--- | :--- |
| `pages/ShipperDashboard.jsx` | Search inputs use `text-xs` (12px -> triggers iOS zoom); quick actions & header links `<44px` touch target; `StatusDoughnutChart` crushes on 375px because legend is on right. | [x] |
| `pages/ShipperProducts.jsx` | 7-column `<table>` has **no `overflow-x-auto` and no mobile card layout** — overflows 375px! Filter/search/sort bar & stock `−/+` (`h-5 w-5` = 20px!) buttons are way below 44px touch targets; inputs use `text-sm`. | [x] |
| `pages/ShipperShipments.jsx` | 7-column `<table>` has **no `overflow-x-auto` and no mobile card layout** — overflows 375px! Search/select inputs use `text-xs` (iOS zoom); action buttons `<44px`. | [x] |
| `pages/ShipperOrders.jsx` | 7-column `<table>` with expandable sub-rows has **no `overflow-x-auto` and no mobile card layout** — overflows 375px! Search/select use `text-xs` (iOS zoom). | [x] |
| `pages/PostShipment.jsx` | `Remove Stop` absolute button (`top-4 right-4`) overlaps `GeoPointFields` header buttons on 375px; submit button isn't sticky on mobile; `MapView` needs mobile height & resize handling; inputs need `16px` on mobile. | [x] |
| `pages/ShipperBulkUpload.jsx` | Results badges & file input stack fine, needs `p-4 sm:p-6` and `text-base sm:text-sm` + full-width mobile submit button. | [x] |
| `pages/ShipperSubscription.jsx` | Current plan banner `flex items-center justify-between` crowds on 320px (`flex-col sm:flex-row`); Razorpay checkout verified for mobile browsers. | [x] |
| `pages/ShipperPrebooking.jsx` | Minor spacing/typography scaling for 320px–375px. | [x] |
| `pages/ShipperShipmentTracking.jsx` | Needs mobile tracking layout (map on top in `55dvh`, stacked/collapsible details & timeline below, back button, `ShipmentChatWidget` cleared from bottom nav); status timeline `flex justify-between` wraps on 320px. | [x] |
| `pages/ShipperProfile.jsx` | Standalone page without `DashboardLayout` back navigation; `.profile-tabs-nav` overflows horizontally without `overflow-x-auto`; `.profile-stats-grid` with `min-width: 110px` x 3 overflows 375px; `.form-grid` `minmax(220px, 1fr)` & `.form-group input` `14px` trigger iOS zoom. | [x] |
| `pages/ShipperNotifications.jsx` | Notification card header (`title` + `ACTION REQUIRED` + `time`) crowds on 320px (`flex-wrap`). | [x] |
| `pages/ShipperSupport.jsx` | Inputs/selects/textarea `text-sm` (iOS zoom); `p-8` tight on 320px; modal bottom-sheet adaptation on mobile. | [x] |
| `pages/ShipperSettings.jsx` | `<select>` uses `text-sm` (iOS zoom); toggle rows need `gap-4`; save button full-width on mobile. | [x] |

---

## 6. Driver Pages (Role: `driver`)

| Page | Current Issue at 320px–1023px | Status |
| :--- | :--- | :--- |
| `pages/DriverDashboard.jsx` | **`grid-cols-4` on stat cards** crushes 4 cards to ~70px each on 375px (`grid-cols-2 md:grid-cols-4` needed); availability banner `flex items-center justify-between` squeezes on 320px (`flex-col sm:flex-row`). | [x] |
| `pages/DriverLoads.jsx` | Availability banner squeezes on 320px (`flex-col sm:flex-row`); uses `LoadCard` (overflows 375px); `ShipmentChatWidget` collides with mobile bottom nav. | [x] |
| `pages/DriverTrips.jsx` | Trip row action controls (`StarRating` + status + `View route`) wrap awkwardly on 375px; `TripRouteMap` needs mobile height & resize `invalidateSize`. | [x] |
| `pages/DriverWallet.jsx` | Stat grid `sm:grid-cols-3` fine; transaction row `flex-wrap` works, minor touch/spacing polish. | [x] |
| `pages/DocumentCenter.jsx` | `grid-cols-2` for Capacity/Volume tight on 320px (`grid-cols-1 sm:grid-cols-2`); file upload needs explicit mobile **Camera Capture** (`accept="image/*" capture="environment"`) alongside gallery/PDF picker for OCR scanning; document row actions (`Verify via Parivahan` + status) collide on 375px; DOB inline form (`flex gap-2`) overflows 320px (`flex-col sm:flex-row`). | [x] |
| `pages/DriverPrebooking.jsx` | Empty-return banner & prebooked cards need `flex-col sm:flex-row` and full-width mobile CTA button (`>=44px`). | [x] |
| `pages/DriverNotifications.jsx` | Card header wraps tightly on 320px; `Mark as read` needs `44px` touch height on mobile. | [x] |
| `pages/DriverSupport.jsx` | Inputs/selects/textarea `text-sm` (iOS zoom); `p-8` tight on 320px; modal bottom-sheet on mobile. | [x] |
| `pages/DriverSettings.jsx` | `<select>` uses `text-sm` (iOS zoom); toggle rows need `gap-4`; save button full-width on mobile. | [x] |

---

## 7. Agency Pages (Role: `agency`)

| Page | Current Issue at 320px–1023px | Status |
| :--- | :--- | :--- |
| `pages/AgencyDashboard.jsx` | Wraps nested routes in `DashboardLayout`; inherits all `DashboardLayout` mobile navigation fixes. | [x] |
| `pages/AgencyOverview.jsx` | `grid-cols-2 md:grid-cols-3` leaves 3rd stat card half-width on mobile; Fleet Performance `h-[350px]` with `<table>` needs mobile card view + flexible height on mobile; Order Status Tracking `<table>` needs mobile card view; `DriverLeaderboard` needs `min-w-0 truncate`. | [x] |
| `pages/AgencyOrders.jsx` | Double padding `p-6` inside `DashboardLayout`; 6-column `<table>` has **no `overflow-x-auto` and no mobile card view** — breaks 375px! Truck Assignment & Timeline modals should be bottom sheets on `<640px`. | [x] |
| `pages/AgencyPrebooking.jsx` | Pre-booking candidate & idle vehicle rows (`flex items-center justify-between`) squeeze on 375px (`flex-col sm:flex-row`). | [x] |
| `pages/AvailableTrucks.jsx` | Double padding `p-6` inside `DashboardLayout`; card action buttons `<44px` touch target; uses `AddTruckModal` & `MapView`. | [x] |
| `pages/TruckTracking.jsx` | Double padding `p-6`; on mobile (`<768px`), shipment list appears ABOVE the map (`flex-col md:flex-row`), whereas mobile live tracking needs **map on top, shipment list/details panel below**; `TrackingMap` needs responsive `55dvh` height + resize `invalidateSize`. | [x] |
| `pages/AgencyFleetTracking.jsx` | Vehicle row `flex items-center justify-between` squeezes on 375px (`flex-col sm:flex-row`); location-picker modal needs bottom/full-screen sheet on `<640px` + responsive `MapView`. | [x] |
| `pages/Agency/Drivers.jsx` | Double padding `p-6`; Onboard Driver modal needs bottom-sheet on `<640px`; phone search input uses `text-sm` (iOS zoom) and `flex gap-2` squeezes on 320px. | [x] |
| `pages/Agency/Support.jsx` | Double padding `p-6`; inputs/selects/textarea use `text-sm` (iOS zoom). | [x] |
| `pages/Agency/Settings.jsx` | `<select>` / `<textarea>` use `text-sm` (iOS zoom); save/submit button full-width on mobile. | [x] |

---

## 8. Admin Pages (Role: `admin`)

| Page | Current Issue at 320px–1023px | Status |
| :--- | :--- | :--- |
| `pages/AdminDashboard.jsx` | `TopShippers` chart card fixed `h-[350px]`; `StatusDoughnutChart` legend on right crushes chart on 375px; pending shipment/driver list rows (`flex items-center justify-between`) squeeze button & text on 320px (`flex-col sm:flex-row`); `Live Fleet Density` `h-96` map needs responsive `55dvh sm:h-96` + resize `invalidateSize`. | [x] |
| `pages/AdminShipments.jsx` | Pre-booking banner `flex items-center justify-between` squeezes on 375px (`flex-col sm:flex-row`); filter pills `flex gap-2` overflow 375px without `flex-wrap`; search input fixed `w-72` (`w-full sm:w-72` needed) + `text-sm`; `AdvancedDataGrid` table needs mobile card view / sticky first column. | [x] |
| `pages/AdminDrivers.jsx` | Tabs `flex gap-2` overflow 375px (`flex-wrap` needed); `SearchBox` fixed `w-64` (`w-full sm:w-64`) + `text-xs`; `DocumentRow`, `Vehicle` rows, `Driver` rows (`flex items-center justify-between`) overflow/squeeze on 375px; `BulkBar` wraps tightly; rejection input row `pl-7` squeezes on 320px. | [x] |
| `pages/AdminUsers.jsx` | Search input fixed `w-72` (`w-full sm:w-72`) + `text-sm`; user rows `flex items-center justify-between` squeeze email/phone/button on 320px–375px (`flex-col sm:flex-row`). | [x] |
| `pages/AdminComplaints.jsx` | Wraps `AdminComplaintsPanel` (needs responsive select & `16px` mobile input). | [x] |
| `pages/AdminReports.jsx` | Top shippers 3-col `<table>` & All Shipment Records 5-col `<table>` have **no `overflow-x-auto` and no mobile card view** — break 375px! Status Doughnut `legend.position: 'right'` crushes chart on 375px; `Bar` chart dual Y-axes + labels tight on 320px; search input fixed `w-64` (`w-full sm:w-64`); pagination bar needs `flex-wrap gap-2`. | [x] |
| `pages/AdminLiveMap.jsx` | Heatmap toggle + stats `ml-auto flex items-center gap-3` wraps awkwardly on 375px; map container fixed `min-h-[520px]` / `h-[520px]` (too tall/rigid on mobile -> `h-[60dvh] lg:h-[520px]` + resize `invalidateSize` + large mobile zoom controls). | [x] |
| `pages/AdminPayouts.jsx` | 6-column `<table>` has **no `overflow-x-auto` and no mobile card layout** — overflows 375px! Needs mobile stacked cards + scrollable table. | [x] |
| `pages/AdminPrebookings.jsx` | Filter tabs (`flex gap-2`) + `REFRESH` button overflow 375px (`flex-wrap` needed); candidate rows (`flex items-center justify-between`) squeeze on 375px (`flex-col sm:flex-row`). | [x] |
| `pages/AdminAIPricing.jsx` | Retrain banner & status banner stack fine; `min-w-0` / `break-words` for coefficient rows on 320px. | [x] |
| `pages/AdminNotifications.jsx` | Inputs/select/textarea use `text-sm` (iOS zoom); submit button full-width already. | [x] |
| `pages/AdminSettings.jsx` | `<select>` uses `text-sm` (iOS zoom); toggle rows need `gap-4`; save button full-width on mobile. | [x] |

---

## 9. Shared Pages

| Page | Current Issue at 320px–1023px | Status |
| :--- | :--- | :--- |
| `pages/Profile.jsx` | Inputs use `text-sm` (iOS zoom); save button full-width on mobile (`w-full sm:w-auto`). | [x] |
| `pages/ComplaintsPage.jsx` | Tab buttons `<44px` touch height on mobile. | [x] |
