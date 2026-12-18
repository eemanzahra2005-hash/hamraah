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
```

Demo logins (password `Demo@123` for all of them): `admin@hamraah.pk`, `ayesha@hamraah.pk` (customer),
`usman@hamraah.pk` (provider), `tariq@hamraah.pk` (partner). In development the login page shows buttons that fill
these in.

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5173 (fixed: the backend allows CORS only for this origin) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | oxlint (React hooks rules) |
| `npm run format` | Prettier on `src/` |

### Environment (`.env`, never committed)

| Variable | Example | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:4000/api` | Base URL of every REST call (axios instance) |
| `VITE_SOCKET_URL` | `http://localhost:4000` | Socket.io server for live updates |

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
  app/store.js           Redux Toolkit store
  features/              Redux slices: auth, bookings, vehicles, notifications (Day 8)
  context/               ThemeContext / ThemeProvider, ToastContext / ToastProvider, SocketContext / SocketProvider,
                         ProviderContext / ProviderProvider (Day 10: online switch, GPS, job offers)
  hooks/                 useLocalStorage, useDebounce, useOnlineStatus, useGeolocation, useTheme, useToast,
                         useSocket + useSocketEvent, useSpeechRecognition (Day 8), useRequestTracking (Day 9),
                         useWatchPosition, useLocationSync, useCountdown, useProvider (Day 10)
  routes/                AppRoutes, ProtectedRoute, RoleRoute, GuestRoute
  layouts/               PublicLayout, AuthLayout, DashboardLayout
  components/            Reusable UI, each with its own *.module.scss
                         (Day 9: TrackingMap = the Leaflet map, LiveTracking = map + ETA side panel;
                          Day 10: CountdownRing = the 45 s SVG ring, BottomNav = the phone tab bar)
  pages/                 Landing (5 sections), Auth (Login, Register), dashboards (4 roles), NotFound
    customer/            Day 8: booking/ (wizard + 7 steps + voice), request/ (request page cards,
                         Day 9: DemoSimulation), Requests, RequestDetail, Vehicles, Contacts, Wallet, Profile,
                         Leaderboard
    Track/               Day 8: public share-trip page (/track/:shareToken); Day 9: live map
    provider/            Day 10: ProviderShell, ApprovalGate, ApprovalStatus, Dashboard, IncomingOfferModal,
                         OnboardingWizard, DocumentSlot, WorkDetails, Jobs, Earnings, Reviews, Profile,
                         job/ (ActiveJobPage, JobActions, JobPayment, jobSteps)
  config/                roles, sidebar navigation, service icons / landing features,
                         booking (Day 8: limits and options from the DTOs), requestStatus (Day 8),
                         providerDocuments + receipt (Day 10: upload rules that mirror the backend)
  utils/                 validators (mirror the backend DTOs), formatting, paymentPreference (Day 8),
                         browserNotify + invoice (Day 10)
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
  message, and typing in the same box still works.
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

## Files to read first (viva)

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
