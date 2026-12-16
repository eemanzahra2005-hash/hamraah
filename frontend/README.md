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
  app/store.js           Redux Toolkit store
  features/              Redux slices: auth, bookings, vehicles, notifications (Day 8)
  context/               ThemeContext / ThemeProvider, ToastContext / ToastProvider, SocketContext / SocketProvider
  hooks/                 useLocalStorage, useDebounce, useOnlineStatus, useGeolocation, useTheme, useToast,
                         useSocket + useSocketEvent, useSpeechRecognition (Day 8)
  routes/                AppRoutes, ProtectedRoute, RoleRoute, GuestRoute
  layouts/               PublicLayout, AuthLayout, DashboardLayout
  components/            Reusable UI, each with its own *.module.scss
  pages/                 Landing (5 sections), Auth (Login, Register), dashboards (4 roles), NotFound
    customer/            Day 8: booking/ (wizard + 7 steps + voice), request/ (request page cards),
                         Requests, RequestDetail, Vehicles, Contacts, Wallet, Profile, Leaderboard
    Track/               Day 8: public share-trip page (/track/:shareToken)
  config/                roles, sidebar navigation, service icons / landing features,
                         booking (Day 8: limits and options from the DTOs), requestStatus (Day 8)
  utils/                 validators (mirror the backend DTOs), formatting, paymentPreference (Day 8)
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
| `/provider` | `ProtectedRoute` + `RoleRoute(['PROVIDER'])` | Provider dashboard |
| `/partner` | `ProtectedRoute` + `RoleRoute(['PARTNER'])` | Partner dashboard |
| `/admin` | `ProtectedRoute` + `RoleRoute(['ADMIN'])` | Admin dashboard |
| `/customer/book` | customer (Day 8) | Booking wizard (`?service=FUEL`, `?vehicle=<id>`, `?voice=1` preselect) |
| `/customer/requests` | customer (Day 8) | My requests: status filter, search, pages (`?status=&q=&page=` in the URL) |
| `/customer/requests/:id` | customer (Day 8) | One request, live |
| `/customer/vehicles`, `/contacts`, `/wallet`, `/profile`, `/leaderboard` | customer (Day 8) | Vehicles, SOS contacts, wallet, profile, top providers |
| `/track/:shareToken` | – (public, Day 8) | What a family member sees from the shared link |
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
  (MATCH / MISMATCH / UNREADABLE). Full map tracking is Day 9: the page has a placeholder for it.
* **Notification bell** (`components/NotificationBell`): list + unread count from `GET /notifications/me`,
  new ones live from `notification:new` (polled every 30 s when offline). No pop-up when the page on screen
  already shows the change (the open request, or a wallet change on the wallet page).

**Backend change on Day 8 (small, one parameter):** `GET /api/requests/my` gained `?search=` (service name,
address, plate, make or model, `ILIKE`, max 60 characters) for the search box of "My requests". Files:
`backend/src/requests/dto/query-requests.dto.ts`, `requests.service.ts` (`paginate()`), one e2e test and one
Postman request.

**Fuel receipts:** the backend lets only the assigned **provider** upload the pump receipt
(`POST /requests/:id/fuel-receipt`), so the customer cannot fake their own. The customer page shows the OCR
result as soon as it exists.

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

## Files to read first (viva)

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
