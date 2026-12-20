<!-- Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C -->

# Hamraah – React frontend

**Hamraah – AI Road Companion: Rescue · Prevent · Protect.**
React app for the Hamraah roadside-assistance platform (Islamabad / Rawalpindi). It talks to the NestJS API in
[`../backend`](../backend).

> Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

## Run it

You need the backend running first (PostgreSQL on 5432, API on 4000).

```bash
# Terminal 1 – backend (http://localhost:4000/api, Swagger at /api/docs)
cd backend
npm install
npm run build
npm run start:prod        # or: npm run start:dev (watch mode)

# Terminal 2 – frontend (http://localhost:5173)
cd frontend
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
npm run dev

# Terminal 3 (Day 12, optional) – warning-light detector (http://localhost:8000)
cd ml-service
.venv\Scripts\activate     # first time: see ml-service/README.md
uvicorn app.main:app --port 8000
```

Without Terminal 3 every page works; the warning-light page then says the detector is offline (the backend needs
`ML_SERVICE_URL=http://localhost:8000` in `backend/.env`).

Demo logins (password `Demo@123` for all of them): `admin@hamraah.pk`, `ayesha@hamraah.pk` (customer),
`usman@hamraah.pk` (provider), `tariq@hamraah.pk` (partner). In development the login page shows buttons that fill
these in.

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5173 (fixed: the backend allows CORS only for this origin) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | oxlint (React hooks rules) |
| `npm test` | Day 13: the Vitest + React Testing Library tests once (`npm run test:watch` keeps them running) |
| `npm run format` | Prettier on `src/` |
| `npm run generate-pwa-assets` | Day 13: makes the PWA icons and favicons from `public/logo.svg` (`pwa-assets.config.js`) |

### Environment (`.env`, never committed)

| Variable | Example | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:4000/api` | Base URL of every REST call (axios instance) |
| `VITE_SOCKET_URL` | `http://localhost:4000` | Socket.io server for live updates |
| `VITE_SITE_URL` | `http://localhost:5173` | Day 13: public address of the site, used in the Open Graph tags of `index.html` |

Vite only exposes variables that start with `VITE_`, and everything in them ends up in the built JavaScript, so
no secret ever goes in this file.

## Folder structure

```
src/
  main.jsx               Entry: fonts, styles, Redux Provider, Router, Theme + Toast providers
  App.jsx                Restores the session (GET /auth/me), offline banner, routes
  api/                   axios instance + one service file per backend controller
    axios.js             baseURL from .env, token interceptor, refresh-on-401 with a queue
    tokenStorage.js      access + refresh token in localStorage
    errors.js            axios error -> friendly sentence / field errors
    authApi.js  serviceTypesApi.js  vehiclesApi.js  requestsApi.js  partnersApi.js  adminApi.js  socket.js
    paymentsApi.js  usersApi.js  notificationsApi.js  safetyApi.js        (Day 8)
    providerApi.js                                                         (Day 10)
    adminApi.js and partnersApi.js rewritten for the two portals             (Day 11)
    warningLightsApi.js                                                      (Day 12)
    progress.js          UI round "professional tables": the counter behind the top progress bar
  app/store.js           Redux Toolkit store
  features/              Redux slices: auth, bookings, vehicles, notifications (Day 8)
  context/               ThemeContext / ThemeProvider, ToastContext / ToastProvider, SocketContext / SocketProvider,
                         ProviderContext / ProviderProvider (Day 10: online switch, GPS, job offers),
                         PartnerContext / PartnerProvider (Day 11: the business and its approval status)
  hooks/                 useLocalStorage, useDebounce, useOnlineStatus, useGeolocation, useTheme, useToast,
                         useSocket + useSocketEvent, useSpeechRecognition (Day 8), useRequestTracking (Day 9),
                         useWatchPosition, useLocationSync, useCountdown, useProvider (Day 10), usePartner (Day 11);
                         professional tables: useListPage (+ useSelectedRow), useKeyedFetch, useUrlFilters +
                         useSearchBox (moved here from pages/admin/adminHooks.js), useFlipIndicator, useMediaQuery,
                         useNow
  routes/                AppRoutes, ProtectedRoute, RoleRoute, GuestRoute
  portals/               Day 13: CustomerPortal, ProviderPortal, PartnerPortal, AdminPortal (one lazy chunk each)
  pwa/                   Day 13: installPrompt.js (keeps the browser's install event)
  test/                  Day 13: setup.js for Vitest (jest-dom matchers, cleanup)
  layouts/               PublicLayout, AuthLayout, DashboardLayout
  components/            Reusable UI, each with its own *.module.scss
                         (Day 9: TrackingMap = the Leaflet map, LiveTracking = map + ETA side panel;
                          Day 10: CountdownRing = the 45 s SVG ring, BottomNav = the phone tab bar;
                          Day 11: BarChart + BarList (CSS charts), DocumentViewer (zoom), OverviewMap (many
                          markers), Pagination;
                          professional tables: DataTable, Drawer, RequestDrawer, RequestList, ListToolbar,
                          FilterChips, ActiveFilters, DatePresets, StatusBadge, Avatar, RelativeTime, ServiceIcon,
                          TopProgress, CommandPalette)
  pages/                 Landing (5 sections), Auth (Login, Register), dashboards (4 roles), NotFound
    customer/            Day 8: booking/ (wizard + 7 steps + voice), request/ (request page cards,
                         Day 9: DemoSimulation), Requests, RequestDetail, Vehicles, Contacts, Wallet, Profile,
                         Leaderboard; Day 12: warning-lights/ (WarningLightsPage, DetectionCanvas,
                         ResultPanel, LightGuide, ScanHistory)
    Track/               Day 8: public share-trip page (/track/:shareToken); Day 9: live map
    provider/            Day 10: ProviderShell, ApprovalGate, ApprovalStatus, Dashboard, IncomingOfferModal,
                         OnboardingWizard, DocumentSlot, WorkDetails, Jobs, Earnings, Reviews, Profile,
                         job/ (ActiveJobPage, JobActions, JobPayment, jobSteps)
    partner/             Day 11: PartnerShell, PartnerApprovalGate, PartnerStatus, Onboarding (BusinessForm,
                         BusinessDocument), Dashboard, Providers, Jobs, JobDetail, Earnings, Profile
    admin/               Day 11: Dashboard, Approvals, Users, Requests, RequestDetail, Receipts, Pricing, Sos,
                         Reviews; adminConfig.js (the list hooks moved to src/hooks/ in the tables round)
  config/                roles, sidebar navigation, service icons / landing features,
                         booking (Day 8: limits and options from the DTOs), requestStatus (Day 8),
                         providerDocuments + receipt (Day 10: upload rules that mirror the backend),
                         warningLights (Day 12: severity colours, icons, detector states, booking link),
                         listFilters (professional tables: the status chips of the request and job lists)
  utils/                 validators (mirror the backend DTOs), formatting, paymentPreference (Day 8),
                         browserNotify + invoice (Day 10), csv (Day 11: CSV export),
                         image (Day 12: turn and shrink a phone photo before upload),
                         pagination, dateRange, scrollLock, commandPalette (professional tables)
  styles/                _variables.scss (Bootstrap customisation) + main.scss
```

## How it works

### Auth and tokens

1. **Login / register** (`features/auth/authSlice.js`): thunks call `authApi`, save both tokens
   (`tokenStorage`), and put the user in Redux. The role picks the register endpoint:
   `/auth/register`, `/auth/register/provider` or `/auth/register/partner`. The body contains only that role's
   DTO fields, because the backend's ValidationPipe rejects unknown fields (`forbidNonWhitelisted`).
2. **Every request** (`api/axios.js`): the request interceptor adds `Authorization: Bearer <accessToken>`.
3. **Access token expired (401)**: the response interceptor calls `POST /auth/refresh` **once**. Other requests
   that fail at the same moment wait in a queue and are retried with the new token, so the rotating refresh token
   is never used twice. If the refresh fails, the tokens are cleared and Redux gets `sessionExpired()`. The user
   lands on `/login` with "Your session has ended".
4. **Page reload**: `App.jsx` dispatches `fetchMe()` (`GET /auth/me`). Protected pages show a loader until it
   answers (`sessionChecked`), so there is no flash of the login page.
5. **Logout**: profile dropdown → confirm modal → `POST /auth/logout` (the refresh token stops working on the
   server) → tokens cleared → slices reset → `/`.

### Routing

| URL | Guard | Page |
|---|---|---|
| `/` | – | Landing |
| `/login`, `/register` | `GuestRoute` (logged-in users go to their dashboard) | Login, Register (`?role=PROVIDER` preselects) |
| `/customer` | `ProtectedRoute` + `RoleRoute(['CUSTOMER'])` | Customer dashboard |
| `/provider` | `ProtectedRoute` + `RoleRoute(['PROVIDER'])` + (Day 10) `ApprovalGate` | Provider dashboard: online switch, today's numbers, current job |
| `/partner` | `ProtectedRoute` + `RoleRoute(['PARTNER'])` | Partner dashboard |
| `/admin` | `ProtectedRoute` + `RoleRoute(['ADMIN'])` | Admin dashboard |
| `/customer/book` | customer (Day 8) | Booking wizard (`?service=FUEL`, `?vehicle=<id>`, `?voice=1` preselect) |
| `/customer/requests` | customer (Day 8) | My requests: status filter, search, pages (`?status=&q=&page=` in the URL) |
| `/customer/requests/:id` | customer (Day 8) | One request, live |
| `/customer/vehicles`, `/contacts`, `/wallet`, `/profile`, `/leaderboard` | customer (Day 8) | Vehicles, SOS contacts, wallet, profile, top providers |
| `/track/:shareToken` | – (public, Day 8) | What a family member sees from the shared link |
| `/provider/onboarding`, `/provider/profile`, `/provider/account` | provider, any approval status (Day 10) | Onboarding wizard, services / vehicle / documents, name + phone + password |
| `/provider/jobs`, `/provider/jobs/:id` | approved provider (Day 10, `ApprovalGate`) | Jobs history (`?status=&service=&q=&page=`), one job live (also the job details + invoice) |
| `/provider/earnings`, `/provider/reviews` | approved provider (Day 10) | Earnings (`?period=today\|month`), reviews + weekly rank |
| `*` | – | 404 |

After login, `GuestRoute` sends the user back to the page they wanted, if it belongs to their role, or else to
their role's home. Pages are loaded lazily (`React.lazy`), so Leaflet (~150 kB) only downloads when the partner
form shows its map.

### Customer portal (Day 8)

* **Booking wizard** (`pages/customer/booking/`): one `useReducer` (`bookingReducer.js`) holds the 7 steps.
  Every change on steps 1-4 clears the quote, so step 5 always asks `POST /requests/quote` again with the new
  inputs; leaving the step cancels the call (`AbortController`). `validateStep()` uses the same limits as the
  backend DTOs (`config/booking.js`). "Book now" dispatches `createBooking` and opens `/customer/requests/:id`.
* **Voice booking** (`hooks/useSpeechRecognition.js`, `booking/VoicePanel.jsx`): the browser's Web Speech API
  (`ur-PK` or `en-US`) writes a live transcript into an editable box. "Fill the form" sends the text to
  `POST /ai/voice-intent` (Gemini, or keyword rules), and `APPLY_VOICE` fills service, litres, tyre problem and
  place. The user checks it before continuing. No Web Speech API (Firefox) or microphone blocked: a friendly
  message, and typing in the same box still works. *Fix round:* a clear Starting / Listening / Hearing state, the
  live words in the box, a message for every error code, and `utils/voiceIntent.js` (the backend's keyword rules,
  offline) answers when the server cannot be reached.
* **Live updates** (`context/SocketProvider.jsx`): one Socket.io connection for the whole dashboard. Its `auth`
  is a function, so every reconnect sends the newest access token; a refused handshake makes one API call (the
  axios interceptor refreshes the token) and reconnects. `useSocketEvent()` subscribes a page to one event and
  unsubscribes on unmount. The request page joins its room (`request:join`) and reloads on `request:status`,
  `payment:updated` and notifications about it. If the socket is down it polls every 15 s (10 s while searching,
  30 s while a fuel job waits for its receipt check).
* **Request page** (`pages/customer/RequestDetailPage.jsx` + `request/`): status hero and timeline (dots and
  lines are `::before` / `::after`), OTP, provider, price breakdown, share link (copy / WhatsApp), SOS, cancel
  with a reason (fee warning from ACCEPTED on), payment (the amount always comes from the server), PDF invoice
  (downloaded as a Blob with the token), 1-5 star review, and the fuel receipt OCR result
  (MATCH / MISMATCH / UNREADABLE). Day 9 replaced the map placeholder with the live map (below).
* **Notification bell** (`components/NotificationBell`): list + unread count from `GET /notifications/me`,
  new ones live from `notification:new` (polled every 30 s when offline). No pop-up when the page on screen
  already shows the change (the open request, or a wallet change on the wallet page).

**Backend change on Day 8 (small, one parameter):** `GET /api/requests/my` gained `?search=` (service name,
address, plate, make or model, `ILIKE`, max 60 characters) for the search box of "My requests". Files:
`backend/src/requests/dto/query-requests.dto.ts`, `requests.service.ts` (`paginate()`), one e2e test and one
Postman request.

**Fuel receipts:** on Day 8 only the assigned **provider** could upload the pump receipt
(`POST /requests/:id/fuel-receipt`). Day 9 lets the **customer** of the request upload it too (see below).

### Live tracking (Day 9)

* **`hooks/useRequestTracking.js`** (custom hook, used by both map pages): `useRequestTracking({ requestId,
  status })` on the request page, `useRequestTracking({ shareToken, status, onStatus })` on the share page.
  * Data in one `useReducer`: the route (`GET /requests/:id/route` or `GET /track/:token/route`), then every
    `provider:location` event moves the provider and updates distance, ETA, `nearby` and `pathIndex`.
  * Socket: the dashboard's shared socket, or on the share page its **own guest socket**
    (`createGuestSocket(shareToken)` → `io(url, { auth: { shareToken } })`), opened in an effect and closed in
    its cleanup.
  * Failures: `connection` is `live`, `connecting`, `reconnecting` (shown as the "Reconnecting…" badge) or
    `offline`. While not live it **polls** the route every 10 s; back online it loads once (events may have
    been missed). A status change reloads the route; leaving the page aborts the call (`AbortController`).
    Off the route (`pathIndex: null`) it asks for a new route, at most every 15 s.
