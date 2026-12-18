# Cargozents System Architecture

This architecture reflects the actual modules present in this repository (`Cargozents-webs-main`).

```mermaid
flowchart LR
  subgraph Client["Frontend (React 18 + Vite + Tailwind CSS + PWA)"]
    UI["Role Dashboards\n(Buyer, Shipper, Driver, Agency, Admin)"]
    I18N["react-i18next\n(13 Languages, RTL/Indic Fonts)"]
    MAP["Leaflet / OpenStreetMap\n(NoApiKeyMap & TrackingMap)"]
    CART["Cart & Checkout\n(Razorpay Checkout.js)"]
    SOCK_C["Socket.IO Client\n(Live GPS, Chat, WebRTC)"]
  end

  subgraph Backend["Backend (Node.js + Express)"]
    API["REST API (/api/*)\nJWT + httpOnly Cookie Auth,\nRate Limiting, Helmet, CORS"]
    PRICE["Pricing & Matching\n(pricingEngine, mlPricingEngine,\nmatchingEngine)"]
    OCR["KYC & Invoices\n(Tesseract.js OCR, PDFKit)"]
    SOCK_S["Socket.IO Server\n(vehicle:<id>, fleet, shipment_<id>)"]
    PG_CFG["Postgres/PostGIS Helper\n(config/postgres.js)"]
  end

  subgraph Data["Databases & Storage"]
    MONGO[("MongoDB Atlas\n(Users, Vehicles, Products,\nOrders, Shipments, Messages)")]
    PG[("PostgreSQL / PostGIS\n(pgPool / pgQuery)")]
    FS[("Local Uploads & Private Invoices\n(backend/src/uploads, backend/private)")]
  end

  subgraph External["External Integrations (Active)"]
    OSRM["OSRM Public Routing API\n(mapsController.js)"]
    RZP["Razorpay Test/Live API\n(paymentController.js)"]
    WA["WhatsApp Web (whatsapp-web.js)\n& Nodemailer OTP/Alerts"]
    FCM["Expo Push Notifications\n(utils/push.js)"]
  end

  subgraph Planned["Planned Modules (Not Yet Integrated)"]
    P_OSRM["Dedicated Self-Hosted OSRM Routing\n(planned)"]
    P_WEATHER["Open-Meteo Weather & Delay Risk\n(planned)"]
    P_ML["ML Demand Forecasting & Backhaul Prediction\n(planned)"]
  end

  UI --> API
  MAP --> UI
  CART --> RZP
  SOCK_C <-->|WebSocket + JWT| SOCK_S

  API --> MONGO
  API --> PRICE
  API --> OCR
  API -.-> PG_CFG
  PG_CFG -.-> PG
  OCR --> FS

  API --> OSRM
  API --> RZP
  API --> WA
  API --> FCM

  PRICE -.->|planned| P_ML
  API -.->|planned| P_OSRM
  API -.->|planned| P_WEATHER
```

## Implemented Components (Verified in Repo)
- **Frontend (`frontend/`)**: React 18, Vite 5, React Router v6, Tailwind CSS, `vite-plugin-pwa`, Chart.js, Leaflet (`NoApiKeyMap.jsx`, `TrackingMap.jsx`), `socket.io-client`, and `react-i18next` (`13` supported languages in `frontend/public/locales/`).
- **Backend (`backend/src/`)**: Express REST API (`server.js`), JWT + `httpOnly` cookie authentication (`middleware/auth.js`), Socket.IO real-time GPS & chat rooms (`server.js`, `controllers/driverController.js`, `controllers/chatController.js`), Tesseract.js OCR (`utils/ocrService.js`), PDFKit invoices (`utils/invoiceService.js`, `controllers/shipmentController.js`), Razorpay (`controllers/paymentController.js`), WhatsApp (`utils/whatsappClient.js`), and OSRM distance estimation (`controllers/mapsController.js`).
- **Databases**: MongoDB via Mongoose (`config/db.js`, `models/*`) as the primary store, plus PostgreSQL pool configuration (`config/postgres.js`, `utils/mapOrderRow.js`, `utils/mapProductRow.js`).
- **Planned Modules**: Dedicated OSRM routing service, Open-Meteo weather integration, and ML demand forecasting are marked as **planned** and are not yet wired into production endpoints.
