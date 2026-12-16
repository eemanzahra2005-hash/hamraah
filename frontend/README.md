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
  app/store.js           Redux Toolkit store
  features/              Redux slices: auth, bookings, vehicles
  context/               ThemeContext / ThemeProvider, ToastContext / ToastProvider
  hooks/                 useLocalStorage, useDebounce, useOnlineStatus, useGeolocation, useTheme, useToast
  routes/                AppRoutes, ProtectedRoute, RoleRoute, GuestRoute
  layouts/               PublicLayout, AuthLayout, DashboardLayout
  components/            Reusable UI, each with its own *.module.scss
  pages/                 Landing (5 sections), Auth (Login, Register), dashboards (4 roles), NotFound
  config/                roles, sidebar navigation, service icons / landing features
  utils/                 validators (mirror the backend DTOs), formatting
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
| `*` | – | 404 |

After login, `GuestRoute` sends the user back to the page they wanted, if it belongs to their role, or else to
their role's home. Pages are loaded lazily (`React.lazy`), so Leaflet (~150 kB) only downloads when the partner
form shows its map.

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

## Files to read first (viva)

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