* **`components/TrackingMap`** (react-leaflet, loaded with `React.lazy`):
  * **OpenStreetMap** tiles (free, no API key; CARTO's dark basemap was tried first, but it now shows "API KEY
    REQUIRED"). In the dark theme the same tiles turn dark with CSS filters (`invert` + `hue-rotate`) on the
    tile pane only, so the markers and the route keep their brand colours.
  * Customer pin and provider marker are `L.divIcon`s in brand colours (navy pin; royal blue → sky disc with
    the vehicle icon and a pulse ring). The marker's arrow **turns with the heading**, the short way round.
  * The provider **glides** to each new point with `requestAnimationFrame` (1.8 s; the demo sends a point
    every 2 s); `prefers-reduced-motion` turns that off. The marker is made with Leaflet directly in an effect
    and removed in the cleanup.
  * Route polyline: the part still ahead in royal blue (dashed when it is the straight-line fallback), the part
    already driven faint. **Auto-fit** around customer, provider and route; the camera follows the provider and
    zooms in as it gets closer. Dragging or zooming stops following and shows a **Recenter** button.
    A `ResizeObserver` calls `invalidateSize()` when the box changes size.
* **`components/LiveTracking`**: map + side panel. On desktop the map is on the left and a 320 px panel on the
  right; on phones the **map takes the full screen height** (`100svh` minus the top bar) and the panel goes
  below. The panel has the live **ETA and distance left** with a progress bar, the **"Provider is nearby"**
  banner (under 300 m), the provider and "updated 5 s ago". Skeletons while loading.
* **Request page**: the live map from ACCEPTED to IN_PROGRESS, the hero's ETA is the live one, the status
  timeline reloads on every `request:status`, a **toast on every status change** (socket or polling; not twice
  for the customer's own cancel) and one when the provider gets near. Copy link + WhatsApp share stay in the
  side column.
* **Demo simulation** (`request/DemoSimulation.jsx`): "Simulate the drive" / "Stop" while ACCEPTED or
  ON_THE_WAY, shown only when `GET /requests/:id/demo/simulate` says `allowed` (admins, or everyone on the
  request with `DEMO_MODE=true` in `backend/.env`).
* **Share page** (`/track/:shareToken`, no login): the same read-only live map, status, provider first name
  and vehicle type (no names, phones or prices); polls every 15 s only while the guest socket is down; a
  friendly **"Trip ended"** card for COMPLETED / CANCELLED and for an expired link (410).
* **Customer fuel receipt upload** (`request/RequestCards.jsx` → `ReceiptUpload`): on a COMPLETED fuel job
  without a receipt check (or with an UNREADABLE one), the customer picks a JPG / PNG / WEBP photo (checked
  for type and 5 MB first), sees a preview (object URL, freed in the effect cleanup) and gets the OCR result:
  **MATCH**, **MISMATCH** or **UNREADABLE**.

### Provider portal (Day 10)

* **One provider "shell" for every page** (`pages/provider/ProviderShell.jsx` → `context/ProviderProvider.jsx`):
  a layout route inside `DashboardLayout` that keeps the shared state while the rider moves between pages:
  * the **profile and approval status** (`GET /providers/me`), the **dashboard numbers** (`GET /providers/me/stats`,
    reloaded on every `request:status` event), and the **online switch** (`PATCH /providers/me/availability`;
    409 "finish your job first" becomes a toast);
  * **GPS while online**: `useWatchPosition` (`navigator.geolocation.watchPosition`, `clearWatch` in the cleanup)
    feeds `useLocationSync`, which sends at most **one point every 5 s** (throttle with a trailing send). During a
    job it goes to `PATCH /requests/:id/location` (the customer's live map and ETA), otherwise to
    `PATCH /providers/me/location`. It **pauses** while the Day 9 demo drive moves the marker;
  * **job offers**: `offer:new` arrives on the rider's own socket room; the full card comes from
    `GET /requests/offers/mine` (also after a reload or a socket drop, and every 10 s while an offer is open, to
    notice a cancelled one). The countdown deadline uses the **server's** `secondsLeft`, not the phone's clock.
* **Approval** (`ApprovalGate` = a layout route like `RoleRoute`): the work pages are hidden until an admin approves.
  A brand-new provider goes straight to the onboarding wizard; otherwise `ApprovalStatus` shows **Pending**
  (yellow `#CA8A04` badge, checklist, checks again every 30 s) or **Rejected** with the admin's reason and
  "Fix and re-submit".
* **Onboarding wizard** (`OnboardingWizard.jsx`, 5 steps with `ProgressSteps`): personal details
  (`PATCH /users/me`), services (fuel only for petrol-pump riders), vehicle type + plate + model
  (`PATCH /providers/me`), the **4 documents** (`DocumentSlot.jsx`: type and 3 MB checked first, image preview
  with an object URL, `onUploadProgress` progress bar, `POST /providers/me/documents?type=CNIC_FRONT`...), and a
  review. Every step saves before moving on. A new document re-opens a rejected application (backend rule).
* **Incoming offer** (`IncomingOfferModal.jsx`): a portal `role="alertdialog"` with the **45 s `CountdownRing`**
  (SVG `stroke-dashoffset`; blue → yellow at 15 s → red at 10 s), service, distance, ETA, the customer's area on a
  mini map (the Day 9 `TrackingMap` with a 300 m circle), the vehicle and the **earning breakdown** (customer pays
  − fuel to the pump − commission = you earn). Accept / Reject; a **409 on accept** (another provider was faster
  or the customer cancelled) closes it with a clear toast; at 0 it expires by itself. Alerts: phone vibration,
  the tab title flashes, and a **browser Notification** when the tab is hidden and permission was given.
* **Active job** (`job/ActiveJobPage.jsx`): hero + step bar + **one big button for the next step**, in the
  backend's order (`JobActions.jsx`): *On my way* (fuel: waits for the customer's fuel payment; the 409 message is
  shown) → *I have arrived* → **OTP form** (4 digits checked first; "Wrong OTP. 3 tries left." shown under the
  box; locked after 5) → *Start* → **Complete** (fuel: litres delivered, 0.5 to the litres ordered, new total
  previewed with the same sum as the server; optional receipt photo, uploaded after COMPLETED, OCR result as a
  toast) → **payment card** (`JobPayment.jsx`: "Cash received" with a confirm dialog, or "waiting for the customer
  to pay", or "Paid in full"). The **Day 9 live map** is reused (`useRequestTracking` + `LiveTracking` with
  `viewer="PROVIDER"`), with **Navigate with Google Maps** (directions in a new tab), Call, the GPS status line
  and **Simulate the drive** (`DEMO_MODE`). The page joins the request room and reloads on `request:status` /
  `payment:updated`; polling every 15 s when the socket is down. Finished jobs show the timeline, price and
  **invoice download**.
* **Jobs history** (`JobsPage.jsx`): status pills, service filter, debounced search, pages, all in the URL.
* **Earnings** (`EarningsPage.jsx`): today / 7 days / 30 days; "earned since you joined" (there are **no payouts**
  in the backend, so there is no payout history, and the page says so); the commission split as one stacked bar;
  a **pure-CSS daily bar chart** (an `<ol>` of bars, readable by screen readers); per service; latest paid jobs.
* **Reviews & rank** (`ReviewsPage.jsx`): average rating, paged reviews, this week's rank / score / badges and
  the top 5 with "You" highlighted.
* **Profile** (`ProfilePage.jsx`): approval status, services + vehicle form, the 4 documents (replace one at a
  time); name, phone and password stay on the shared account page (`/provider/account`).
* **Mobile first**: a **bottom tab bar** under 992 px (`BottomNav`, items from `config/navigation.js`), toasts
  move above it, thumb-sized buttons, skeletons and empty states on every page.

### Partner portal (Day 11)

* **Shell + context** (`pages/partner/PartnerShell.jsx` → `context/PartnerProvider.jsx`), the same idea as the
  provider shell: the business (`GET /partners/me`) is loaded **once** for every partner page. `setBusiness()`
  takes the answer of a save or an upload, so no second request is needed. When a 30 s check finds the admin's
  decision, a toast says so on whichever page is open.
* **Approval gate** (`PartnerApprovalGate.jsx`): dashboard, providers, jobs and earnings open only when the
  business is APPROVED. Otherwise `PartnerStatus.jsx` shows **Pending** (yellow `#CA8A04` badge, checklist, checks
  again every 30 s while the tab is visible) or **Rejected** with the admin's reason. A business without a
  document goes straight to onboarding.
* **Onboarding** (`OnboardingPage.jsx`, 5 steps; every step saves and sends only the fields that changed):
  business details → **location on a map** (the Day 7 `LocationPicker`) → **services** (`BusinessForm.jsx`: a pump
  must offer fuel, a workshop cannot, the same rule as the backend) → **document upload** (`BusinessDocument.jsx`:
  type and size checked first, preview, progress bar) → the status screen. A rejected business starts on the
  document step: uploading a corrected document **re-submits** it.
* **Dashboard**: active providers, jobs today, team earnings today, team rating, running jobs, recent jobs and the
  Day 6 **weather banner** for the business's location.
* **My providers**: riders and mechanics with status, online/offline, rating and jobs; filter pills; remove a
  provider (confirm dialog). There is **no backend route to add or link a provider**: a provider picks the business
  when registering. The page says this and shows the sign-up address.
* **Jobs**: status pills, service filter (shown only when the business offers more than one service), date range,
  debounced search and pages, all in the URL. **Job detail** is read only: timeline, provider, the customer's
  name (no phone), price, the receipt check result and the **invoice download**.
* **Earnings**: today / 7 / 30 days, the money split (fuel to the pump, riders' share, Hamraah commission), a
  per-day **stacked bar chart** (the shared `BarChart`, same approach as Day 10) and a per-provider table.
* **Business profile**: details, map point and services; Save stays disabled until something changes.
  Partners get no live socket events, so running jobs are checked again every 30 s.

### Admin portal (Day 11)

Desktop first (wide tables, a list next to a detail panel), folding to one column on a phone. Every list keeps
its filters **in the URL** (`useUrlFilters`), so a reload, the Back button or a shared link keeps them.
`useKeyedFetch` (now `hooks/useKeyedFetch.js`) saves each answer **with its key** and aborts the older call, so a
slow answer never replaces a newer list. The previous rows stay on screen, dimmed, while the next page loads.

* **Overview** (`DashboardPage.jsx`): 8 KPI cards (users, active requests, completed today, open SOS, revenue
  and commission over 30 days, pending approvals, providers online), each a link to its page. Charts: requests per
  day for the last 7 days (stacked completed / open / cancelled), service mix and top providers. A **live map**
  shows open requests, providers' live points and open SOS alerts. It is live: `request:status` reaches the
  `admins` room and reloads once per burst (800 ms debounce), `provider:location` moves the markers, and `sos:new`
  shows a toast. A 30 s poll runs while the tab is visible, and the page leaves the request rooms when it closes.
* **Approvals**: Businesses / Providers tabs, status pills, the application next to the list, a **document
  viewer** (`components/DocumentViewer`: image zoom 100-300 %, a PDF in a frame, open in a new tab), Approve /
  Reject or "Revoke approval" with a confirm dialog. Rejecting needs a reason of at least 3 characters.
* **Users**: role pills, debounced search, details, **block / unblock** (confirm; blocking also logs the user
  out), **Export CSV**.
* **Requests**: search, status, service, from / to dates, a Today button and **Export CSV**. **Request detail**:
  the booking facts, price, receipt summary, the **offers sent** (round, provider, distance, answer), a map,
  the **status timeline** and "who did what". **Cancel request** asks for a reason and shows only while the backend
  allows a cancel. It is meant for stuck requests: no fee for the customer, and wallet money goes back. The page
  follows `request:status` live.
* **Fuel receipts**: Needs review (UNREADABLE) / Mismatch / Match, with counts. Each receipt shows the photo
  (click to zoom), litres and amount read vs. expected, OCR confidence, the notes and the raw OCR text. The
  backend's receipt-check route only accepts an **UNREADABLE** receipt, so only those get **Approve: it matches** /
  **Flag: it does not match** (note required; litres and amount optional). MATCH and MISMATCH are read only.
* **Pricing & settings**: fuel prices, fees, night surcharge and commission, grouped and with the server's own
  limits (`rule` from `GET /admin/settings`), plus each service's base fee and per-km rate. Only the **changed**
  fields are kept in state; the boxes show "edit ?? server value". A sticky save bar counts the changes, and
  **Review & save** opens a confirm dialog with an *old → new* list. Settings go in one call (one transaction on
  the server), then one call per changed service.
* **SOS centre**: Open / Resolved / All. New alerts arrive **live** (`sos:new`: red flash and toast; a "Live" or
  "Reconnecting…" dot; 30 s poll as a fallback). The map shows the alerts; the details give the phone (`tel:`),
  a Google Maps link and the request. **Mark resolved** takes an optional note, and the customer is notified.
* **Reviews** (stars filter, flagged providers only) and the **Leaderboard** (the customer page, reused).
* **CSV export** (`utils/csv.js`) is done in the browser: every page of the current filter (100 rows per call)
  → RFC 4180 cells, with a guard against spreadsheet formulas (`=`, `+`, `-`, `@` get a leading `'`) → a Blob with
  a UTF-8 BOM, so Excel shows Urdu names correctly.

### Warning-light detector (Day 12)

`/customer/warning-lights` (sidebar **Warning lights**, dashboard quick action **Warning light**). The customer
photographs the dashboard; Hamraah marks every warning light on the photo, says how urgent it is and what to do,
and offers the right service in one click. The photo goes React → NestJS → the Python ML service (`ml-service/`,
YOLOv8 as ONNX) and the answer comes back the same way.

* **Detector state first.** The page asks `GET /warning-lights/status` before showing the upload box. READY →
  "Detector ready" pill and scanning. MODEL_NOT_TRAINED → a blue banner "The detector is still being trained";
  UNAVAILABLE → a grey banner "The detector is offline right now". Both have **Check again**, and the guide and the
  history still work, so the page is useful before the model exists. A 503 in the middle of a scan re-checks
  the state, so the banner appears without a reload.
* **Take or upload a photo.** Two hidden file inputs: **Take photo** has `capture="environment"` (a phone opens
  the back camera), **Upload photo** opens the gallery; a desktop can also **drag and drop**. Tips under the box:
  ignition on, no glare, fill the frame.
* **Prepared in the browser** (`utils/image.js`): `createImageBitmap(file, { imageOrientation: 'from-image' })`
  applies the EXIF rotation, and a big photo is drawn on a `<canvas>` at most 1600 px wide and sent as JPEG
  (a 12-megapixel phone photo becomes a few hundred KB, far below the 5 MB limit; HEIC becomes JPEG). A small JPG /
  PNG / WEBP is sent as it is.
* **Scan.** It starts by itself after choosing (only when the detector is READY): an upload progress bar and a
  sweeping scan line over the photo. Every scan gets a number in a ref (`scanId`), so an answer that arrives after
  a newer photo was chosen is ignored.
* **Boxes on the photo** (`DetectionCanvas.jsx`): a `<canvas>` lies exactly over the `<img>`. The server gives
  boxes in the photo's **real** pixels; the canvas scales them by *shown size / real size* and by
  `devicePixelRatio` (sharp on phones), redraws on resize (`ResizeObserver`), and moves a label below or inside
  its box when it would cover another label. Box colour = severity. Hovering or focusing a card highlights its box
  and fades the others.
* **Result cards** (`ResultPanel.jsx`): a summary in the colour of the worst light (**red** `#DC2626` STOP_NOW
  "Stop safely as soon as you can", **yellow** `#CA8A04` with navy text SERVICE_SOON "Drive carefully and get it
  checked soon", **blue** `#0EA5E9` INFO "Nothing urgent"; never orange), the short explanation (tagged *Google
  Gemini* or *Hamraah rules*), then one card per light, worst first: icon, name, severity pill, confidence,
  meaning and the "what to do" steps.
* **Book this service** opens the booking wizard with the suggested service in the URL
  (`/customer/book?service=MECHANIC&from=warning-lights&problem=OVERHEATING&notes=...`). `detailsFromUrl()` in
  `bookingReducer.js` reads only the values the wizard accepts (a known problem, tyre problem or battery service;
  notes 5-500 characters), the `PRESELECT` action fills them in, and a note says "Filled in from your
  warning-light scan" with a link back. The customer still checks everything and presses Book.
* **Light guide** (`LightGuide.jsx`): the 13 lights from the backend's JSON as open/close cards, each with its own
  Book button. **Scan history** (`ScanHistory.jsx`): 5 per page, refreshed after each scan.
* Phone: the result column moves under the photo and scrolls into view after a scan; no sideways scroll at 390 px.

### PWA, performance and accessibility (Day 13)

No new page and no new backend route: Day 13 made the whole app faster, installable, safer to use with a keyboard
or a screen reader, and tested.

* **PWA** (`vite.config.js`, `vite-plugin-pwa`): a web app manifest (name Hamraah, navy `#0B1F3A` theme, icons made
  from `public/logo.svg`) and a Workbox service worker. It **precaches** the built JS, CSS, fonts and icons; pages
  and `GET /api/service-types` are **network-first** (online = always the newest, offline = the last copy); a page
  never visited before shows `public/offline.html`. `components/PwaPrompts` turns the service worker's events into
  toasts: "Ready to work offline" and a sticky **"New version available – Refresh"** (the page is never reloaded
  without asking, so no half-typed form is lost). **Install app** (`InstallAppButton`, `pwa/installPrompt.js`,
  `hooks/useInstallPrompt.js`) appears only when the browser offers installation (`beforeinstallprompt`, read with
  `useSyncExternalStore`). The service worker exists only in the production build (`npm run build` + `preview`).
* **Code splitting per portal** (`portals/*Portal.jsx`): `AppRoutes.jsx` loads each portal with `React.lazy()`, so
  a landing-page visitor downloads none of the dashboards, and a provider never downloads the admin pages. While a
  portal loads, `DashboardSkeleton` shows the shape of the dashboard (no jump when it arrives). The Leaflet maps
  and the admin charts stay lazy inside their pages.
* **Fonts** (`styles/_fonts.scss`, `preloadFonts()` in `vite.config.js`): only the Latin subset of Inter and
  Bootstrap Icons, `font-display: swap`, and `<link rel="preload">` for the two fonts every page needs.
* **Errors and states**: `ErrorBoundary` (a class component: `getDerivedStateFromError`) around every route in `App.jsx` (shows the 500 page) and around the page inside `DashboardLayout` (the sidebar keeps working), so a
  bug shows a friendly card with **Try again** instead of a white screen; `StatusPage` for the 404 page and the
  new 500 page (`pages/ServerError`); every list has its loading skeleton, empty state and error state.
* **Titles and link previews**: `hooks/useDocumentTitle.js` gives every page its own tab title ("My requests ·
  Hamraah"); `index.html` has the description, theme colour, Open Graph and Twitter tags, `og-image.png`, the
  favicon set and `robots.txt`.
* **Accessibility**: a **Skip to content** link on every page (`App.jsx`); one `<main>` landmark per page; visible
  focus rings; the phone sidebar drawer moves focus to **Close menu** when it opens, closes with **Escape**, gives
  focus back to the menu button and is taken out of the Tab order when closed (`visibility: hidden`); the menu
  button says `aria-expanded`; icon buttons have labels; scrollable tables can be reached with the keyboard.
  Colours meet **WCAG AA (4.5:1)** in light and dark mode: a darker muted grey (`$gray-550`), `--hm-success-text`
  and `--hm-primary-strong` for small coloured text, navy text on the yellow and sky pills, and Bootstrap's
  outline buttons re-coloured for dark mode. Links inside sentences are underlined.
* **Responsive fixes**: the landing rows use `g-3 g-lg-5` (a 3 rem gutter made a 360 px phone scroll sideways);
  the admin Requests filters sit in a row again (Bootstrap's `.card` made them a column).

### UI animations

One motion system for all four portals and the landing page. Almost everything is **pure CSS** (transitions,
`@keyframes`, pseudo-elements); React only adds or removes a class. Only `transform` and `opacity` are animated,
because the browser can move those on the GPU without measuring or repainting the page again.

* **Shared classes** (`styles/_motion.scss`, imported once in `main.scss`): timing tokens (`--hm-ease-out`,
  `--hm-ease-spring`, `--hm-duration` 300 ms, `--hm-stagger-step` 70 ms), the shared keyframes (`hm-fade-up`,
  `hm-scale-in`, `hm-slide-in-right`, `hm-route-in`, `hm-ping`, `hm-float`, …) and these classes:

  | Class | What it does | Used on |
  |---|---|---|
  | `.hm-card-hover` | lifts the card (`translateY(-8px) scale(1.02)`, 300 ms), a royal blue → sky border **runs around the edge** (a `conic-gradient` on `::before`, cut to a 2 px ring with `mask`, its angle animated through `@property --hm-border-angle`), a soft blue glow (`::after`, only its opacity changes), the `.hm-card-icon` bounces | services, features, how-it-works, every KPI `StatCard`, quick links, active request / current job, vehicles, contacts, providers, ratings, leaderboard, admin SOS, booking choices |
  | `.hm-card-row` | the same border, but the row **slides 4 px right** instead of lifting (a lift would cover the row above) | request and job rows, admin live list, approval and receipt queues |
  | `.hm-reveal` / `.hm-stagger` | hidden until `.is-visible`, then fade up; in a stagger grid each child waits 70 ms more (a Sass `@for` loop writes the `nth-child` delays) | sections and card grids on every page |
  | `.hm-tabs` / `.hm-tab` | one underline that slides to the active tab (`--hm-tab-index`) | admin Approvals |
  | `.hm-ping` | a ring that grows and fades (`hm-ping`) | active timeline step |
  | `.hm-btn-spinner` | the spinner pops into a busy button | `LoadingButton` |

  The lifted state is one Sass `@mixin`, used for `:hover` (only on devices that really hover:
  `@media (hover: hover) and (pointer: fine)`), `:active` (a tap on a phone), `:focus-visible` (keyboard) and
  `:has(:focus-visible)` (a card with a focused button inside), so mouse, touch and keyboard users get the same
  feedback and a phone never keeps a "stuck" hover.
* **Scroll reveal** (`hooks/useInView.js`, `components/Reveal`): an `IntersectionObserver` tells us when an
  element enters the screen (no scroll listener, no measuring), then `<Reveal>` adds `is-visible`. It is
  watched only once. The observer is started from a **callback ref**, which returns its own cleanup (React 19),
  so React never renders the page twice just to remember the element (see the checks below: this mattered).
* **Route transition** (`components/PageTransition`, in `DashboardLayout` and `PublicLayout`): on a new path the
  page fades in and moves up 12 px (`hm-route-in`). The CSS class is restarted in `useLayoutEffect` (remove,
  read `offsetWidth`, add) instead of giving the page a new `key`, so the portal's state (the provider's online
  switch, job offers) is kept. The first load is not animated.
* **Landing hero** (`pages/Landing/sections/Hero.*`): three soft lights drift slowly (18-26 s, `alternate`) as a
  moving gradient background; four soft shapes float (`hm-float`); the chip, headline, lines and buttons fade
  up one after the other; the facts **count up** to 15 km, 45 s and 24/7 (`hooks/useCountUp.js` with
  `requestAnimationFrame` and an ease-out curve, `components/CountUp`). The final number is in the page all the
  time (invisible, it keeps the width and is what a screen reader reads); the counting copy is `aria-hidden`.
* **Micro-interactions**: every button (`.btn`, not link buttons) gets a light **shine** that sweeps across on hover (`::before`) and
  presses to `scale(0.97)`; skeletons shimmer with a blue-tinted band; toasts slide in from the right with a
  small spring; modals (`Modal`, `ConfirmModal`, the provider's job offer) scale in; the **sidebar** has one
  highlight that slides to the current page (`hooks/useSlidingIndicator.js` measures `offsetTop` and writes CSS
  variables, the CSS moves a `::before` with the `translate` property); the booking **Details** tabs and the admin tabs slide
  their pill / underline; the **active timeline step** pulses (`.hm-ping`); the provider's **map marker** sends
  out two rings; the big **SOS button** breathes and sends two ripple rings; the **dark mode** switch
  cross-fades the whole page with the View Transitions API (`document.startViewTransition` + `flushSync` in
  `ThemeProvider`), and just switches in browsers without it.
* **Reduced motion**: with *Reduce motion* turned on in the phone or computer settings
  (`prefers-reduced-motion: reduce`), `_motion.scss` shows every revealed element at once, switches off the
  lift, the running border, the pings and the shine, the count-up shows the final number at once
  (`hooks/useReducedMotion.js`, `useSyncExternalStore` over `matchMedia`), and the theme switch skips the
  cross-fade. The global rule in `main.scss` also shortens every other animation to almost nothing.
* **CSS Modules + shared keyframes**: CSS Modules rename keyframes too, so a module refers to the shared ones as
  `animation: global(hm-scale-in) …` (e.g. `Modal.module.scss`, `Toasts.module.scss`).

### Logo + sidebar animations

The second animation round, with the same rules: mostly pure CSS, only `transform` and `opacity` are animated
(plus the separate `translate` and `scale` properties, which the GPU moves just like `transform`), and *Reduce
motion* switches it all off.

* **Logo** (`components/BrandLogo`: sidebar, landing navbar, login/register, footer, error pages):
  * the **"H" mark** has a soft glowing ring behind it that pulses slowly (`.markWrap::before`, a blurred
    `box-shadow`; only its opacity and scale change, `ring-pulse` 3.2 s);
  * a **light band sweeps** across the mark every 4.5 s (`.shine` with the shared `hm-sweep` keyframe: the band
    crosses in the first 22 % of the cycle and waits off-screen for the rest);
  * on **hover** (or keyboard focus) the mark tilts in 3D and grows:
    `perspective(220px) rotateX(12deg) rotateY(-18deg) scale(1.08)`;
  * the **wordmark** is one `<span>` per letter with `--i` = its index and `animation-delay:
    calc(0.15s + var(--i) * 45ms)`, so the letters appear one by one. The letters are `aria-hidden`; a screen
    reader reads the link's `aria-label` "Hamraah home", not "H a m r a a h";
  * the **blue dot** drops in after the letters, then bounces gently every 2.8 s;
  * `<BrandLogo road />` (landing navbar, login and register): a dashed **road line** moves under the logo
    (`.hm-road`: the dashes are a `repeating-linear-gradient` on `::before`, one dash + gap wider than the road;
    it moves exactly one dash + gap to the left and starts again, so the loop is invisible; `mask-image` fades
    both ends).
* **Loading screens: the logo draws itself.** `pathLength="1"` makes every SVG line "1 long", so
  `stroke-dasharray: 1` with `stroke-dashoffset` going 1 → 0 draws any line: first the frame, then the H; the
  navy square fades in and the white dot pops (`.hm-logo-draw` in `_motion.scss`).
  * **Start-up screen** (`#hm-boot` in `index.html`, outside React, so it is there before any JavaScript has
    loaded): if loading takes more than 1 s (`--hm-boot-wait`, a slow phone network), the mark fades in, draws
    itself and the road moves. `App.jsx` calls `hideBootScreen()` (`utils/bootScreen.js`) after React's first
    paint: `.is-done` fades the screen out, the app is already underneath, and the element is removed after
    600 ms. On a fast load React is ready first, so no loader flashes for a split second (see the checks for
    why this also kept Lighthouse at 90+).
  * `PageLoader` (lazy pages, the session check) and `DashboardSkeleton` use the same drawing as a React
    component, `components/BrandLogo/LogoDraw.jsx` (`useId()` gives every copy its own gradient id).
* **Sidebar** (`components/Sidebar`, all four portals):
  * **On load** the sidebar slides in from the left (`sidebar-in`) and the menu items fade-slide in one after
    another (a Sass `@for` loop writes the delays, 45 ms apart). A navy layer behind it (`.shell::before` in
    `DashboardLayout.module.scss`) stops a white flash while it slides.
  * **Active item:** a glowing blue pill and the left accent bar **slide** to the clicked item, no jump.
    `useSlidingIndicator` measures the active link's `offsetTop` and writes `--hm-indicator-y`; the CSS moves
    the pill with the `translate` property (0.45 s, spring curve). On every move the hook switches
    `data-indicator-move` between `a` and `b`, which restarts the `bar-stretch` keyframes, so the bar stretches
    while it travels (`scale: 1 1.9`). `translate` and `scale` are separate properties, so the move and the
    stretch run together without overwriting each other's `transform`.
  * **Hover** (only on devices that really hover): the item moves 4 px right, a glow fades in (`::before`
    opacity), a light band sweeps across (`::after`) and the icon wiggles (`icon-wiggle`).
  * **Collapse / expand** (the **Collapse** button at the bottom, desktop only, remembered in `localStorage`
    by `hooks/useSidebarCollapsed.js`). Animating `width` would lay out the whole page on every frame, so the
    sidebar moves 184 px left (`translateX`) while its content moves 184 px right: the icons stay where they
    are and the visible edge goes 264 → 80 px. Labels, the word mark, the badge text and the help text fade
    out; the wide pill cross-fades into an icon-sized pill (`--hm-wide` inside an opacity `calc()`). The page
    follows with **FLIP**: its margin changes once (264 → 80 px), and a CSS animation starts it from where it
    was (`translateX(184px)` → 0, `page-follow-left` / `page-follow-right`), so it glides along.
    `.shell { overflow-x: clip }` hides the moving part; unlike `overflow: hidden` it does not create a scroll
    box, so the sticky top bar keeps working. Collapsed links show a `title` tooltip; the button has
    `aria-expanded` and `aria-controls`.
  * **Phone:** the sidebar is a drawer that slides over the page, the backdrop is navy with
    `backdrop-filter: blur(4px)`, and the items stagger in when it opens.
  * The **workspace badge** ("ADMIN WORKSPACE", …) shimmers (the same `hm-sweep` band). The **"Stuck in danger?
    Call 1122"** card: the shield pulses (`shield-beat` and an `hm-ping` ring) and the border glows
    (`border-glow`, an opacity animation on a `::after` layer, so no `box-shadow` is repainted).
* **Top bar:**
  * **Notification bell:** every new live notification (Socket.IO) adds 1 to a counter that is the icon's React
    `key`. A new key makes React mount a new `<i>`, so the `hm-wiggle` keyframe plays again. The unread badge's
    `key` is its number, so it pops in (`hm-pop`) every time it changes.
  * The **notifications and profile menus** scale and fade out of their top-right corner (`hm-menu-in`).
  * **Dark-mode toggle:** the moon and the sun rotate in from opposite sides (`moon-in` / `sun-in`: from ∓200°
    and 30 % size).
* **Dashboard header card** ("Platform overview" on `/admin`, the greeting card on the other portals,
  `.banner` in `Dashboard.module.scss`): a slow moving gradient (`::before`, a large layer of soft lights that
  drifts for 18 s) with floating dots (`::after`, 7 s); the **Live** dot sends out a ring (`hm-ping`); the
  **Refresh** icon spins while loading (`.hm-spin`; admin and partner dashboards, partner providers; the button
  gets `aria-busy`). **Every KPI number counts up:** `StatCard` passes its value through `parseCountable()`,
  which reads e.g. "PKR 17,507.57" as prefix "PKR ", number 17507.57, 2 decimals, with thousands commas, and
  `<CountUp>` animates it. `useCountUp` now writes the text straight into the element through a ref
  (`textContent`) instead of a `setState` on every frame, and after a refresh it counts from the old value to
  the new one.

### 3D icons + 3D logo

The flat icons that carry meaning are now **3D icons**; the "H" mark is a **3D badge**. Theme colours stay (navy,
royal blue, sky), no orange-heavy icons.

* **Where the icons come from:** [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji), the
  "3D" style, **MIT licence** (credit + licence text in `src/assets/icons3d/README.md`). Only the 51 icons we use
  were downloaded and turned into **128 × 128 WebP** (≈ 3 KB each, 156 KB together). Orange-heavy or hard-to-see
  ones (bolt, gold lock, money bag, clipboard, warning triangle, black silhouettes, delivery truck) were left out.
* **`<Icon3D name size alt float eager />`** (`components/Icon3D/Icon3D.jsx`):
  * the `<img>` has `width` / `height` = `size`, so the space is kept before the file arrives: **no layout
    shift**;
  * `alt=""` + `aria-hidden` by default (decorative: the text next to it says what it is); `loading="lazy"`
    except in the sidebar (`eager`);
  * `icons3d.js` finds the files with Vite's `import.meta.glob(…, { eager: true, query: '?no-inline' })`
    (`?no-inline`: small files would otherwise become base64 text inside the JavaScript);
  * `FROM_BOOTSTRAP` maps old Bootstrap names (`bi-people-fill` → `users`), so `EmptyState` and the sidebar menu
    work with their existing data; `<Icon3DOrBootstrap>` falls back to the Bootstrap icon when there is no 3D one.
  * **Tiny UI icons stay Bootstrap Icons:** close, arrows, chevrons, input icons, buttons.
* **Used in:** the KPI cards of all four portals (users, active requests, completed, SOS, revenue, commission,
  pending approvals, providers online, earnings, rating …), the five services (fuel pump, wheel, battery, wrench,
  tow truck) on the landing page, in the booking wizard, the customer dashboard, the partner form and the
  register page; the sidebar menu (all portals); empty states; the landing features (warning-light detector,
  voice booking, weather alerts, and the new **Live tracking** and **Top providers** cards) and "How it works";
  notifications (one icon per type); the step icons of the booking wizard, provider onboarding and partner
  onboarding (`ProgressSteps`: done steps get a ✓ badge, future steps are grey, only the current one floats).
* **The 3D look is CSS** (`.hm-icon3d` in `styles/_motion.scss`):
  * a **soft shadow** under the icon (`::after`, an ellipse with a `radial-gradient`);
  * a **gentle float** (3.6 s up and down with the `translate` property; the shadow gets smaller and lighter when
    the icon is up). Every icon starts at a different point of the cycle (a negative `animation-delay` from its
    name), so a row of cards does not bob in step. The float only runs **while the icon is on screen**: one
    shared IntersectionObserver sets `data-hm-in-view` (see the checks for why);
  * **tilt + scale when the card is hovered**: the `hm-lifted` mixin sets `--hm-icon3d-tilt` to
    `perspective(240px) rotateX(12deg) rotateY(-18deg) scale(1.14)`. The float uses `translate` and the tilt uses
    `transform`, two different properties, so both work at the same time;
  * dark theme: a darker shadow. *Reduce motion*: no float, no tilt.
* **3D logo** (`components/BrandLogo/LogoMark.jsx`, one SVG used by `BrandLogo` and `LogoDraw`): layered like a
  badge — a darker **side** 4 units lower (the depth), the **face** with a radial light from the top left, a
  **sheen**, a sky **bevel rim**, the **H** with its own shadow, gradient (navy → royal blue → sky) and highlight,
  and a pearl **dot**. All in vector, so it is sharp at 16 px and at 512 px. The gradient ids come from `useId()`,
  so many logos on one page do not clash. The animations of the last round stay: the start-up screen and
  `LogoDraw` still draw the rim and the H (`hm-draw-frame`, `hm-draw-h`), the side and face fade in
  (`hm-draw-fill`), the shadows come last (`hm-draw-shade`, new) and the dot pops.
* **Favicon + PWA icons** from the new logo: `public/favicon.svg` and `public/logo.svg` are the same 3D mark, and
  `npm run generate-pwa-assets` made `favicon.ico`, `pwa-64/192/512`, `maskable-icon-512x512.png` and
  `apple-touch-icon-180x180.png` from `logo.svg`. The service worker now also precaches `.webp` files, so the
  icons work offline.

### 3D charts

The bar charts are **3D isometric columns** and the horizontal bars are **glossy 3D tubes**. No chart library: it
is still HTML lists + CSS, so a screen reader reads every bar. Colours: Completed green `#16A34A`, Still open
royal blue `#2563EB`, Cancelled slate `#64748B` (no orange).

* **`<BarChart>`** (`components/BarChart/BarChart.jsx` + `BarChart.module.scss`), used by the admin's
  "Requests per day", the provider's and the partner's "Day by day" earnings:
  * **Three faces per column:** the **front** is the stacked parts (`flex-grow` = the count, a horizontal
    gradient lights it from the left); every part has a **side face** (`::after`, `skewY(-45deg)`, a darker
    shade of its own colour) and the top part a **top face** (`::before`, `skewX(-45deg)`, a lighter shade). So a
    stacked bar keeps its colours on every face. The depth is one variable, `--d` (8 px, 4 px for a month of 30
    bars, less on a phone).
  * **3D floor + back wall:** a grid floor tilted with `perspective(420px) rotateX(48deg)` and a back wall with
    lines every 25 %; each column has a soft **floor shadow** (a `radial-gradient` ellipse).
  * **Grows one by one:** each bar's height is `--p` (its share of the biggest bar) and it grows from the floor
    with `scale: 1 0 → 1`, delayed by `--i` × 70 ms (`--i` = its number). The animation waits (`paused`) until
    the chart is on the screen (`useInView`).
  * **Hover / keyboard focus:** the bar lifts (`translate: 0 -6px`), glows (`drop-shadow` + `brightness`), its
    floor shadow shrinks, the other bars dim (`:has()`), and a **tooltip** shows the date and every series,
    zeros included, e.g. *Thursday, 17 December — Completed 6, Still open 1, Cancelled 1 (8 booked)*. The two
    bars at each end move their tooltip inwards (`data-edge`), so it stays inside the card.
  * **Keyboard:** the chart is one tab stop; the arrow keys, Home and End move between the bars (a "roving
    tabindex": only one bar has `tabIndex=0`). The visually hidden text of each bar is what a screen reader
    reads; the drawing and the tooltip are `aria-hidden`.
* **Glossy tubes** (`styles/_charts3d.scss`, global, so every page can use them): `.hm-tube` is the groove
  (inset shadows = depth), `.hm-tube-fill` the liquid (a vertical gloss gradient, a white stripe on top as
  `::after`, a glow). It fills from the left (`scale: 0 1 → 1`), one row after another (`--i` × 90 ms), once
  the list is on the screen. The colour comes from `--hm-tube-color`. `.hm-tube-group` holds several fills in
  one tube (the earnings split).
  * Used for the admin's **service mix** (now with the **3D service icons**) and **top providers**, the
    customer **leaderboard** scores, the provider's **reviews** score bars, the provider's commission split, the
    partner's "Where the money goes" split; Bootstrap `.progress` bars (booking wizard, onboarding, trip
    progress) get the same glossy look; striped upload bars keep their stripes.
* **Responsive:** a 30-day chart gets thinner bars and a label on every 5th day; on a phone the depth is smaller;
  no sideways scroll at 390 px.
* **Reduce motion:** no grow, no fill, no lift: the bars and tubes are drawn at their full size at once.
* **Demo data:** the seed now spreads ~77 jobs over the last 30 days (see the backend README, *Demo data for the
  viva*), so every day of the week has a different bar.

### Professional tables, drawers, live statuses, command palette

The nine list pages work and look the same way, like a SaaS app: the admin's **Requests**, **Users**, **Approvals**,
**Reviews**, **Fuel receipts** and **SOS centre**, the customer's **My requests**, the provider's **My jobs** and
the partner's **Jobs**. Same design system (blue / cyan / navy, green for done, yellow for warnings, no orange), and
all motion is `transform` / `opacity`.

* **One table** (`components/DataTable/`). The columns are data: `{ key, label, render, sort, align, hideBelow,
  card, grow }`.
  * **Sticky header** under the 64 px top bar. Its frame uses `overflow: clip`, not `hidden`, because `hidden` would
    stop `position: sticky` from working.
  * **Sortable columns:** a button in the `<th>`, an arrow that turns, `aria-sort`, and the new order is read out.
  * **Widths:** the first column takes the free width, and long text ends in "…" (`width: 40%; max-width: 0`). So
    Price and Created always stay visible at 1366 px.
  * **The row is the target:** a click anywhere that is not a link or button opens the row. The first cell holds a
    real link, so the keyboard, middle-click and "open in new tab" still work.
  * **Rows:** hover glow, a left accent bar, and the selected row stays marked.
  * **Loading:** shimmer skeleton rows with the height of a real row, so nothing jumps. On a page change the old
    rows stay, dimmed, and the shimmer fades in only after 180 ms, so a quick answer never flickers.
  * **Empty state:** an icon, a sentence and **Clear filters**.
  * **Phones (< 768 px):** the same data as cards, with a "Sort by" select and an order button.
* **A drawer instead of a new page** (`components/Drawer/`). A row opens a panel from the right over a blurred
  backdrop. It shows the details, the people (initials avatar + call button), the status timeline, a mini map and
  the actions.
  * **URL:** the panel's address is `?id=…`. It is **pushed**, so Back closes it, and a shared link opens it
    straight away.
  * **Closing:** Esc, × or the backdrop. Esc gives way to a dialog opened on top (the cancel confirm).
  * **Focus:** it moves into the panel, Tab stays inside, and it returns to the row when the panel closes.
  * **Scrolling:** the page behind does not scroll. `utils/scrollLock.js` counts the locks, so a modal over the
    drawer works.
  * **Request drawer** (`components/RequestDrawer/`), with actions per role: admin (full page, cancel with a
    reason, invoice, copy link), provider (open job, Google Maps directions, invoice), customer (track live,
    invoice), partner (open job, invoice).
  * **The other drawers** are built from `DrawerSection`, `DrawerFacts` and `DrawerPerson`: Users (block /
    unblock), Approvals (documents, approve / reject), Reviews, Fuel receipts (zoomable receipt, "It matches" /
    "It does not match") and SOS (map, call, mark resolved).
* **Live statuses** (`components/StatusBadge/`).
  * **Badges:** every badge has a status dot. **Searching** sends out a pulse ring and **On the way** has a dot
    that drives along the badge. A status that changes while you watch pops in with its new colour (`key={status}`
    remounts it).
  * **Live updates:** they come from Socket.io (`request:status`, which now also reaches the partner owner's room).
    The list then refreshes **silently** (`refresh()`: no skeleton, no progress bar, 500 ms debounce).
  * **New rows:** rows that were not there before slide in at the top with a short blue flash (`data-fresh`).
* **Filters** (`FilterChips`, `ActiveFilters`, `DatePresets`, `ListToolbar`).
  * **Status chips** with **live counts** from the server (`counts` in every page of results), and a blue pill
    that slides to the chosen chip (FLIP, `hooks/useFlipIndicator.js`).
  * **Active filters** as removable chips, plus **Clear all**.
  * **Dates:** **Today / 7 days / 30 days** presets (Pakistan dates), and a search box with a clear button.
  * **Everything is in the URL** (`?status=&q=&from=&to=&page=&limit=&sort=&order=&id=`), so a reload, Back or a
    shared link keeps it.
* **Rows:** initials avatars (`components/Avatar/`, colour from the name), 3D service icons
  (`components/ServiceIcon/`), and relative time such as "4 hours ago", with the exact time in a tooltip and in
  `<time dateTime>` (`components/RelativeTime/`). One shared 30 s clock (`hooks/useNow.js`) updates them, not one
  timer per row.
* **Pagination** (`components/Pagination/`): "Showing 1–20 of 74 requests" (a live region), page numbers with "…",
  a sliding current-page square, and a page size of 10 / 20 / 50 that is remembered (`localStorage`).
* **One hook per list page** (`hooks/useListPage.js`): the URL filters, sort, page size, the keyed fetch, the
  fresh rows and the row shown in the drawer (`useSelectedRow`, which also fetches a deep-linked row that is not on
  this page). `components/RequestList/` is **one page for four roles**.
* **Whole app:**
  * **Top progress bar** (`components/TopProgress/`, `api/progress.js`): a thin bar on route changes and on data
    loads you asked for, meaning a GET within 2 s of a click, a key press or Back. Polls and socket refreshes never
    show it.
  * **Ctrl+K / ⌘K command palette** (`components/CommandPalette/`, also the "Search…" button in the top bar). It
    finds the pages of your role and the theme switch, and searches requests live (every role) and users (admin).
    Use the arrow keys and Enter; Esc closes it. It is its own lazy chunk, preloaded after 4 s.
* **Reduced motion:** no pulse and no driving dot, no row slide or flash (a still tint instead), no sliding pills,
  and the drawer appears without sliding. No information is lost.

### Backend routes used on Day 7

| Method | Route | Where |
|---|---|---|
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/register`, `/register/provider`, `/register/partner` | Register |
| POST | `/api/auth/refresh` | axios interceptor (`requestNewTokens`) |
| POST | `/api/auth/logout` | Profile dropdown |
| GET | `/api/auth/me` | Session restore on reload |
| GET | `/api/service-types` | Landing services, provider register |
| GET | `/api/partners` | Provider register (approved pumps / workshops) |
| GET | `/api/vehicles/my` | Customer dashboard (vehicles slice) |
| GET | `/api/requests/my` | Customer dashboard (bookings slice) |
| GET | `/api/admin/stats` | Admin dashboard |

### Backend routes used on Day 8

| Method | Route | Where |
|---|---|---|
| GET / POST / PATCH / DELETE | `/api/vehicles/my`, `/api/vehicles`, `/api/vehicles/:id`, `GET /api/vehicle-specs` | Vehicles page, wizard step 1 |
| GET / POST / PATCH / DELETE | `/api/users/me/emergency-contacts` (+ `/:id`) | SOS contacts page |
| GET / PATCH | `/api/users/me`, `PATCH /api/users/me/password` | Profile page |
| GET | `/api/service-types`, `/api/partners?type=WORKSHOP` | Wizard steps 2 and 3 (towing drop-off) |
| POST | `/api/requests/quote`, `/api/requests` | Wizard steps 5 and 7 |
| GET | `/api/requests/my?status=&search=&page=&limit=`, `/api/requests/:id`, `/api/requests/:id/history` | Requests, request page, dashboard |
| POST | `/api/requests/:id/cancel`, `/api/requests/:id/retry`, `/api/requests/:id/review` | Request page |
| GET | `/api/requests/:id/invoice` | Request page (PDF) |
| GET | `/api/track/:shareToken` | Public track page |
| GET / POST | `/api/payments/requests/:id`, `/api/payments/requests/:id/pay` | Request page |
| GET / POST | `/api/wallet/me`, `/api/wallet/top-up` | Wallet page, dashboard, wizard step 6 |
| GET / PATCH | `/api/notifications/me`, `/api/notifications/:id/read`, `/api/notifications/me/read-all` | Notification bell |
| GET | `/api/weather/alerts?lat=&lng=` | Dashboard, wizard step 4 |
| POST | `/api/sos` | SOS button (dashboard, request page) |
| POST | `/api/ai/voice-intent` | Voice booking |
| GET | `/api/leaderboard?period=&service=`, `/api/providers/:id/reviews` | Top providers page |
| Socket.io | `request:join` / `request:leave` (sent), `request:status`, `payment:updated`, `notification:new` (received) | Request page, dashboard, bell |

### Backend routes used on Day 9

| Method | Route | Where |
|---|---|---|
| GET | `/api/requests/:id/route` | `useRequestTracking` (request page): route line, distance, ETA; polling fallback |
| GET | `/api/track/:shareToken/route` | `useRequestTracking` (share page) |
| GET / POST / DELETE | `/api/requests/:id/demo/simulate` | `DemoSimulation` (request page) |
| POST | `/api/requests/:id/fuel-receipt` | `ReceiptUpload` (customer, multipart field `receipt`) |
| Socket.io | `provider:location`, `request:status` (received; guest socket with `auth: { shareToken }` on the share page) | Both map pages |
| PATCH | `/api/requests/:id/location` | Not called by the customer app: the provider's phone (or the demo simulation) sends it |

### Backend routes used on Day 10

| Method | Route | Where |
|---|---|---|
| GET / PATCH | `/api/providers/me` | `ProviderProvider` (profile + approval), onboarding, profile page |
| POST | `/api/providers/me/documents?type=` | `DocumentSlot` (multipart field `document`, progress bar) |
| PATCH | `/api/providers/me/availability`, `/api/providers/me/location` | Online switch, GPS while online |
| GET | `/api/providers/me/stats`, `/api/providers/me/jobs` | Dashboard numbers + current job, jobs history |
| GET | `/api/requests/offers/mine` | Incoming offer card (with `earning`) |
| POST | `/api/requests/:id/accept`, `/api/requests/:id/reject` | Offer modal |
| PATCH / POST | `/api/requests/:id/status`, `/api/requests/:id/verify-otp` | Active job steps |
| PATCH / GET | `/api/requests/:id/location`, `/api/requests/:id/route`, `.../demo/simulate` | Live map on the job page (Day 9 routes) |
| POST / GET | `/api/payments/requests/:id/cash-received`, `/api/payments/requests/:id` | Payment card |
| POST | `/api/requests/:id/fuel-receipt` | Complete dialog / receipt card (OCR) |
| GET | `/api/requests/:id/invoice` | Invoice download (`utils/invoice.js`, shared with the customer page) |
| GET | `/api/providers/me/earnings`, `/api/providers/me/badges`, `/api/providers/:id/reviews`, `/api/leaderboard` | Earnings, reviews & rank |
| Socket.io | `offer:new`, `request:status`, `payment:updated`, `notification:new`, `provider:location`; `request:join` / `request:leave` | Shell (offers, stats) and job page |

**Backend changes for Day 10** (only what the portal was missing, kept small; see `backend/README.md`):
`GET /providers/me/jobs` and `GET /providers/me/stats` (new `ProviderWorkController`); `?type=` on the
document upload (4 slots in a new `documents` jsonb column, the photo must be an image); `vehicleNumber` and
`vehicleModel` on `PATCH /providers/me`; `earning` on `GET /requests/offers/mine`; `daily` and `allTime` on
`GET /providers/me/earnings`. +11 unit tests, +7 e2e tests, +10 Postman requests.

### Backend routes used on Day 11

| Method | Route | Where |
|---|---|---|
| GET / PATCH | `/api/partners/me` | `PartnerProvider`, onboarding, business profile (Day 11: any status, `services`) |
| POST | `/api/partners/me/documents` | `BusinessDocument` (field `document`, progress bar; re-submits a rejected business) |
| GET / PATCH | `/api/partners/me/providers`, `/api/partners/me/providers/:id/remove` | My providers |
| GET | `/api/partners/me/requests` (`?status=&service=&from=&to=&search=`), `/api/requests/:id`, `/api/requests/:id/history` | Partner jobs and job detail |
| GET | `/api/partners/me/earnings` (with `daily`), `/api/requests/:id/invoice` | Partner earnings, invoice |
| GET | `/api/admin/stats`, `/api/admin/dashboard`, `/api/admin/requests/live` | Admin overview |
| GET / PATCH | `/api/admin/partners`, `/api/admin/providers`, `.../:id/verify` | Approvals |
| GET / PATCH | `/api/users`, `/api/users/:id/status` | Users (block / unblock, CSV) |
| GET / POST | `/api/admin/requests`, `/api/admin/requests/:id`, `/api/admin/requests/:id/cancel` | Requests, request detail, CSV |
| PATCH | `/api/admin/requests/:id/receipt-check` | Fuel receipts |
| GET / PATCH | `/api/admin/settings`, `/api/admin/service-types`, `/api/admin/service-types/:code` | Pricing & settings |
| GET / PATCH | `/api/admin/sos`, `/api/admin/sos/:id/resolve` | SOS centre |
| GET | `/api/admin/reviews`, `/api/leaderboard` | Reviews, leaderboard |
| Socket.io | `request:status` (now also to the `admins` room), `provider:location`, `sos:new`, `sos:resolved`; `request:join` / `request:leave` | Admin overview, request detail, SOS centre |

**Backend changes for Day 11** (only what the portals were missing, kept small; see `backend/README.md`):
`GET/PATCH /admin/settings` and `GET/PATCH /admin/service-types` (with server-side limits), `GET /admin/dashboard`,
`GET /admin/requests/live`, `POST /admin/requests/:id/cancel` (no fee, not once the work has started),
`GET /admin/reviews`; `request:status` also goes to the `admins` room. For partners: the services a business
offers (a many-to-many table, with pump and workshop rules), `GET/PATCH /partners/me` in any status (onboarding),
`daily` partner earnings, and the partner's own invoice copy without the customer's contact details. One fix:
the job lists' `?service=&from=&to=` gave 400 (the Day 10 provider jobs filter); they now share `QueryJobsDto`.
+20 unit tests, +9 e2e tests, +22 Postman requests.

### Backend routes used on Day 12

| Method | Route | Where |
|---|---|---|
| GET | `/api/warning-lights/status` | Page load and **Check again** (detector READY / MODEL_NOT_TRAINED / UNAVAILABLE) |
| POST | `/api/warning-lights/scan` | After a photo is chosen (multipart field `image`, upload progress, 60 s timeout) |
| GET | `/api/warning-lights/guide` | Light guide |
| GET | `/api/warning-lights/scans?page=&limit=5` | Scan history |
| POST | `/api/requests/quote`, `/api/requests` | Booking wizard, opened by **Book this service** (Day 8 routes) |

**Backend changes for Day 12** (see `backend/README.md`): the 4 routes above in a new `WarningLightsModule`, an
`ML_SERVICE` injection token (`HttpMlService`, or a fallback that answers "detector unavailable"),
`data/warning-lights.json`, the `WarningScan` table, and a short explanation from `AI_PROVIDER` (Gemini, or the
rules). +56 unit tests, +5 e2e tests, +7 Postman requests. New program: `ml-service/` (Python FastAPI + ONNX
Runtime, 27 pytest tests) and its Colab training notebook.

### Backend routes used in the professional tables round

Every list sends `sort` + `order` (checked against a whitelist on the server: an unknown column is a **400**) and
gets `counts` back next to `data` and `meta`. The counts ignore the list's own filter (the chip filter), so the
chips keep showing every number.

| Method | Route | Used by |
|---|---|---|
| GET | `/admin/requests?status=&service=&from=&to=&receipt=&search=&sort=&order=&page=&limit=` | admin Requests and Fuel receipts, the palette's request search (`search` also finds a name or the short `#ID`) |
| GET | `/requests/my?status=&search=&from=&to=&sort=&order=` | customer My requests, the palette |
| GET | `/providers/me/jobs?status=&service=&search=&from=&to=&sort=&order=` | provider My jobs, the palette |
| GET | `/partners/me/requests?status=&service=&search=&from=&to=&sort=&order=` | partner Jobs, the palette |
| GET | `/users?role=&search=&sort=&order=` (counts per role) | admin Users, the palette's user search |
| GET | `/users/:id` (**new**, admin) | the user drawer when its row is not on the current page |
| GET | `/admin/partners`, `/admin/providers` (counts per approval status), `/admin/sos` (open / resolved), `/admin/reviews` (per star) | Approvals, SOS centre, Reviews |
| Socket | `request:status` (now also to the partner owner's room) | live badges and new rows on every list |

## Design system

* **Bootstrap 5 customised through Sass**: `styles/_variables.scss` is imported *before* Bootstrap's own
  variables. Bootstrap's are `!default`, so ours win.
  * Palette: navy `#0B1F3A`, primary royal blue `#2563EB`, accent sky `#0EA5E9`, slate neutrals, success
    `#16A34A`, danger `#DC2626` and warning `#CA8A04`, a true yellow.
  * **No orange**: it is removed from Bootstrap's colour map, and the built CSS contains no orange value.
  * Shape: Inter font, an 8px spacing scale (`p-1` = 8px … `p-7` = 96px), 16px card radius and navy-tinted
    shadows.
* **Light / dark**: `ThemeProvider` sets `<html data-bs-theme>`. Bootstrap and our CSS variables (`--hm-*` in
  `main.scss`) follow it. The choice is saved in localStorage, and an inline script in `index.html` applies it
  before React loads, so there is no white flash.
* **CSS Modules** for every component (`Name.module.scss`, class names made unique at build).
* **Glass**: hero card, auth panel, navbar and topbar use `backdrop-filter: blur()`.
* **Skeleton loaders** (`Skeleton`): shimmer made with a `::after` pseudo-element.
* **Motion** (`styles/_motion.scss`): shared timing variables, keyframes and classes (`.hm-card-hover`,
  `.hm-card-row`, `.hm-reveal`, `.hm-stagger`, `.hm-tabs`, `.hm-ping`), so every portal moves the same way. See
  [UI animations](#ui-animations).
* **Accessibility**: visible focus rings, a skip link, `aria-live` toasts, `aria-invalid` fields,
  `prefers-reduced-motion`, and WCAG AA text contrast on buttons (`$min-contrast-ratio: 4.5`).

## Course outline coverage (Day 7)

| Topic | Where to show it |
|---|---|
| Components, props, composition | `components/StatCard`, `EmptyState`, `LoadingButton`, `pages/Landing/Landing.jsx` (5 section components) |
| State (`useState`), events | `pages/Auth/Login.jsx` (controlled form), `components/ProfileDropdown` |
| Effects + cleanup (`useEffect`) | `ServicesSection.jsx` (AbortController), `AdminDashboard.jsx` (`ignore` flag), `ToastProvider` (timers) |
| `useRef`, `useMemo`, `useCallback`, `useId` | `ProfileDropdown` (outside click), `ToastProvider`, `ThemeProvider`, `ConfirmModal`, `BrandLogo` |
| Custom hooks | `hooks/useLocalStorage`, `useDebounce`, `useOnlineStatus` (`useSyncExternalStore`), `useGeolocation` (Promise) |
| Context API | `context/ThemeProvider.jsx`, `context/ToastProvider.jsx` + `useTheme` / `useToast` |
| Redux Toolkit | `app/store.js`, `features/auth/authSlice.js` (`createSlice`, `createAsyncThunk`, selectors) |
| Forms + client validation | `pages/Auth/Register.jsx`, `utils/validators.js` (same rules as the backend DTOs) |
| HTTP with axios, interceptors | `api/axios.js` (token header, refresh queue), `api/*Api.js`, `api/errors.js` |
| React Router: nested, protected, role-based routes | `routes/AppRoutes.jsx`, `ProtectedRoute`, `RoleRoute`, `GuestRoute`, `layouts/*` (`<Outlet />`) |
| Code splitting | `React.lazy` + `Suspense` in `AppRoutes.jsx` and `Register.jsx` (map) |
| Portals | `components/ConfirmModal` (`createPortal`) |
| Bootstrap 5 customised with Sass | `styles/_variables.scss`, `styles/main.scss` |
| CSS Modules | every `*.module.scss` |
| Flexbox | `layouts/DashboardLayout.module.scss`, `Sidebar.module.scss`, `AppNavbar.module.scss`, `Footer.module.scss` |
| CSS Grid | `ServicesSection.module.scss` (`auto-fit`), `Auth.module.scss` (role cards) |
| Pseudo-elements `::before` / `::after` | `HowItWorks.module.scss` (timeline dots + line, CSS counters), `Hero.module.scss` (grid, steps), `Skeleton.module.scss`, `Sidebar.module.scss` (active bar) |
| CSS filters | `Hero.module.scss` (`blur()` lights, `drop-shadow()`), `ServicesSection.module.scss` (hover `saturate()` / `brightness()`), `LocationPicker.module.scss` (dark map: `invert()` + `hue-rotate()`), `backdrop-filter` glass |
| CSS variables, light / dark theme | `styles/main.scss` (`--hm-*`), `context/ThemeProvider.jsx` |
| Responsive design | Bootstrap grid + media queries: navbar menu, sidebar drawer, stacked forms (checked at 390px, 768px, 1440px) |
| Maps | `components/LocationPicker` (react-leaflet) |

## Course outline coverage (Day 8)

| Topic | Where to show it |
|---|---|
| `useReducer` for complex state | `pages/customer/booking/bookingReducer.js` (7-step wizard, one action per change) |
| Controlled forms + validation | `VehicleFormModal.jsx`, `ContactsPage.jsx`, `ProfilePage.jsx`, `WalletPage.jsx`, wizard `validateStep()`; rules in `utils/validators.js` / `config/booking.js` |
| Redux Toolkit thunks, `.unwrap()`, abort | `features/bookings/bookingsSlice.js` (create, cancel, retry, live `bookingStatusReceived`), `vehiclesSlice.js`, `notificationsSlice.js` |
| Effects with cleanup | `AbortController` in `RequestsPage`, `RequestDetailPage`, `ProvidersStep`, `WeatherAlerts`; socket listeners in `useSocketEvent`; timers for polling |
| Custom hooks | `useSpeechRecognition` (Web Speech API), `useSocket` / `useSocketEvent`, `useDebounce` (search), `useGeolocation`, `useLocalStorage` |
| Context API | `context/SocketProvider.jsx` (one live connection for the dashboard) |
| "Adjust state when a prop changes" | `VehicleFormModal.jsx` (fills the form during render when it opens, no effect) |
| Real-time with Socket.io | `api/socket.js`, `SocketProvider.jsx`, `RequestDetailPage.jsx`, `NotificationBell.jsx` |
| Browser APIs | Web Speech API, Geolocation, Clipboard (`ShareCard`), Blob + object URL (invoice), `navigator.permissions` |
| URL state with React Router | `RequestsPage.jsx` (`useSearchParams`: status, search, page), `LeaderboardPage.jsx`, wizard `?service=&vehicle=&voice=1` |
| Maps | `components/LocationPicker` (draggable pin, `L.divIcon`, "use my location"), towing drop-off map |
| Portals / accessible dialogs | `components/Modal`, `ConfirmModal` (focus, Escape, `aria-*`), radio-based `RatingInput` |
| Pseudo-elements | `StatusTimeline.module.scss` (dots + lines), `ProgressSteps.module.scss` (CSS counters), `Request.module.scss` (live dot, map grid) |
| CSS animations / filters | mic "listening" bars and SOS ripple (`@keyframes`), hero glow (`filter: blur()`) |
| Skeletons, empty states, toasts | `Skeleton`, `EmptyState`, `useToast` on every page |
| Responsive design | wizard nav sticky on phones, stacked cards; checked at 390px (no sideways scroll) and 1366px |

## Course outline coverage (Day 9)

| Topic | Where to show it |
|---|---|
| Custom hook combining socket + REST + state | `hooks/useRequestTracking.js` (`useReducer`, refs for the latest values, cleanup of socket, timers and calls) |
| `useReducer` | `trackingReducer` in `useRequestTracking.js` (one event changes position, distance, ETA together) |
| Effects with cleanup | guest socket `disconnect()`, `cancelAnimationFrame`, `marker.remove()`, `ResizeObserver.disconnect()`, `clearInterval`, `AbortController`, `URL.revokeObjectURL` |
| `useRef` for imperative libraries | `TrackingMap.jsx` (`ProviderMarker`: the Leaflet marker, the shown point, the arrow angle) |
| `useMemo` / `useCallback` | `TrackingMap.jsx` (route split, camera points, `fit`), `LiveTracking.jsx` |
| Real-time with Socket.io | `api/socket.js` (`createGuestSocket`), `useRequestTracking.js`, reconnect badge and polling fallback |
| Maps | `components/TrackingMap` (react-leaflet, `L.divIcon`, polylines, `fitBounds`, `useMap`, dark tiles by CSS filter) |
| Animation | `requestAnimationFrame` glide, rotating arrow (`transform: rotate`), pulse ring (`@keyframes`), `prefers-reduced-motion` |
| Code splitting | `React.lazy(() => import('../TrackingMap/TrackingMap'))` in `LiveTracking.jsx` |
| CSS Grid + media queries | `LiveTracking.module.scss` (map + 320 px panel, full-height map on phones with `100svh`) |
| Pseudo-elements | `LiveTracking.module.scss` (connection dot), `TrackingMap.module.scss` (heading triangle with borders) |
| CSS filters | `TrackingMap.module.scss` (dark map: `invert()` + `hue-rotate()` on the tile pane, `drop-shadow()` on the arrow) |
| Forms + file upload | `ReceiptUpload` in `RequestCards.jsx` (type / size check, preview, `FormData`) |
| Public route, no login | `pages/Track/TrackPage.jsx` |

## Course outline coverage (Day 10)

| Topic | Where to show it |
|---|---|
| Context API (provider + custom hook) | `context/ProviderContext.js`, `context/ProviderProvider.jsx`, `hooks/useProvider.js` |
| Layout routes / nested routes | `routes/AppRoutes.jsx` (`ProviderShell` → `ApprovalGate` → pages), `pages/provider/ApprovalGate.jsx` |
| Custom hooks | `useWatchPosition` (geolocation watch), `useLocationSync` (throttle), `useCountdown` (45 s), `useLoad` in `ReviewsPage.jsx` |
| Effects with cleanup | `clearWatch`, `clearInterval`, `AbortController`, `URL.revokeObjectURL`, `socket.emit('request:leave')`, body scroll lock and tab title restored in `IncomingOfferModal.jsx` |
| `useRef` | the newest offer for async code (`offerRef` in `ProviderProvider.jsx`), the last sent GPS point (`useLocationSync`), focus of the OTP box |
| `useMemo` / `useCallback` | the context value and `location` object (`ProviderProvider.jsx`), stable `onCancel` for `ConfirmModal` (`JobActions.jsx`) |
| Real-time (Socket.io) | `offer:new` in the shell, `request:status` / `payment:updated` on the job page, reconnect reload, polling fallback |
| Browser APIs | Geolocation `watchPosition`, **Notification API** (`utils/browserNotify.js`), `navigator.vibrate`, `document.visibilityState`, `document.title` |
| Forms and validation | OTP (4 digits), litres (0.5–ordered, 2 decimals), onboarding steps (`validateProfile`, `validateWorkDetails` in `utils/validators.js`) |
| File upload | `DocumentSlot.jsx` (type + 3 MB check, preview, `FormData`, axios `onUploadProgress`), receipt photo in `JobActions.jsx` |
| Portals and accessibility | `createPortal` offer dialog with `role="alertdialog"`, focus on Accept, `role="switch"` online toggle, `aria-current` steps, screen-reader text in the CSS chart |
| SVG + CSS animation | `components/CountdownRing` (`stroke-dashoffset`), radar pulse and switch knob in `Provider.module.scss`, `prefers-reduced-motion` |
| CSS Grid / Flexbox | job step bar, offer stats, document grid, the **pure-CSS bar chart** (`grid-template-columns: repeat(var(--bars), 1fr)`) |
| Responsive / mobile first | `components/BottomNav` (only under 992 px), `body:has([data-bottom-nav])` moves the toasts up, thumb-sized buttons |
| Code splitting + Suspense | every provider page is `React.lazy`; `ProviderShell` has its own `<Suspense>` so the shell stays mounted |
| Reuse | Day 9 `useRequestTracking`, `LiveTracking` (`viewer` prop), `TrackingMap` (`areaRadius`), `DemoSimulation` (`onRunningChange`), `ReceiptCheckCard` (`viewer`), shared `utils/invoice.js` and `config/receipt.js` |

## Course outline coverage (Day 11)

| Topic | Where to show it |
|---|---|
| Context API (provider + custom hook) | `context/PartnerContext.js`, `context/PartnerProvider.jsx`, `hooks/usePartner.js` |
| Layout routes / nested routes | `routes/AppRoutes.jsx`: `PartnerShell` → `PartnerApprovalGate` → pages; `/admin/requests/:id` |
| Custom hooks | `useKeyedFetch`, `useUrlFilters`, `useSearchBox` (`hooks/useKeyedFetch.js`, `hooks/useUrlFilters.js`; they were `pages/admin/adminHooks.js` until the tables round); `useDebounce` reused |
| URL as state | filters, page and selected item in `useSearchParams` (`?status=SEARCHING&page=2&id=...`); `location.state` keeps the list's filters for the Back link of a request |
| Effects with cleanup | `AbortController` on every list, `clearTimeout` of the burst debounce, `clearInterval` of the polls, `request:leave` for the dashboard's rooms, `URL.revokeObjectURL` after a CSV / PDF |
| `useRef` | the newest fetcher in `useKeyedFetch`, the debounce timer, the last pushed search text, the newest `onCancel` in `ConfirmModal` / `Modal` (Day 11 fix below) |
| `useMemo` | map markers, the partner context value |
| Real-time (Socket.io) | `admins` room: `request:status`, `sos:new`, `sos:resolved`; `provider:location` after `request:join`; a "Live" / "Reconnecting…" dot with polling as the fallback |
| Forms and validation | Pricing (limits from the server, at most 2 decimals checked on the **text**, the old → new confirm), reject reason, cancel reason, receipt decision, partner onboarding steps |
| File upload and viewing | `BusinessDocument.jsx` (preview, progress); `DocumentViewer` (zoom, PDF frame) |
| Data export | `utils/csv.js`: RFC 4180 quoting, formula-injection guard, BOM, `Blob` + object URL, all pages fetched one after another |
| Charts with CSS only | `components/BarChart` (`BarChart` stacked columns with CSS grid; `BarList` horizontal bars), screen-reader text for each bar |
| Maps | `components/OverviewMap` (many `divIcon` markers, fit to all, fly to the selected one, dark-mode filter), lazy-loaded with `React.lazy` + `Suspense` |
| Accessibility | `role="tablist"` / `aria-selected` on the approval tabs, `aria-pressed` filter pills, `aria-current` on the selected row, `aria-busy` while loading, real links inside clickable table rows |
| Responsive | Admin is desktop-first (list + sticky detail panel, wide tables with columns hidden on small screens); the partner portal is mobile-first with the bottom nav; no sideways scroll at 390 px |

**Found and fixed during the Day 11 check** (shared components): `ConfirmModal` and `Modal` re-ran their "on
open" effect whenever the parent passed a new `onCancel` / `onClose` function, so focus jumped back to the Cancel
button on every keystroke, and the next space "clicked" it (the dialog closed while the admin was typing a
reason). The newest callback now lives in a ref and the effect runs only when the dialog opens. Also, in dark
mode the navy part of a chart and the navy stat card were almost invisible; they now use `--hm-chart-navy`, a
lighter navy in dark mode.

## Course outline coverage (Day 12)

| Topic | Where to show it |
|---|---|
| Components and props | `WarningLightsPage` → `DetectionCanvas`, `ResultPanel` (+ `LightCard`, `SeverityPill`), `LightGuide`, `ScanHistory`; `activeKey` lifted to the page so a card and its box highlight together |
| `useState` / `useEffect` with cleanup | detector status and guide with `AbortController`; `URL.revokeObjectURL` when the photo changes; `ResizeObserver.disconnect()` in `DetectionCanvas` |
| `useRef` | the two hidden file inputs (`.click()`), the results section (`scrollIntoView`), the `<img>` and `<canvas>`, and `scanId`: a number that is not state, so an old answer can be ignored without a re-render |
| `useCallback` | `recheck` (used inside `runScan`), `runScan`, `draw` in `DetectionCanvas` (used by two effects) |
| "Adjust state when a prop changes" | `ScanHistory.jsx`: a new `refreshKey` resets the page to 1 during render, no extra effect |
| Canvas API | `DetectionCanvas.jsx` (boxes scaled from real to shown pixels, `devicePixelRatio`, label collision check); `utils/image.js` (downscale + `toBlob` JPEG) |
| Browser APIs | `<input capture="environment">` (camera), drag and drop (`dataTransfer.files`), `createImageBitmap` (EXIF rotation), `matchMedia`, `requestAnimationFrame` |
| File upload | `FormData` with field `image`, axios `onUploadProgress`, type and size checked before sending |
| URL as state / routing | **Book this service** → `/customer/book?service=...&from=warning-lights&...`; `detailsFromUrl()` validates the URL values before they enter the reducer; new lazy route in `AppRoutes.jsx`, sidebar link in `config/navigation.js` |
| Error handling | `api/errors.js`: a 503 with a message shows the server's friendly text; three detector states with their own banner |
| CSS variables + Sass | one `--tone` variable per card / pill / summary, set by `.danger` / `.warning` / `.info` classes (kept last in the file so they win); `color-mix()` for the tinted backgrounds |
| CSS Grid / Flexbox | guide grid (`auto-fill, minmax(17rem, 1fr)`), photo + results columns, card rows |
| Animation | the scan line `@keyframes sweep`; turned off by the global `prefers-reduced-motion` rule |
| Accessibility | `role="alert"` on the result summary, `aria-busy` while loading, labelled sections, the canvas is `aria-hidden` (the cards carry the same facts as text), cards are focusable and highlight their box on focus |
| Responsive | the results move under the photo on phones and scroll into view; no sideways scroll at 390 px |

## Course outline coverage (Day 13)

| Topic | Where to show it |
|---|---|
| Code splitting, `React.lazy` + `Suspense` | `routes/AppRoutes.jsx` (one chunk per portal), `portals/*Portal.jsx`, `components/DashboardSkeleton` as the fallback |
| Error Boundaries (class component) | `components/ErrorBoundary/ErrorBoundary.jsx` (`getDerivedStateFromError`, `componentDidCatch`, `resetKey`), used in `App.jsx` and `layouts/DashboardLayout.jsx` |
| Custom hooks | `hooks/useDocumentTitle.js`, `hooks/useInstallPrompt.js` (`useSyncExternalStore` over `pwa/installPrompt.js`) |
| `useRef` + `useEffect` cleanup | `components/Sidebar/Sidebar.jsx`: focus the close button on open, Escape listener removed in the cleanup, focus returned to the opener |
| PWA: manifest, service worker, caching strategies | `vite.config.js` (precache, network-first pages and service types, offline fallback), `components/PwaPrompts`, `public/offline.html` |
| Browser APIs | `beforeinstallprompt` / `appinstalled`, `navigator.serviceWorker` (through `virtual:pwa-register/react`) |
| Performance | lazy portals and maps, preloaded and subset fonts, `vite build` chunk sizes, Lighthouse |
| Accessibility (WCAG AA) | skip link in `App.jsx`, one `<main>` per layout, `aria-expanded` / `aria-controls` in `Topbar.jsx`, `visually-hidden` text (`LeaderboardPage.jsx`), focusable scroll region (`partner/EarningsPage.jsx`), contrast variables in `styles/main.scss` |
| Sass variables + CSS variables | `$gray-550` in `_variables.scss`; `--hm-success-text`, `--hm-primary-strong`, `--tone-text` for light and dark mode |
| SEO and meta tags | `index.html` (description, Open Graph, `theme-color`), `siteUrl()` plugin in `vite.config.js`, `public/robots.txt` |
| Testing (Vitest + React Testing Library) | `features/auth/authSlice.test.js`, `routes/guards.test.jsx`, `hooks/useDebounce.test.js`, `pages/customer/booking/bookingReducer.test.js`, `components/StatusTimeline/StatusTimeline.test.jsx` |

## Course outline coverage (UI animations)

| Topic | Where to show it |
|---|---|
| CSS3 transitions and timing functions | `styles/_motion.scss`: `.hm-card-hover` (`transform` 300 ms, `cubic-bezier` tokens `--hm-ease-out` / `--hm-ease-spring`), the button shine, `Sidebar.module.scss` (the sliding highlight) |
| CSS3 `@keyframes`, `animation-delay`, `animation-fill-mode` | `_motion.scss` (`hm-fade-up`, `hm-scale-in`, `hm-ping`, `hm-float`, …), `Hero.module.scss` (`drift-a/b/c`, `rise`), `SosButton.module.scss` (`breathe`, `ripple`) |
| Pseudo-elements `::before` / `::after` | the running border and the glow of `.hm-card-hover`, the button shine, the sidebar highlight, the tabs underline, the SOS glow |
| `conic-gradient`, `mask` / `mask-composite`, `@property` | the running card border in `_motion.scss` (`@property --hm-border-angle` lets the browser animate the angle) |
| Selectors `:hover`, `:active`, `:focus-visible`, `:has()`, `:nth-child()` | the `hm-lifted` mixin in `_motion.scss`; the stagger delays |
| Media queries: `hover`, `pointer`, `prefers-reduced-motion` | `_motion.scss` (hover only on real mouse devices; motion off for users who ask) |
| CSS custom properties | `--hm-lift-y`, `--hm-stagger-step`, `--hm-tab-index`, `--hm-indicator-y` (written from React) |
| Sass `@mixin`, `@include`, `@for`, `@import` | `@mixin hm-lifted`, the `@for` loop that writes the stagger delays, `@import 'motion'` in `main.scss` |
| CSS Modules `global()` | `animation: global(hm-scale-in)` in `Modal.module.scss`, `ConfirmModal.module.scss`, `Toasts.module.scss`, `Hero.module.scss` |
| Custom hooks | `hooks/useInView.js`, `hooks/useCountUp.js`, `hooks/useReducedMotion.js`, `hooks/useSlidingIndicator.js` |
| `useSyncExternalStore`, `useLayoutEffect`, callback refs with cleanup | `useReducedMotion` (matchMedia), `PageTransition` and `useSlidingIndicator` (before paint), `useInView` (React 19 ref cleanup) |
| Browser APIs | `IntersectionObserver`, `requestAnimationFrame`, `ResizeObserver`, `matchMedia`, View Transitions (`document.startViewTransition`) |
| Performance | only `transform` / `opacity` animated; Lighthouse mobile kept at 90+ (see the checks) |
| Accessibility | reduced motion respected; the count-up's final value is what screen readers read; keyboard focus lifts cards like hover |
| Testing | `components/Reveal/Reveal.test.jsx` (fake IntersectionObserver), `hooks/useCountUp.test.jsx` (fake timers, reduced motion), `StatusTimeline.test.jsx` (only the running step pulses) |

## Course outline coverage (logo + sidebar animations)

| Topic | Where to show it |
|---|---|
| CSS3 `@keyframes`, `animation-delay`, infinite cycles | `BrandLogo.module.scss` (`ring-pulse`, `letter-in`, `dot-bounce`), `_motion.scss` (`hm-sweep`, `hm-road`, `hm-draw`, `hm-wiggle`, `hm-pop`, `hm-menu-in`), `Sidebar.module.scss` (`sidebar-in`, `item-in`, `bar-stretch-a/b`, `shield-beat`, `border-glow`) |
| CSS transforms: 2D, 3D and the separate `translate` / `scale` properties | the mark's hover tilt (`perspective`, `rotateX`, `rotateY`), the collapse (`translateX` on two layers), the sliding pill (`translate`) and the stretching bar (`scale`) |
| SVG: `stroke-dasharray`, `stroke-dashoffset`, `pathLength`, `linearGradient` | `#hm-boot` in `index.html`, `components/BrandLogo/LogoDraw.jsx`, `.hm-logo-draw` in `_motion.scss` |
| Gradients and masks | `repeating-linear-gradient` + `mask-image` (the road), radial-gradient dots (the header card) |
| `backdrop-filter` | the phone drawer's blurred backdrop (`Sidebar.module.scss`) |
| `overflow: clip` and `position: sticky` | `DashboardLayout.module.scss` (clip hides the sliding page without breaking the sticky top bar) |
| CSS custom properties + `calc()` | `--i` (letter delays), `--hm-indicator-y`, `--hm-wide` (pill cross-fade), `--hm-sidebar-shift`, `--hm-boot-wait`, `--hm-draw-delay` |
| Sass `@for`, nesting, `@media` | the sidebar stagger delays, the desktop / phone rules in `Sidebar.module.scss` |
| CSS Modules `global()` / `:global()` | `animation: global(hm-sweep)`; `:global(.hm-logo-word)` fades the logo word when the sidebar is collapsed |
| FLIP animation technique | `DashboardLayout.jsx` (`data-sidebar-move`) + `page-follow-left` / `page-follow-right` |
| React `key` to replay an animation | `NotificationBell.jsx` (`key={rings}` on the bell, `key={badge}` on the badge) |
| Custom hooks, refs, `useLayoutEffect`, `useId` | `useSidebarCollapsed`, `useCountUp` (ref + `textContent`), `useSlidingIndicator` (`data-indicator-move`), `LogoDraw` (`useId`) |
| DOM outside React | `utils/bootScreen.js` (`classList`, `setTimeout`, `remove()`) |
| Regular expressions | `components/CountUp/parseCountable.js` |
| Accessibility | letters `aria-hidden` + the link's `aria-label`, `aria-expanded` / `aria-controls` on Collapse, `aria-busy` on Refresh, `role="status"` on the start-up screen, tooltips when collapsed, reduced motion |
| Testing | `BrandLogo.test.jsx` (logo + `hideBootScreen`), `Sidebar.test.jsx`, `useCountUp.test.jsx`, `parseCountable.test.js` |

## Course outline coverage (3D icons + 3D logo)

| Topic | Where to show it |
|---|---|
| HTML images: `width` / `height`, `alt`, `loading="lazy"`, `decoding="async"` | `components/Icon3D/Icon3D.jsx` |
| Image formats: WebP for pictures, SVG for the logo, PNG / ICO for app icons | `src/assets/icons3d/`, `public/logo.svg`, `public/favicon.svg`, `pwa-assets.config.js` |
| SVG: `linearGradient`, `radialGradient`, `gradientUnits`, layers, `pathLength` | `components/BrandLogo/LogoMark.jsx`, `#hm-boot` in `index.html` |
| CSS 3D transforms + the separate `translate` property | `.hm-icon3d` in `_motion.scss` (`perspective`, `rotateX/Y`, `scale` on hover, `translate` for the float) |
| Pseudo-elements and gradients | the shadow under each icon (`::after` + `radial-gradient`), the ✓ badge of a done step (`ProgressSteps.module.scss`) |
| CSS custom properties | `--hm-icon3d-size`, `--hm-icon3d-delay`, `--hm-icon3d-tilt`, `--hm-icon3d-shadow-scale` |
| Sass mixins | `hm-lifted` sets the tilt for every card that lifts |
| Grid with Bootstrap row-cols | the 10 feature cards (`row-cols-sm-2 row-cols-lg-3 row-cols-xl-5`) |
| Vite: `import.meta.glob`, `?no-inline`, asset hashing | `components/Icon3D/icons3d.js` |
| React: `useRef`, `useEffect` cleanup, `useId`, composition | `Icon3D.jsx` (shared IntersectionObserver), `LogoMark.jsx`, `Icon3DOrBootstrap` |
| DOM: `offsetTop` / `offsetParent` | `hooks/useSlidingIndicator.js` (`offsetWithin`, the sidebar pill fix) |
| PWA: manifest icons, maskable icon, precache | `vite.config.js`, `public/` |
| Performance | fixed icon sizes (no layout shift), lazy images, float only on screen, the logo-dot fix (see the checks) |
| Accessibility | decorative icons `alt=""` + `aria-hidden`; the text next to an icon carries the meaning; reduced motion |
| Licences | MIT credit for Fluent Emoji in `src/assets/icons3d/README.md` and below |
| Testing | `Icon3D.test.jsx` (fake IntersectionObserver), `useSlidingIndicator.test.jsx` (fake `offsetParent` chain) |

## Course outline coverage (3D charts)

| Topic | Where to show it |
|---|---|
| Semantic HTML: lists for data, `visually-hidden` text, `aria-hidden` drawings | `components/BarChart/BarChart.jsx` (`<ol>` of bars, `<ul>` of tubes, `role="img"` + `aria-label` on a tube) |
| CSS 3D: `perspective`, `rotateX`, `skewX` / `skewY`, `transform-origin` | `BarChart.module.scss` (the floor, the side and top faces) |
| Pseudo-elements | `::after` side face, `::before` top face, `::after` gloss stripe of a tube |
| Gradients (linear + radial) and `box-shadow` / `filter: drop-shadow` | face lighting, floor shadow, tube gloss and groove (`_charts3d.scss`) |
| CSS custom properties driven from React | `--p` (height share), `--i` (stagger), `--d` (depth), `--c`, `--hm-tube-color` |
| Animations: keyframes, `animation-delay`, `animation-play-state`, individual `scale` / `translate` | bars grow, tubes fill, paused until on screen |
| Selectors: `:has()`, `:hover`, `:focus-visible`, attribute selectors | dim the other bars, tooltip on focus, `[data-edge]` |
| Responsive design + reduced motion | `.many` and the phone breakpoint, `@media (prefers-reduced-motion: reduce)` |
| React: `useState`, `useRef`, keyboard events, custom hook | roving tabindex in `BarChart`, `useInView` |
| Accessibility | one tab stop + arrow keys, a text for every bar, tooltip on keyboard focus too |
| Performance | the badge placeholders on the leaderboard (layout shift 0.66 → 0.01), animations only once on screen |
| Testing | `components/BarChart/BarChart.test.jsx` (7 tests) |

## Course outline coverage (voice booking fix)

| Topic | Where to show it |
|---|---|
| Custom hook around a browser API, `useCallback` / `useRef` / cleanup on unmount | `hooks/useSpeechRecognition.js` (`window.SpeechRecognition \|\| window.webkitSpeechRecognition`, mic off on unmount) |
| Controlled form with derived state | `booking/VoicePanel.jsx` (typed + final + live words in one textarea, button enabled by `text.trim()`) |
| Error handling with friendly messages | `SPEECH_ERRORS` (not-allowed with the steps to allow the mic, no-speech, audio-capture, network, unsupported, insecure page) |
| Graceful degradation / offline-first | `utils/voiceIntent.js`: the same keyword rules as `backend/src/ai/rule-based-intent.provider.ts`, used when `POST /ai/voice-intent` cannot be reached (no response, 5xx, 429) |
| Regular expressions, Unicode (`\p{L}`), RTL text (`dir="auto"`) | `normalise()`, `LITRE_RE`, Urdu script and Urdu digits |
| Testing: unit tests with a fake browser API, mocked API module | `hooks/useSpeechRecognition.test.jsx` (fake recogniser), `utils/voiceIntent.test.js`, `booking/VoicePanel.test.jsx` (`vi.mock`) |

## Course outline coverage (maps fix)

| Topic | Where to show it |
|---|---|
| One shared module instead of three copies (DRY) | `components/maps/` (`mapSetup.js` = the only `leaflet.css` import, tiles, F-7 Markaz, default pin; `MapParts.jsx`; `glide.js`; `maps.scss`) |
| Third-party API with a usage policy: throttling queue, cache, `AbortController` | `api/nominatim.js` (≤ 1 request/s, 100-entry cache, Pakistan-only search, no search-as-you-type) |
| Custom hooks, debouncing, derived state instead of setState in an effect | `hooks/useReverseGeocode.js`, `hooks/useGeolocation.js` (`GEO_ERRORS`) |
| Browser APIs: `ResizeObserver`, `IntersectionObserver`, `transitionend` / `animationend`, custom events | `MapAutoResize` (`map.invalidateSize()`; `hm:layout` from `DashboardLayout`) |
| `requestAnimationFrame` animation | `glideMarker()` (tracking map and admin live map) |
| Forms: a search box inside another form (`role="search"` div, Enter handled), adjusting state during render | `components/maps/PlaceSearch.jsx` |
| CSS: global vs module classes, custom properties, `filter` for dark tiles | `maps.scss` (`.hm-map-tiles`, `--hm-pin`), `LocationPicker.module.scss` |
| Testing: fake `fetch` + fake timers, mocked module | `api/nominatim.test.js`, `components/maps/PlaceSearch.test.jsx` |

## Course outline coverage (video backgrounds)

| Topic | Where to show it |
|---|---|
| A reusable component with props (one component, five places) | `components/VideoBackground/VideoBackground.jsx` (`video`, `tone`, `priority`, `className`), used by the landing hero and the four dashboard banners |
| `useEffect` cleanup, refs, callback refs, derived state | the idle start (`afterFirstPaint` returns a cancel function), `attachVideo` (sets the `muted` attribute for Safari), `showVideo` derived from state + `useReducedMotion` |
| Browser APIs: `IntersectionObserver`, `visibilitychange`, `requestIdleCallback`, `matchMedia`, Network Information | play only on screen and in a visible tab; start after load + idle; poster only for reduced motion, data saver, 3G or slower, cellular (`videoPolicy.js`) |
| HTML media: `<video autoplay muted loop playsinline>`, `<source>` order, `<picture>` + `media` | WebM first, MP4 fallback; phones get the 720p clip and poster |
| Performance: LCP, CLS, preload, `fetchpriority`, PWA precache | poster = LCP (preloaded from `index.html` only on `/`), absolute layers (no layout shift), video 1 px inset (see the checks), `videos/**` not precached (`vite.config.js`) |
| CSS: stacking contexts (`isolation`, `z-index`), gradients, `object-fit`, custom properties, 3D transforms, scroll-driven animations | `VideoBackground.module.scss` (overlays), `Hero.module.scss` (grid above the video, `--tilt-x/y` tilt + glare, `translate` parallax with `animation-timeline: scroll()`), `Dashboard.module.scss` (`.bannerVideo` z-index -2) |
| Custom hook without re-renders (CSS variables + `requestAnimationFrame`) | `hooks/useTilt.js` |
| Accessible dialog with media | `pages/Landing/sections/DemoVideoModal.jsx` (controls, no autoplay with reduced motion, Escape closes) |
| Testing: fake `IntersectionObserver`, `matchMedia`, `navigator.connection`, media methods | `VideoBackground.test.jsx` (11), `useTilt.test.jsx` (2) |

## Course outline coverage (professional tables)

| Topic | Where to show it |
|---|---|
| Reusable components driven by data (props, render functions, composition) | `components/DataTable/DataTable.jsx` (columns as objects with `render`), `components/RequestList/RequestList.jsx` (one page, four roles), `Drawer` + `DrawerSection` / `DrawerFacts` / `DrawerPerson` |
| Custom hooks that combine other hooks | `hooks/useListPage.js` (URL filters + sort + page size + keyed fetch + fresh rows + selected row), `useSelectedRow`, `useKeyedFetch` (`refresh()` = a silent reload) |
| `useSyncExternalStore` (a store outside React) | `api/progress.js` + `TopProgress`, `hooks/useNow.js` (one 30 s clock for every "4 hours ago"), `hooks/useMediaQuery.js` |
| URL as state, browser history | `hooks/useUrlFilters.js`: every filter, the sort, the page and the open drawer (`?id=`, pushed with `state`, so Back closes it) |
| Effects with cleanup, `AbortController`, debouncing | the keyed fetch aborts older calls; 500 ms debounce of socket refreshes; 250 ms palette search |
| Real-time (Socket.io) | `useSocketEvent(REQUEST_STATUS, list.refreshSoon)`, fresh-row ids (`data-fresh`), live badges; the drawer refreshes itself |
| Accessibility (WAI-ARIA patterns) | dialog (`Drawer`: `aria-modal`, focus in / trap / return, Esc), combobox + listbox (`CommandPalette`: `aria-activedescendant`), sortable table (`aria-sort`, a live sort message), `aria-pressed` chips, `aria-current` page, live "Showing…" line, a visually hidden header for the actions column |
| Keyboard | Ctrl+K / ⌘K, arrow keys / Home / End / Enter / Esc in the palette, Tab trap in the drawer, the first cell's real link |
| CSS: `position: sticky`, `overflow: clip`, `:has()`, attribute selectors, custom properties | sticky `<th>`, the `.grow` column (`max-width: 0` + ellipsis), `[data-fresh]`, `[data-selected]`, `[data-state=closing]` |
| CSS animations on `transform` / `opacity` only, `@media (prefers-reduced-motion)` | `StatusBadge.module.scss` (pulse ring, driving dot, pop on change), row slide-in and flash, drawer slide, shimmer skeleton |
| Web Animations API, FLIP | `hooks/useFlipIndicator.js` (sliding chip pill and page square), `TopProgress` (trickle + finish) |
| Browser APIs: `ResizeObserver`, `matchMedia`, `localStorage` | the indicators are measured after layout (see *Performance* below), the phone layout and reduced motion, the remembered page size |
| Lazy loading / code splitting | `React.lazy` for the palette (own chunk, preloaded after 4 s) and the mini map |
| Responsive design | cards instead of a table under 768 px (`PHONE_QUERY`), full-width drawer under 576 px, columns hidden by breakpoint (`hideBelow`) |
| Performance | date formatters built once (`utils/format.js`), indicators measured in a `ResizeObserver` callback instead of during React's commit, one shared clock, progress bar only for user-started loads |
| Testing (Vitest + React Testing Library) | `DataTable.test.jsx` (6), `Drawer.test.jsx` (5), `FilterChips.test.jsx` (7, with Pagination and ActiveFilters), `CommandPalette.test.jsx` (5, fake timers + `vi.spyOn`), `useKeyedFetch.test.jsx` (2), `api/progress.test.js` (4), `utils/listUtils.test.js` (6) |
| Backend (NestJS + TypeORM) | `common/list-tools.ts` (whitelisted `ORDER BY`, faceted counts), `GET /users/:id`; see the backend README |

## Files to read first (viva)

Professional tables:

1. `src/hooks/useListPage.js` – one hook behind every list: URL filters, sort, page size, keyed fetch, fresh rows, the drawer's row
2. `src/components/DataTable/DataTable.jsx` + `DataTable.module.scss` – sticky sortable table, skeleton, row as target, phone cards
3. `src/components/Drawer/Drawer.jsx` – the accessible side panel (focus trap, Esc, scroll lock, closing animation)
4. `src/components/RequestList/RequestList.jsx` and `src/components/RequestDrawer/RequestDrawer.jsx` – one request list for four roles
5. `src/components/StatusBadge/StatusBadge.jsx` + `.module.scss` – the live badges
6. `src/components/CommandPalette/CommandPalette.jsx` – Ctrl+K, the combobox pattern, live search
7. `src/api/progress.js` + `src/components/TopProgress/TopProgress.jsx` – the progress bar that follows the user's intent
8. Backend: `backend/src/common/list-tools.ts` and `backend/src/requests/requests.service.ts` (`paginate`)

Video backgrounds:

1. `src/components/VideoBackground/VideoBackground.jsx` – poster first, the video after load + idle, fade-in, play/pause on screen and tab
2. `src/components/VideoBackground/videoPolicy.js` – when the poster stays alone (reduced motion, data saver, slow or cellular network)
3. `src/config/videos.js` and `public/videos/README.md` – the clips, their sources and licences
4. `src/pages/Landing/sections/Hero.jsx` + `Hero.module.scss` – overlay, grid, tilt (`src/hooks/useTilt.js`), parallax, "How it works" dialog (`DemoVideoModal.jsx`)
5. `src/pages/dashboards/Dashboard.module.scss` (`.bannerVideo`) and the four dashboard pages

3D charts:

1. `src/components/BarChart/BarChart.jsx` – the data, the heights (`--p`), the tooltip, the roving tabindex
2. `src/components/BarChart/BarChart.module.scss` – the 3D faces, the floor, grow / hover / reduced motion
3. `src/styles/_charts3d.scss` – the glossy tubes
4. `src/pages/admin/DashboardPage.jsx` – where the chart and the tube lists are used
5. Backend: `backend/data/history.json` and `backend/src/database/history-plan.ts` – the spread-out demo data

3D icons + 3D logo:

1. `src/components/Icon3D/Icon3D.jsx` and `icons3d.js` – the component, the glob, the Bootstrap map, the
   on-screen float
2. `.hm-icon3d` (section 16) and the `hm-lifted` mixin in `src/styles/_motion.scss` – shadow, float, hover tilt
3. `src/components/BrandLogo/LogoMark.jsx` – the layered 3D logo (also `public/logo.svg` and `index.html`)
4. `src/components/StatCard/StatCard.jsx` and `src/components/ProgressSteps/ProgressSteps.jsx` – where the icons
   go into cards and steps
5. `src/hooks/useSlidingIndicator.js` – `offsetWithin()`, the sidebar pill fix

Logo + sidebar animations:

1. `src/components/BrandLogo/BrandLogo.jsx` and `BrandLogo.module.scss` – ring, shine, 3D hover, letters, dot, road
2. `index.html` (`#hm-boot`), `src/utils/bootScreen.js`, `src/components/BrandLogo/LogoDraw.jsx` – the logo
   drawing itself
3. `src/components/Sidebar/Sidebar.module.scss` – slide-in, stagger, sliding pill and bar, hover, collapse
4. `src/layouts/DashboardLayout.jsx` and `DashboardLayout.module.scss` – the collapse state and the FLIP page slide
5. `src/hooks/useCountUp.js` and `src/components/CountUp/parseCountable.js` – the KPI count-up

UI animations:

1. `src/styles/_motion.scss` – the whole motion system: tokens, keyframes, `.hm-card-hover`, reveal, reduced motion
2. `src/hooks/useInView.js` and `src/components/Reveal/Reveal.jsx` – scroll reveal with IntersectionObserver
3. `src/hooks/useCountUp.js` and `src/components/CountUp/CountUp.jsx` – the hero count-up, readable by screen readers
4. `src/components/PageTransition/PageTransition.jsx` – restarting a CSS animation on every route change
5. `src/hooks/useSlidingIndicator.js` and `src/components/Sidebar/Sidebar.module.scss` – the sliding sidebar highlight
6. `src/context/ThemeProvider.jsx` – dark mode cross-fade with the View Transitions API

Day 13 (PWA, performance, accessibility, tests):

1. `vite.config.js` – the PWA manifest, the service-worker caching rules and the font preload plugin
2. `src/components/PwaPrompts/PwaPrompts.jsx` and `src/pwa/installPrompt.js` – update toast and install button
3. `src/routes/AppRoutes.jsx` and `src/portals/CustomerPortal.jsx` – one lazy chunk per portal
4. `src/components/ErrorBoundary/ErrorBoundary.jsx` – why it must be a class
5. `src/components/Sidebar/Sidebar.jsx` – keyboard and focus handling of the drawer
6. `src/routes/guards.test.jsx` and `src/pages/customer/booking/bookingReducer.test.js` – component and pure-function tests
7. Backend: `backend/src/app.setup.ts`, `backend/src/common/security-headers.ts`, `backend/src/config/env.validation.ts`


Day 12 (warning-light detector):

1. `src/pages/customer/warning-lights/WarningLightsPage.jsx` – detector state, photo choice, scan, stale answers ignored
2. `src/pages/customer/warning-lights/DetectionCanvas.jsx` – drawing the boxes over the photo at the right scale
3. `src/utils/image.js` – EXIF rotation and shrinking a phone photo before upload
4. `src/config/warningLights.js` – severity colours (no orange), icons, detector states, the booking link
5. `detailsFromUrl()` in `src/pages/customer/booking/bookingReducer.js` – "Book this service" prefill, validated
6. Backend: `backend/src/warning-lights/warning-lights.service.ts`, `http-ml.service.ts`, `warning-lights.module.ts` (`ML_SERVICE` factory)
7. Python: `ml-service/app/processing.py` (letterbox, YOLOv8 decoding, NMS) and `ml-service/app/main.py`

Day 11 (partner and admin portals):

1. `src/hooks/useKeyedFetch.js` and `src/hooks/useUrlFilters.js` – `useKeyedFetch`, `useUrlFilters`, `useSearchBox`: the pattern every list uses (in `pages/admin/adminHooks.js` until the tables round)
2. `src/pages/admin/DashboardPage.jsx` – KPIs, CSS charts, the live map with sockets, debounce and polling
3. `src/pages/admin/PricingPage.jsx` – edits kept as overrides, validation, old → new confirm, one transaction
4. `src/pages/admin/ReceiptsPage.jsx` and `src/components/DocumentViewer/DocumentViewer.jsx` – OCR review and zoom
5. `src/pages/admin/RequestDetailPage.jsx` – timeline, offers, admin cancel with a reason
6. `src/utils/csv.js` – the client-side CSV export
7. `src/context/PartnerProvider.jsx`, `src/pages/partner/PartnerApprovalGate.jsx`, `src/pages/partner/OnboardingPage.jsx` – partner shell, gate and onboarding
8. `src/components/ConfirmModal/ConfirmModal.jsx` – the focus fix (`latest` ref)
9. Backend: `backend/src/settings/setting-rules.ts`, `backend/src/partners/partner-services.ts`, `backend/src/admin/admin-dashboard.service.ts`, `cancelRequest()` in `backend/src/requests/requests.service.ts`

Day 10 (provider portal):

1. `src/context/ProviderProvider.jsx` – the shared state: online switch, GPS sync, offers (accept / reject / expire / race lost)
2. `src/pages/provider/IncomingOfferModal.jsx` and `src/components/CountdownRing/CountdownRing.jsx` – the 45 s offer
3. `src/pages/provider/job/ActiveJobPage.jsx`, then `JobActions.jsx` and `JobPayment.jsx` – the job from accept to paid
4. `src/hooks/useWatchPosition.js` and `src/hooks/useLocationSync.js` – GPS every 5 s
5. `src/routes/AppRoutes.jsx` with `src/pages/provider/ApprovalGate.jsx` – layout routes and the approval gate
6. `src/pages/provider/OnboardingWizard.jsx` and `DocumentSlot.jsx` – the wizard, previews and upload progress
7. `src/pages/provider/EarningsPage.jsx` – the pure-CSS chart and the commission split
8. Backend: `backend/src/requests/provider-work.controller.ts`, `provider-stats.ts`, `provider-jobs.service.ts` (`stats`)

Day 9 (live tracking):

1. `src/hooks/useRequestTracking.js` – the custom hook: socket, route, ETA, reconnect and polling
2. `src/components/TrackingMap/TrackingMap.jsx` – the map: gliding marker, heading arrow, route, camera
3. `src/components/LiveTracking/LiveTracking.jsx` (+ `.module.scss`) – map + ETA panel, responsive layout
4. `src/pages/customer/RequestDetailPage.jsx` – where it is used; status toasts
5. `src/pages/Track/TrackPage.jsx` and `src/api/socket.js` (`createGuestSocket`) – the public share page
6. Backend: `backend/src/requests/live-tracking.service.ts`, `route-math.ts`, `demo-simulation.service.ts`

Day 8 (customer portal):

1. `src/pages/customer/booking/bookingReducer.js`, then `BookingWizard.jsx` – the wizard as a reducer
2. `src/hooks/useSpeechRecognition.js` and `src/pages/customer/booking/VoicePanel.jsx` – voice booking
3. `src/context/SocketProvider.jsx` and `src/hooks/useSocket.js` – one live connection, token refresh
4. `src/pages/customer/RequestDetailPage.jsx` – live updates, polling fallback, cancel, invoice
5. `src/features/bookings/bookingsSlice.js` – thunks with abort, live status reducer
6. `src/components/StatusTimeline/StatusTimeline.module.scss` – the pseudo-element timeline

Day 7 (setup):

1. `src/api/axios.js` – interceptors and the refresh queue
2. `src/features/auth/authSlice.js` – Redux Toolkit thunks and reducers
3. `src/routes/AppRoutes.jsx`, then `ProtectedRoute.jsx`, `RoleRoute.jsx`, `GuestRoute.jsx`
4. `src/context/ThemeProvider.jsx` and `src/hooks/useLocalStorage.js`
5. `src/styles/_variables.scss` and `src/styles/main.scss`
6. `src/pages/Auth/Register.jsx` with `src/utils/validators.js`
7. `src/pages/Landing/sections/HowItWorks.module.scss` – pseudo-elements and CSS counters

## Day 7 checks

* `npm run lint`: 0 warnings. `npm run build`: passes.
* Edge (headless) against both servers, 19 / 19 passed:
  * The landing page loads the 5 services live.
  * Register validation; a new customer is registered and lands on `/customer`.
  * Logout through the confirm modal.
  * `/admin` without login goes to `/login`; a wrong password shows the server message.
  * `admin@hamraah.pk` / `Demo@123` opens `/admin` with live stats; an admin who opens `/customer` is sent back.
  * Dark mode is kept after a reload.
  * Three parallel 401s cause one refresh and are all retried; a failed refresh logs the user out.
  * Partner map and provider services load; unknown URLs show the 404 page.
  * No sideways scrolling at 390px.

## Day 8 checks

* `npm run lint`: 0 warnings. `npm run build`: passes. Backend: 312 unit tests, 31 e2e tests and Newman
  (210 requests, 310 assertions) pass.
* Headless Edge with a new customer, against a test copy of the backend (port 4100, `hamraah_test` database),
  no console errors on any page:
  * Dashboard: quick book buttons, wallet / requests / vehicles / SOS-contact counts, live smog alert, SOS.
  * Vehicle form: empty submit shows 4 errors; a Honda City is added.
  * Fuel booked through all 7 steps (with one vehicle the wizard starts on step 2); the request page shows
    SEARCHING, OTP and "Waiting for Usman Ghani"; the rider accepts and the page changes to ACCEPTED live,
    without a reload.
  * Fuel prepaid by card (the declined test card shows its message first), rider sets off live, then the
    customer cancels: the reason is required, the fee is announced, the prepaid fuel comes back to the wallet.
  * Fuel booked **by voice**: "Meri gaari ka petrol khatam ho gaya hai, 4 litre chahiye, F-6 Markaz ke paas"
    fills Fuel, 4 L and the place; booked with cash on delivery; ACCEPTED → ON_THE_WAY → ARRIVED → OTP →
    IN_PROGRESS → COMPLETED all arrive live; service paid by card, cash confirmed by the rider, PDF invoice
    downloaded, 5-star review sent, fuel receipt OCR result (MISMATCH) shown with the photo.
  * Requests search and filter, leaderboard with badges and reviews, contacts, JazzCash top-up, profile edit
    and password change (still logged in afterwards), public track page logged out (and a bad link),
    phone width without sideways scrolling, light and dark mode.

## Day 9 checks

* `npm run lint`: 0 warnings. `npm run build`: passes (the map is its own lazy chunk). Backend: lint clean,
  362 unit tests, 40 e2e tests and Newman (230 requests, 342 assertions, 0 failures) pass.
* Headless Edge against a test copy of the backend (port 4100, `hamraah_test`, `DEMO_MODE=true`, OSRM routing):
  a new customer books fuel, Usman accepts, the fuel is prepaid; the customer page and the share page (a second,
  logged-out browser context at 390 px) are open side by side. 38 checks passed:
  * Customer page: map with customer pin, provider marker and OSRM route; ETA card (7 min, 4.9 km); "Live"
    badge; Copy link + WhatsApp; "Simulate the drive" shown because `DEMO_MODE=true`.
  * Share page without login: the same live map, guest socket "Live", full-height map on a phone (747 of
    844 px), no sideways scroll.
  * The API was stopped: both pages showed **"Reconnecting…"**; it was started again: both went back to "Live"
    on their own.
  * "Simulate the drive": ON_THE_WAY toast, the marker moved on **both** pages, "Demo drive: point 3 of 45",
    the ETA went 7 → 2 min, the **"is nearby"** banner appeared, then ARRIVED (toast + hero) on both pages.
  * Dark and light theme: the tiles are filtered in dark mode and plain in light mode, and follow the switch.
    Dragging the map shows **Recenter**; clicking it re-fits and hides it.
  * After OTP → IN_PROGRESS → COMPLETED: COMPLETED toast, the map is gone, the share page shows **"Trip ended"**.
  * The customer uploads `backend/postman/sample-fuel-receipt.png`: preview, then the **MATCH** toast and card.
  * No console errors, apart from the browser's "connection refused" lines while the API was deliberately down.
* Found and fixed during the check: CARTO tiles now need an API key (switched to OpenStreetMap + CSS filter);
  the receipt toast read `status` instead of `receiptCheck.status`; the share page (Day 8) sat under the fixed
  public navbar (now padded by its 72 px).

## Day 10 checks

* `npm run lint`: 0 warnings. `npm run build`: passes (every provider page is its own lazy chunk). Backend: lint
  clean, 373 unit tests, 47 e2e tests and Newman (240 requests, 361 assertions, 0 failures) pass.
* Headless Edge against a test copy of the backend (port 4100, `hamraah_test`, `DEMO_MODE=true`): the customer
  (Ayesha) and the seeded approved rider (Usman) in **separate browser contexts** (like normal + Incognito), plus a
  pending provider (Owais) in a third. 63 checks passed, **no console errors** (only the browser's own lines for
  the deliberate 409 / 409 / 400 tests):
  * Dashboard: online switch off and on (toasts), GPS "sharing your location", stats, the position saved on the
    server by `watchPosition`.
  * **Race lost**: an offer opens live (ring, "You earn"), the customer cancels, the rider taps Accept → toast
    "The customer cancelled", the card closes.
  * The real job: offer → **Accept** opens `/provider/jobs/:id`; the fuel warning and **409** "not paid" toast;
    the customer chooses cash → the warning disappears live (`payment:updated`); On my way (the customer's page
    changes live); **Simulate the drive** (points arrive, GPS paused, resumed after Stop); Arrived; **wrong OTP**
    shows "Wrong OTP", the right one starts the work; Complete: 9 L refused (3 L ordered), 2.5 L + receipt photo
    (preview) → final price toast and the **OCR result** toast; the customer pays the service in cash; **Cash
    received** → "Paid in full"; invoice downloaded; the customer rates 5 stars.
  * An unanswered offer closes by itself with **"Offer expired"** after 45 s.
  * Jobs (search kept in the URL), Earnings (balance, split, chart, no-payout note), Reviews (the new comment,
    this week's rank), Profile (documents); the **bottom nav** at 390 px.
  * Pending provider: sent to the **wizard**, plate validation, a 3.5 MB file refused before upload, 4 documents
    uploaded with previews, review, submit → the **Pending approval** status screen; `/provider/earnings` stays
    blocked.
* Found and fixed during the check: the offer card repeated the city after an address that already had it; a
  completed + paid job still said "collect the payment".

## Day 11 checks

* `npm run lint`: 0 warnings. Prettier: clean. `npm run build`: passes (every partner and admin page is its own
  lazy chunk; the maps load only when needed). Backend: lint clean, 393 unit tests, 56 e2e tests and Newman (263
  requests, 399 assertions, 0 failures) pass.
* Headless Edge against a test copy of the backend (port 4100, `hamraah_test`), with each person in a **separate
  browser context**. 78 checks passed, **no console errors**:
  * **New pump** (registered through the API, no document yet): sent to onboarding; map on the location step;
    services offer fuel but not mechanic; document uploaded → **Pending** status screen (yellow `#CA8A04` badge).
  * **Admin**: dashboard KPIs, charts, live map. Approvals: the pump's document opens in the viewer and zooms to
    150 %; the pump is **approved** and its portal opens the dashboard; a new mechanic is **approved**.
    Pricing: the petrol price changed through the form, the confirm dialog showed old → new, and a **new customer
    quote used the new price** (3 L × 272.45). 5 PKR blocked the Save button; Discard cleared the edits; the price
    was put back. Fuel receipts: an UNREADABLE receipt (blank photo) opened, zoomed and was approved with a note
    and litres → MATCH with the admin's name. **SOS**: an SOS sent by the customer appeared **live** (toast, no
    reload), with the phone and map links, and was resolved with a note. Requests: a stuck SEARCHING request was
    opened from the filtered list (timeline, offers, "who did what"); Cancel needs a reason; cancelled with fee 0
    and the "Hamraah support" reason; Back kept the filter. **CSV**: requests (fuel filter) and users (search
    "ayesha"). Block → that user cannot log in (403) → unblock. Reviews and leaderboard. No sideways scroll at
    390 px.
  * **Rejected → re-submitted**: the admin revoked the pump's approval with a long reason (typed in full, which the
    focus fix made possible); the pump saw the reason, onboarding opened on the document step, and a new upload
    put it back to **Pending**.
  * **Seeded partner (Tariq, PSO Blue Area)**: dashboard stats and recent jobs; My providers (Usman, online, 4.8,
    online filter); jobs filtered by service and date from the URL, search with no match → empty state; job
    detail (timeline, provider, customer name **without the phone**, the reviewed receipt); **invoice PDF**;
    earnings (split, 7 / 30-day bars, per provider); business profile (map, services, Save disabled until
    changed); no sideways scroll at 390 px on all five pages.
  * Smoke test of the Day 8 / Day 10 pages after the shared changes: customer dashboard, vehicle form (typing in
    a later field keeps the focus there), requests; provider dashboard, earnings chart, and
    `/provider/jobs?service=FUEL` (400 before Day 11).
* Found and fixed during the check: the dialog focus bug and the dark-mode navy (see the course outline section
  above); chart day labels were cut off in the 30-day view (now every 5th label may spill over its neighbours).

## Day 12 checks

* `npm run lint`: 0 warnings. `npm run build`: passes (the page is its own lazy chunk, about 22 kB JS and 7 kB
  CSS). Backend: lint clean, 449 unit tests, 61 e2e tests and Newman (270 requests, 412 assertions, 0 failures)
  pass. `ml-service`: 27 pytest tests pass.
* Full chain on test ports: ML service on 8100 with a **fake YOLOv8 ONNX model** (3 classes, built by the tests'
  `build_fake_model()`), backend on 4100 (`hamraah_test`, no Gemini key), the production build served on 5174,
  headless Edge. 34 checks passed, no console errors:
  * **Ready** (23): dashboard quick action and sidebar link; "Detector ready" pill; the guide has 13 lights; two
    file inputs, the camera one with `capture="environment"`; `backend/postman/sample-dashboard.jpg` uploaded →
    the canvas is painted and as wide as the photo; 3 cards in severity order; the SERVICE_SOON headline; the
    rules' explanation; pill colours `rgb(202, 138, 4)` (yellow) and `rgb(14, 165, 233)` (sky); the scan in the
    history; hovering a card highlights its box; **Book this service** opens the wizard with MECHANIC, problem
    OTHER and the notes filled in, and the "Filled in from your warning-light scan" note; no sideways scroll at
    390 px.
  * **Service dropped during a scan** (3): the friendly 503 message, then the "offline" banner by itself.
  * **ML service stopped** (4) and **running without a model** (4): the grey "offline" and blue "still being
    trained" banners, no upload box, the guide still there.
* Found and fixed during the check: the summary and the cards ignored their tone (the default `--tone` came
  after the tone classes in the SCSS; the tone classes are now last); box labels covered each other when two
  lights were close (labels now try above, below, then inside the box); the legend pills wrapped on narrow screens.

## Day 13 checks

* `npm run lint`: 0 warnings. `npm test`: **36 tests in 5 files** pass. `npm run build`: passes; the main chunk is
  about 404 kB (132 kB gzip), each portal is its own chunk, and the service worker precaches 64 files.
  Backend: lint clean, 482 unit tests, 67 e2e tests and Newman (274 requests, 421 assertions, 0 failures) pass.
  `ml-service`: 27 pytest tests pass.
* **Every page, both themes, three widths:** headless Edge against a test copy of the backend (port 4100,
  `hamraah_test`) opened 39 pages (public, customer, provider, partner, admin) in light and dark mode at 360, 768
  and 1280 px (234 loads). Each load checked: no sideways scroll, no crash, no console error, its own title, a
  skip link and one `<main>`. **axe-core** (WCAG 2.1 A + AA) ran at 1280 and 360 px.
  * First run: 33 colour-contrast problems, 2 links in sentences without an underline, 4 wrong ARIA attributes,
    a 12 px sideways scroll on the landing page at 360 px.
  * After the fixes: **0 axe violations, no sideways scroll** on any page. The only console message is the
    expected 410 of the expired demo share link, which shows the friendly "Trip ended" card.
  * The screenshots also showed two older layout bugs, now fixed: the admin Requests filters were stacked in a
    column at every width, and the closed phone drawer threw a shadow on the page edge.
* **Keyboard:** Tab never enters the closed drawer; opening it sets `aria-expanded="true"` and focuses "Close
  menu"; Escape closes it and focus returns to "Open menu".
* **Lighthouse** (landing page, production build, headless Edge):

  | Run (median of 3) | Performance | Accessibility | Best practices | SEO |
  |---|---|---|---|---|
  | Before Day 13 (mobile) | 68 | 96 | 96 | 91 |
  | **Mobile** (slow 4G, mid-range phone) | **96** (95-98) | **100** | **100** | **100** |
  | **Desktop** | **100** | **100** | **100** | **100** |

  Mobile: first and largest paint 1.1 s, total blocking time 230 ms, layout shift 0. The biggest gains were the
  lazy portals (the landing page no longer downloads the dashboards) and the preloaded fonts (no late font swap).

## UI animations checks

* `npm run lint`: 0 warnings. `npm test`: **44 tests in 7 files** pass (new: `Reveal.test.jsx`,
  `useCountUp.test.jsx`, one more `StatusTimeline` test). `npm run build`: passes.
* **In the browser** (headless Edge, production build against the test backend on port 4100): 41 checks pass,
  e.g. the hero lights drift and the shapes float, the facts count up to `15 km | 45 s | 24/7`, the feature
  cards are hidden before scrolling and appear with delays 0 / 0.07 / 0.14 / 0.21 s, a hovered service card
  reads `translateY(-8px) scale(1.02)` with the border spinning, the glow on and the icon bouncing, the button
  shine and `scale(0.97)` press, the sidebar highlight moves 0 → 154 px, the admin tabs underline slides, a
  keyboard-focused KPI card lifts, the modal scales in, the route fades in, the theme switch uses one view
  transition. With reduced motion: final numbers at once, nothing hidden, no endless animation. Layout shift
  on the landing page 0.0001, customer pages 0.007; no sideways scroll at 360 and 390 px; no console errors.
* **Lighthouse** (landing page, production build, headless Edge):

  | Run | Performance | Accessibility | Best practices | SEO |
  |---|---|---|---|---|
  | Before the animations (mobile) | 96-98 | 100 | 100 | 100 |
  | First animated build (mobile) | 76-81 | 100 | 100 | 100 |
  | **Final (mobile)**, 4 runs | **93-98** (median 96) | **100** | **100** | **100** |
  | **Final (desktop)** | **100** | **100** | **100** | **100** |

  Final mobile: first and largest paint 1.1 s, total blocking time 200-300 ms, layout shift 0. `/login` on
  mobile: 91-93 (92 before). Two problems were found with a Chrome performance trace and fixed:
  * **Largest paint 3.6 s → 1.1 s.** The headline and the paragraph faded in from `opacity: 0`, and the browser
    does not count text as painted while it is invisible. They now rise from 35 % opacity (`rise` in
    `Hero.module.scss`), so they are painted, and readable, in the first frame.
  * **Blocking time 450 ms → 200-300 ms.** `useInView` stored the element with `setState` inside the ref.
    React then rendered every `<Reveal>` a second time, synchronously, during the first render of the page
    (one long task). The ref now starts the observer directly and returns the cleanup.

## Logo + sidebar animations checks

* `npm run lint`: 0 warnings. `npx prettier --check`: clean. `npm test`: **57 tests in 10 files** pass (new:
  `BrandLogo.test.jsx` (logo + `hideBootScreen`), `Sidebar.test.jsx` (collapse button, tooltips),
  `parseCountable.test.js`; `useCountUp.test.jsx` rewritten for the ref version). `npm run build`: passes. No
  orange in the built CSS / JS.
* **In the browser** (headless Edge, production build against the test backend on port 4100): **47 checks
  pass**, no console errors. For example: the start-up screen's background is there at once while the logo waits;
  after 1 s the frame and the H draw (`hm-draw`), the dot pops and the road moves; it fades out and is removed
  after React paints; on a fast load no loader flashes, on *Slow 3G* the logo appears and draws. The logo ring
  pulses, the shine sweeps, the letters start 0.15 / 0.195 / 0.24 … 0.42 s, the dot drops and bounces, hover
  gives a 3D `matrix3d`, the road moves on the landing page and under the login logo. The sidebar slides in, its
  items start 0.16 / 0.205 / 0.25 s, the pill slides 0 → 205 px with the bar stretching, a hovered link reads
  `translateX(4px)` with glow 1, the shine swept and the icon wiggling. The KPI numbers are caught mid-count
  (`37 | 4 | … | PKR 15,657.91`) and land on the real values (`41 | 5 | 1 | 1 | PKR 17,507.57 | PKR 1,126.95 | 3
  | 11`). A test SOS alert makes the bell wiggle (7 → 8 unread) and the badge pop (the alert is resolved again
  afterwards). Collapse: the edge goes 264 → 80 px with only `translateX(-184px)` / `translateX(184px)`, the
  icons stay at x = 40, labels and word mark fade to 0, the tooltip reads "Overview", the page follows
  (`page-follow-left`, content 264 → 80 px), no sideways scroll; the state survives a reload; expand returns to
  264 px (`page-follow-right`). Layout shift on the admin dashboard 0.006-0.018. Phone (390 px): the drawer
  slides over a `blur(4px)` backdrop, the items stagger, no Collapse button. Reduced motion: no endless
  animation, the start-up screen still goes away.
* **Lighthouse** (landing page, production build, headless Edge):

  | Run | Performance | Accessibility | Best practices | SEO |
  |---|---|---|---|---|
  | Before this round (mobile) | 93-98 (median 96) | 100 | 100 | 100 |
  | Start-up logo shown at once (mobile), 3 runs | 85-88 | | | |
  | The same build without the start-up screen (mobile), 3 runs | 98 | | | |
  | **Final (mobile)**, 3 runs, CPU slowdown calibrated (see below) | **98-99** | **100** | **100** | **100** |
  | `/login` final (mobile, calibrated) | 93 | | | |
  | Desktop, start-up logo shown at once (full-speed CPU) | 99 | | | |

  **Largest paint 3.5 s → 1.1 s.** When the start-up logo was painted at once, the page's first paint (the logo,
  0.17 s) came well before its largest paint (the hero text, after React). Lighthouse then simulates a slow phone
  for everything in between, and the largest paint became 3.5 s. Now the start-up screen's background covers the
  page from the first frame, but the logo waits 1 s before it fades in (`--hm-boot-wait`). On a fast load React is
  ready first, first paint = largest paint = 1.1 s again, and no loader flashes; on a slow network the logo still
  draws itself.

  **Calibrated runs:** halfway through the checks the laptop ran on battery (under 25 %) and Windows slowed the
  CPU: Lighthouse's CPU benchmark fell from 1,040-1,530 to 250-290, and Lighthouse warned that "the tested device
  appears to have a slower CPU than Lighthouse expects". The same build that scored 98 earlier then scored 69, so
  those runs measured the laptop, not the page. Lighthouse's default 4× CPU slowdown on a 1,000-1,500 machine
  simulates a phone of about 260-375; the slowed laptop (≈ 270) already is that phone, so the final mobile runs use
  `--throttling.cpuSlowdownMultiplier=1`. The desktop preset cannot be calibrated this way (it already uses 1×), so
  the desktop number above is the last run at full CPU speed. Final mobile: first and largest paint 1.07-1.10 s,
  blocking time 38-154 ms, layout shift 0.

## 3D icons + 3D logo checks

* `npm run lint`: 0 warnings. `npx prettier --check`: clean. `npm test`: **68 tests in 12 files** pass (new:
  `components/Icon3D/Icon3D.test.jsx` – every mapped name exists, fixed size, decorative by default, the
  on-screen float with a fake IntersectionObserver, the StatCard slot, the step icons; and
  `hooks/useSlidingIndicator.test.jsx`). `npm run build`: passes; the 51 WebP files are separate hashed files
  (none inlined into the JavaScript), the service worker precaches them. No orange in the built CSS / JS.
* **In the browser** (headless Edge, production build against the test backend on port 4100): **14 checks**
  pass, no console errors: 19 icons on the landing page, all with a fixed size and none broken; 10 feature cards
  (with Live tracking and Top providers); off screen an icon stands still, on screen it floats with its shadow;
  a hovered card tilts its icon (`matrix3d`); the logo has 9 layers and 7 gradients; the favicon is the 3D mark;
  admin: 18 icons, 10 of 10 sidebar links with a 3D icon, the icon column still at x = 40; the notifications
  show a 3D icon per type; the booking wizard has 7 step icons, provider onboarding 5; no sideways scroll on a
  phone. The last round's 47 logo + sidebar checks still pass.
* **Fixed while checking:**
  * **Sidebar pill on a direct load** (from the last round): opening e.g. `/admin/receipts` straight from the
    address bar left the pill on "Overview". While the menu items slide in they are transformed, and a
    transformed element becomes the `offsetParent` of its link, so `link.offsetTop` read 0. `offsetWithin()` now
    adds up `offsetTop` along the `offsetParent` chain up to the menu (test: `useSlidingIndicator.test.jsx`).
  * **The logo dot restyled the whole page 60 times a second** (also from the last round, found with
    Lighthouse's *non-composited animations* audit). The dot had two animations on the same property
    (`dot-in` and `dot-bounce` both on `transform`), so Chrome could not give the bounce to the GPU and ran it on
    the main thread forever: 181 style recalculations in 3 idle seconds. The bounce now moves `translate`
    instead: 55 recalculations in 3 s, and adding 19 floating icons costs no extra style time.
  * **Floating icons slowed the page load:** with all 19 landing icons floating from the first second (most of
    them far below the fold), the blocking time on a 2× slowed CPU went from 60-430 ms to 550-750 ms (the extra
    GPU layers). Now the float only runs while the icon is on screen: 140-180 ms, the same as before the icons.
    The float keyframe also uses a plain `-8%` instead of `var()`, so the browser can run it on the GPU.
* **Lighthouse** (production build, headless Edge, the build before this round vs this round, run one after the
  other):

  | Run | Before (last commit) | This round |
  |---|---|---|
  | Landing, mobile, 5 runs each (calibrated) | 87-100 (median 99) | 71-100 (median **99**) |
  | `/login`, mobile (calibrated), 2 runs each | 93, 93 | **93, 93** |
  | Landing, desktop preset, 2 runs each | 100, 78 | **99, 99** |
  | Landing, all categories (calibrated) | | Performance **100**, Accessibility **100**, Best practices **100**, SEO **100** |

  Layout shift 0 on mobile, 0.002 on desktop (the same as before), so the fixed icon sizes work. The laptop was
  again slowed (Lighthouse CPU benchmark 430-930 instead of 1,000-1,500, other apps busy), so the mobile runs
  use `--throttling.cpuSlowdownMultiplier=1.2` and the old and new builds were measured in turn under the same
  conditions; the single 71 was a run where the benchmark dropped to 433.

## 3D charts checks

* `npm run lint`: 0 warnings. `npx prettier --check`: clean. `npm test`: **75 tests in 13 files** pass (new:
  `components/BarChart/BarChart.test.jsx` – the heights and the stagger number of each bar, one part per series
  with a value, the screen-reader text and a tooltip that lists the zeros too, one tab stop with the arrow keys /
  Home / End, the edge bars, the empty text, and the tube list with its 3D icons). `npm run build`: passes; no
  orange in the built CSS.
* **In the browser** (headless Edge, production build against the test backend on port 4100, data from
  `npm run seed:demo -- --reset`): **20 checks** pass, no console errors:
  * admin "Requests per day": 7 bars, a different total every day; in a short window the chart waits below the
    fold (`animation-play-state: paused`) and grows when scrolled to, with delays 0.1 s, 0.17 s, 0.24 s …; the
    colours are `#16a34a` / `#2563eb` / `#64748b`; the side face is `skewY(-45deg)`, the top face `skewX(-45deg)`,
    the floor a 3D matrix; hover lifts the bar by 6 px and dims the others to 0.6; the tooltip reads e.g.
    *Thursday, 17 December | Completed 6 | Still open 1 | Cancelled 1 | (8 booked)*; the tooltip of the tallest
    bar is not cut off; the keyboard moves between the bars with one tab stop;
  * service mix: 5 services with 3D icons and filled glossy tubes; top providers as tubes;
  * provider earnings: a week (8 dates, because a rolling 7 days touches 8 calendar dates) and a month (31 thin
    bars, depth 4 px); the commission split tube and the 3D service icons; provider reviews and the customer
    leaderboard as tubes; partner earnings: stacked navy / royal blue / sky bars and the split tube;
  * phone (390 px): no sideways scroll, depth 6 px (3 px for a month); dark theme; **reduce motion**: no grow or
    fill animation, bars at full height.
* **Fixed while checking:**
  * **CSS Module class names with a digit:** the first version called the chart class `.chart3d`. With
    `localsConvention: camelCaseOnly` it becomes `chart3D`, so `styles.chart3d` was `undefined` and the chart had
    no class (the same trap as `.icon3d` in the last round). Renamed to `.chart`; the test now fails if any
    class in the chart is `undefined`.
  * **Tube colour vs CSS order:** `.hm-tube-fill` reads its colour as `var(--hm-tube-color, var(--bs-primary))`,
    so a page's colour wins whatever order the CSS files load in.
  * **Leaderboard layout shift** (older than this round, but it kept the page under 90): the three badge cards
    ("Fastest Rescuer" …) appeared only after the data arrived and pushed the whole leaderboard down. Three
    placeholders of the same height now keep their place: layout shift **0.656 → 0.009**, Lighthouse 77 → 100.
* **Lighthouse** (production build, headless Edge; the signed-in pages with Lighthouse's Node API on the page
  puppeteer signed in; mobile, `--throttling.cpuSlowdownMultiplier=1.2` because the laptop was slowed):

  | Page | Before (older build) | This round |
  |---|---|---|
  | Landing, mobile, 2 runs each | 99, 100 | **99, 99** |
  | `/login`, mobile | 93 | **93** |
  | Landing, desktop preset | 99 | **99** |
  | `/admin` (3D chart + tubes) | | Performance **100**, Accessibility **100**, Best practices **100** |
  | `/provider/earnings` (week / month) | 94 | **93-94** / **94**, Accessibility 100 |
  | `/provider/reviews` | | **95**, Accessibility 100 |
  | `/partner/earnings` | 97 | **96-97**, Accessibility 100 |
  | `/customer/leaderboard` (week / month) | 77 | **100 / 100**, Accessibility 100 |

  The earnings pages keep the small layout shift they already had (0.11-0.16: the footer and the KPI row move
  when the data arrives; the same in the older build).

## Voice booking fix checks

* **Bugs found:** the place was read wrongly for Roman Urdu sentences with the place before *mein* / *ke paas*
  (`"Battery dead hai G-9 mein"` gave `"dead hai G-9"`): both rule copies now walk backwards from the marker and
  stop at the first word that cannot be part of a place. "Fill the form" ignored the live (interim) words, a mic
  session started after typing threw the typed text away, and Chrome on Android doubled phrases (the hook added
  `event.resultIndex` onwards; it now rebuilds the text from all results).
* `npm run lint`: 0 warnings. `npm test`: **115 tests in 16 files** (new: 17 parser, 16 hook, 7 panel tests).
  Backend: 510 unit tests (new: the three example sentences in both language settings, Urdu script, places).
* **In the browser** (headless Chrome with a fake microphone, production build against the test API on port 4100
  without a Gemini key): **20 checks** pass: the real Chrome API starts and shows *Listening… speak now*; the
  chips fill the box; *Front left tyre is flat near Faisal Mosque* → tyre, Front left, Puncture, place; typed
  *Petrol khatam ho gaya hai* → fuel; *Battery dead hai G-9 mein* → battery + place; Urdu script → mechanic,
  Engine won't start; the voice-intent request blocked → filled by the offline rules; a scripted recogniser shows
  the live words and the not-allowed help.

## Maps fix checks

* **What changed:** one `components/maps/` module (Leaflet CSS imported once, OSM tiles from
  `tile.openstreetmap.org` with attribution, dark tiles by a filter on the tile layer only, a divIcon default pin so
  Vite never shows a broken marker image, `MapAutoResize`). The location picker (booking, tow drop-off, partner
  registration and business profile) has a Pakistan-only place search, "Use my location" with a clear message and
  a fallback pin at F-7 Markaz, click or drag to set the point, and the Nominatim address + coordinates under the
  map ("Use the pin's address" fills the booking address). Tracking maps: the Recenter button is always shown;
  the admin live map got gliding markers and "Fit all".
* `npm run lint`: 0 warnings. `npm test`: **127 tests in 18 files** (new: 6 Nominatim client, 6 search/hook).
* **In the browser** (headless Chrome, production build against the test API on port 4100, real OSM tiles and
  Nominatim): **72 checks** pass. For every map (booking picker, request tracking, provider active job,
  share-trip page, admin live map, partner picker): real height, attribution, `leaflet.css` loaded once, no
  broken marker images, tiles cover ≥ 95 % of the box. Plus: GPS allowed → pin + "±25 m" + address
  (*Srinagar Highway, G-9/4, Islamabad*); GPS blocked → the how-to-allow message and the pin at F-7 Markaz; click
  and drag move the pin; search *Faisal Mosque* → pin at 33.730, 73.037; wizard step back/forward, sidebar
  collapse/expand and 360 px all without grey tiles; dark tiles only in dark mode; tracking: blue route line,
  every marker in view, drag away → Recenter brings the trip back, the demo drive glides the provider marker
  (20 positions in 4 s); Enter in the partner search does not submit the registration form.

## Video backgrounds checks

* **What changed:** one `VideoBackground` component plays a muted, looping, graded clip behind the landing hero and
  the banners of the admin ("Platform overview"), customer, provider and partner dashboards. The poster (the loop's
  first frame) shows at once, the video is only created after the page has loaded and the browser is idle, fades
  in when it really plays, and pauses when scrolled away or when the tab is hidden. Reduced motion, data saver,
  3G-or-slower and cellular connections keep the poster only. Hero: navy overlay darkest behind the text, a
  vignette, the faint grid kept above the video, a frosted glass card that tilts in 3D with the mouse (with a glare),
  chips that float and shift with the tilt, light scroll parallax, a blue-grey fog icon (was yellow), and
  "How it works" opens a dialog with a placeholder demo video. Banners: navy -> royal blue overlay (blue-green
  for an online provider); text, Live dot and buttons stay on top.
* **The clips** (`public/videos/`, sources and licences in `public/videos/README.md`): free Mixkit / Pexels footage,
  cut to seamless loops (last second cross-fades into the first), graded cool navy/blue (no orange), no audio,
  WebM + MP4 + WebP poster. Hero 11.5 s: 1080p 2.1 MB WebM / 2.4 MB MP4, 720p 1.3 / 1.4 MB. Banners 8-11 s, 720p,
  0.6-2.7 MB each. The partner clip's fuel-brand signs were removed (moving `delogo` boxes).
* `npm run lint`: 0 warnings. `npm test`: **140 tests in 20 files** (new: 11 video background, 2 tilt).
  `npm run build` passes; the service worker precaches none of the videos.
* **In the browser** (headless Chrome, production build against the test API on port 4100): **79 checks** pass.
  Landing: the poster is preloaded (one file: 1080p on desktop, 720p at 360 px), the video plays and fades in fully,
  muted + loop, CLS 0.0000 through poster -> video, the grid is above the video, headline and buttons on top, the
  card tilts with the mouse and goes flat when it leaves, scroll parallax moves video and card, paused off-screen
  and in a hidden tab (and plays again), the demo dialog plays its video and Escape closes it, no console errors;
  360 px: 720p clip, no sideways scroll, no tilt on touch; reduced motion / Slow 3G / data saver: poster only and no
  video file downloaded. Each dashboard (admin, customer, provider, partner): the right clip plays, title + Live
  dot + buttons stay on top and clickable, video under the banner lights, paused when scrolled away, 360 px plays
  with no sideways scroll, no console errors.
* **Lighthouse** (Lighthouse 13, production build, headless Chrome): landing **mobile 99** (LCP 1.1 s, TBT 70 ms, CLS 0),
  **desktop 95** (LCP 0.4 s = the hero poster, CLS 0.002); accessibility, best practices and SEO 100. Dashboards
  (logged in): customer and admin **desktop 100** (LCP 0.4 s); **mobile 82-84** with LCP 0.9 s. The mobile score is
  held back by Total Blocking Time (670-740 ms): the dashboards' own first render, measured the same with the
  video switched off (81-90), not by the video.
* **Bug found and fixed:** on a phone the banner `<video>` became the Largest Contentful Paint (0.9 s -> 1.9 s on
  the admin dashboard) although it shows the same picture as the poster: Chrome rounds an image's area to whole
  pixels but not a video's, so the video was a few px² "larger". The video is now inset by 1 px; the
  PerformanceObserver then reports only the poster.

## Professional tables checks

* **What changed:** the nine list pages (admin Requests, Users, Approvals, Reviews, Fuel receipts, SOS centre;
  customer My requests; provider My jobs; partner Jobs) share one table, one drawer, live badges, status chips with
  counts, date presets, active-filter chips, relative times, avatars, 3D service icons and pagination with a page
  size. The whole app got a top progress bar and a Ctrl+K command palette. See *Professional tables, drawers, live
  statuses, command palette* above.
* `npm run lint`: 0 warnings. `npm test`: **175 tests in 27 files** (35 new: DataTable 6, Drawer 5, FilterChips +
  ActiveFilters + Pagination 7, CommandPalette 5, useKeyedFetch 2, progress 4, list utils 6). `npm run build` passes
  (the palette and the mini map are their own chunks).
* **In the browser** (headless Edge, production build against the test API on port 4100 with the seeded test
  database, axe-core 4.14):
  * **Every list:** the header sticks under the top bar (64 px), the table fits at 1366 px with the last column
    visible, and sorting by a column sets `?sort=…&order=…` and `aria-sort`.
  * **Drawer:** a click on a row opens it (`?id=…`, focus inside, page scroll locked). Esc closes it and removes
    `?id=`, and a deep link opens it again.
  * **Filters:** a status chip filters while the other counts stay. The 30-day preset shows its active-filter chip,
    and **Clear all** removes everything. No console errors on any list.
  * **Live:** a booking made through the API appeared at the top of the admin list with the flash and a
    **Searching** badge. Cancelling it turned the badge into **Cancelled** without a reload.
  * **Ctrl+K:** "ayesha" lists her requests, "See all 17 matching requests" and her user account. "sos" + Enter
    opens the SOS centre.
  * **Phone (390 × 844):** 20 cards, the "Sort by" select, no sideways scroll, and a full-width drawer.
  * **Indicators:** the sidebar pill, the chip pill and the current-page square sit exactly on the active item
    (0 px off) after loading, a chip click (the pill slides), a page change, a sidebar link and a window resize.
* **axe-core: 0 violations** on every list, every drawer and the palette. Fixed on the way:
  * the drawer was an `<aside>` with `role="dialog"`, and its `<header>` / `<footer>` became extra page landmarks
    once portaled to `<body>` (now plain `div`s);
  * the "Search" button, the palette input, the SOS phone links and the notification bell had a name that did not
    match what is on screen, or no name;
  * the actions column of Users had an empty header (now a visually hidden "Actions").
* **Lighthouse 13** (production build, logged in):
  * **Desktop**, all nine lists: performance **91-100**, accessibility **100**, best practices **100**. Two
    exceptions:
    * **SOS centre accessibility 97:** two map pins of alerts at almost the same place overlap (`target-size`).
      Every alert is also a full-size table row, which WCAG 2.5.8 accepts as the equivalent control.
    * **Provider best practices 96:** the provider portal asks for the location when it loads (`geolocation-on-start`),
      because an online provider shares its position. This was already the case before this round.
  * **Mobile:** accessibility **100**, best practices 100 (provider 96, for the same reason), performance **73-87**
    (admin requests 85-87, customer 81-83). Total Blocking Time is what holds it back: the start-up of the whole
    signed-in app on a 4× slower CPU (React, router, Redux, axios: the main chunk), measured the same way on the
    dashboards in the last round (82-84). It was **77-80 before the two performance fixes below**.
* **Bugs found and fixed in the checks:**
  * **Clipped columns:** at 1366 px the table was wider than its frame, so Price and Created were cut off by
    `overflow: clip`. Now the first column shrinks, and its text ends in "…".
  * **Last-column tooltips** ("exact time") went past the right edge. They are now anchored to the right.
  * **Invisible current page:** the current-page square was never placed on first load, so the white "1" was
    invisible until another page was chosen. The page numbers mount only when the data arrives, and the hook's ref
    had already been read. `useFlipIndicator` now keeps a callback ref in state (test added).
  * **Performance:**
    * `formatDateTime` built a new `Intl.DateTimeFormat` on every call (~200 ms at 4× CPU for one page of
      relative times). The formatters are now built once.
    * Both sliding indicators read the layout during React's commit and wrote between two reads, which forced two
      full layouts of ~330 ms each (4× CPU). They now read first, then write, inside a `ResizeObserver` callback,
      after the browser's own layout. Forced layouts went from ~1.7 s to 22 ms.
  * **Progress bar flashing:** background polls (SOS every 30 s, the dashboard) made it flash. Now only GET calls
    within 2 s of a click, a key press or Back start it.

## Credits

* **3D icons:** [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji), Copyright (c) Microsoft
  Corporation, **MIT licence**. 51 icons, converted to 128 px WebP. The full licence text and the list of icons
  are in `src/assets/icons3d/README.md`.
* **Small UI icons:** [Bootstrap Icons](https://icons.getbootstrap.com/) (MIT).
* **Background videos:** [Mixkit](https://mixkit.co/) clips #11, #34559, #7920, #13270 and #36173
  ([Mixkit Free License](https://mixkit.co/license/#videoFree)) and "Bustling Nighttime Gas Station Scene" by
  David Pickup on [Pexels](https://www.pexels.com/video/bustling-nighttime-gas-station-scene-29340027/)
  ([Pexels License](https://www.pexels.com/license/)). No attribution is required by either licence; links to each
  clip are in `public/videos/README.md`.
* **Map tiles and addresses:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (tiles
  from the OSM tile server, addresses from [Nominatim](https://nominatim.org/), both used within their usage
  policies).
