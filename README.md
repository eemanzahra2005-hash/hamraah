<!-- Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C -->

# Hamraah – AI Road Companion

[![CI](https://github.com/eemanzahra2005-hash/hamraah/actions/workflows/ci.yml/badge.svg)](https://github.com/eemanzahra2005-hash/hamraah/actions/workflows/ci.yml)

**Rescue · Prevent · Protect.**

> Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
> CS-301L Full Stack Web Development Lab – Final Project

Hamraah is an on-demand fuel and roadside-assistance platform for Islamabad and Rawalpindi. When a car or bike
breaks down, the customer books **fuel delivery, a tyre fix, a battery jump-start, a mechanic or a tow** from a
phone. The nearest verified provider gets the job, drives there while the customer watches the live map, checks
the customer's one-time code on arrival, and is paid by wallet, card, mobile wallet or cash. Hamraah also tries
to **prevent** breakdowns (weather alerts, a dashboard warning-light scanner) and to **protect** the driver
(SOS button, trip-share link, emergency contacts).

The project has three parts, each in its own folder with its own README:

| Folder | What it is | Read more |
|---|---|---|
| [`backend/`](backend) | NestJS 12 REST API + Socket.io, PostgreSQL via TypeORM | [backend/README.md](backend/README.md) |
| [`frontend/`](frontend) | React 19 single-page app (and installable PWA) for all four portals | [frontend/README.md](frontend/README.md) |
| [`ml-service/`](ml-service) | Python FastAPI service that runs the trained YOLOv8n warning-light model | [ml-service/README.md](ml-service/README.md) |

Project documents (Day 14-15): [docs/AGILE.md](docs/AGILE.md) (backlog, user stories, sprints),
[docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) (10-minute viva demo) and [docs/VIVA_NOTES.md](docs/VIVA_NOTES.md)
(short notes for the viva).

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        R["React 19 app (PWA)<br/>Redux Toolkit · React Router<br/>Bootstrap 5 + Sass · Leaflet"]
        SW["Service worker<br/>(Workbox cache)"]
    end

    subgraph Server["NestJS 12 API (port 4000)"]
        API["REST controllers<br/>/api/*"]
        GW["Socket.io gateway<br/>rooms: user / request / admins"]
        G["Guards · Pipes · Filters<br/>helmet · CORS · rate limits"]
    end

    DB[("PostgreSQL<br/>TypeORM, 21 entities")]
    ML["ml-service (FastAPI, port 8000)<br/>YOLOv8n → ONNX Runtime"]
    EXT["Outside APIs<br/>OSRM roads · Open-Meteo weather<br/>Gemini (optional)"]

    R -- "HTTPS + JWT (axios)" --> API
    R <-- "WebSocket events" --> GW
    SW -. "offline copy of the app" .-> R
    API --> G
    API -- "SQL (transactions, locks)" --> DB
    GW --- API
    API -- "POST /predict (photo)" --> ML
    API -- "fetch with timeout + fallback" --> EXT
```

* The **browser** only talks to the NestJS API: REST calls with a JWT in the `Authorization` header, plus one
  Socket.io connection for live updates (new offers, status changes, the provider's position, notifications).
* The **API** owns all the rules: prices are always calculated on the server, every status change runs in a
  database transaction, and the socket events are sent only after the transaction commits.
* The **ml-service** is private to the backend. The browser never calls it; the backend sends the photo, adds the
  meaning and severity of each light, and saves the scan.
* Outside services (road routing, weather, Gemini) each have a timeout and an offline fallback, so the app keeps
  working without them.

## Features per portal

| Portal | Who | Main features |
|---|---|---|
| **Public** | Anyone | Landing page with services and prices, register (customer, provider or partner), login, the trip-share page `/track/:token` (live map without an account), 404 / 500 / offline pages, "Install app" button |
| **Customer** | Driver whose vehicle broke down | 7-step booking wizard with a live price quote, **voice booking** (Web Speech API + Gemini or keyword rules), live tracking map with ETA, OTP, cancel with fee warning, payment (wallet, card, JazzCash, Easypaisa, cash), PDF invoice, 1-5 star review, fuel-receipt OCR result, SOS with emergency contacts, trip-share link, vehicles, wallet, leaderboard, weather alerts, **dashboard warning-light scanner** |
| **Provider** | Fuel rider, mechanic, tyre / battery person, tow driver | Onboarding wizard with document uploads, approval gate, online switch with GPS every 5 s, incoming offers with a 45 s countdown, active job (on the way → arrived → OTP → in progress → complete), cash confirmation, fuel-receipt upload, earnings chart with the 10 % commission split, reviews |
| **Partner** | Petrol-pump or workshop owner | Business onboarding and documents, approval gate, its riders and mechanics, their jobs and earnings, CSV export |
| **Admin** | Platform administrator | KPI dashboard with charts and a live map, approvals with a document viewer, users, all requests with admin cancel, fuel-receipt OCR review, **prices and settings** (edited in one transaction), SOS alerts, flagged providers and reviews |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, Redux Toolkit, React Router 7, axios, Socket.io client, Bootstrap 5.3 + Sass + CSS Modules, react-leaflet (OpenStreetMap), vite-plugin-pwa (Workbox) |
| Backend | NestJS 12 (TypeScript), TypeORM, PostgreSQL, class-validator, @nestjs/jwt, @nestjs/throttler, @nestjs/schedule, Socket.io, Multer, pdfkit (invoices), tesseract.js (receipt OCR), helmet, Swagger |
| ML service | Python 3.11 / 3.12, FastAPI, ONNX Runtime, NumPy, Pillow; model trained with Ultralytics YOLOv8n in Google Colab |
| Testing | Jest + supertest (backend), Vitest + React Testing Library (frontend), pytest (ml-service), Postman / Newman, axe-core and Lighthouse for accessibility and performance |
| Tooling | oxlint, Prettier, Git and GitHub |

## How to run all 3 services

You need **Node.js 20.19+ or 22.12+** (tested on Node 24), **PostgreSQL** on port 5432, and **Python 3.11 or
3.12**. Open three terminals in the project folder.

```bash
# Terminal 1 – backend (http://localhost:4000/api, Swagger at http://localhost:4000/api/docs)
cd backend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env, then set DB_PASSWORD and the JWT secrets
npm run db:create           # creates hamraah_db if it does not exist
npm run seed:demo           # tables + the full demo data for the viva (safe to run again)
npm run start:dev

# Terminal 2 – warning-light detector (http://localhost:8000/docs)
cd ml-service
py -3.11 -m venv .venv      # once (3.12 works too)
.venv\Scripts\activate      # PowerShell; on macOS / Linux: source .venv/bin/activate
pip install -r requirements-dev.txt   # once
uvicorn app.main:app --port 8000

# Terminal 3 – frontend (http://localhost:5173)
cd frontend
npm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env
npm run dev
```

Terminal 2 is optional: without it every page still works and the warning-light page says the detector is
offline. The backend finds it through `ML_SERVICE_URL=http://localhost:8000` in `backend/.env`. If port 8000 is
already used by another program, start the detector on another port (`--port 8100`) and change
`ML_SERVICE_URL` to match.

**Demo data.** `npm run seed` creates the base data (prices, services, 35 demo accounts, finished jobs for the
leaderboard). `npm run seed:demo` does the same and adds the "busy day" for the viva: requests in every status,
receipts with OCR results, SOS alerts, notifications and warning-light scans. Both are safe to run again (nothing
is added twice). For a clean start before the viva, stop the API and run `npm run seed:demo -- --reset` (it
empties the database first and refuses to run when `NODE_ENV=production`). Set `DEMO_MODE=true` in `backend/.env`
so the customer can start the tracking simulation.

To try the **PWA** (install button, offline page, update toast) use the production build:
`cd frontend && npm run build && npm run preview` (http://localhost:4173; add that address to `CORS_ORIGINS`).

## Environment variables

Every folder has a `.env.example`. Copy it to `.env`; the real `.env` files are git-ignored and never committed.

**`backend/.env`** (checked at startup: a missing or wrong value stops the API with a clear list of problems)

| Variable | Example | Purpose |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | `localhost`, `5432`, `postgres`, …, `hamraah_db` | PostgreSQL connection |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | two different long random strings | Sign the 15-minute access and 7-day refresh tokens |
| `PORT` | `4000` | API port |
| `NODE_ENV` | `development` / `production` | `production` hides the details of 500 errors and demands secrets of 32+ characters |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated list of frontend addresses allowed by CORS and Socket.io |
| `ROUTING_PROVIDER` | `osrm` or `haversine` | Real road distances, or straight-line distances that work offline |
| `ML_SERVICE_URL` | `http://localhost:8000` | The warning-light detector; empty = the scan answers 503 and everything else works |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | empty | Optional AI for voice booking and light explanations; empty = offline rules |
| `DEMO_MODE` | `false` | `true` lets the customer and provider start the tracking simulation (for a demo) |
| `DB_NAME_TEST` | `hamraah_test` | Database used (and wiped) by the end-to-end tests |

**`frontend/.env`** (everything here ends up in the browser, so no secrets)

| Variable | Example | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:4000/api` | Base URL of every REST call |
| `VITE_SOCKET_URL` | `http://localhost:4000` | Socket.io server |
| `VITE_SITE_URL` | `http://localhost:5173` | Public address used in the Open Graph tags |

**`ml-service`** (optional environment variables, all have defaults)

| Variable | Default | Purpose |
|---|---|---|
| `MODEL_PATH` | `models/warning_lights.onnx` | The trained model |
| `CLASSES_PATH` | `models/classes.json` | Class names |
| `CONF_THRESHOLD`, `IOU_THRESHOLD`, `MAX_DETECTIONS` | `0.25`, `0.45`, `20` | Detection filters |

## Demo accounts

`npm run seed:demo` (in `backend/`) creates them. **The password of every demo account is `Demo@123`.** In
development the login page has buttons that fill these in.

One login per role for the viva:

| Role | Email | What to show |
|---|---|---|
| Admin | `admin@hamraah.pk` | Dashboard, approvals, prices, open SOS, receipt mismatches, live map, reviews |
| Customer | `ayesha@hamraah.pk` | Book fuel, live tracking, pay, invoice, rating, warning-light scan, wallet |
| Provider | `usman@hamraah.pk` | Approved fuel rider of PSO Blue Area: online switch, 45-second offer, OTP, complete, earnings |
| Partner | `tariq@hamraah.pk` | Approved petrol pump (PSO Blue Area) with its riders, jobs and a receipt mismatch |
| Pending applications | `asad@hamraah.pk` (petrol pump), `danish@hamraah.pk`, `owais@hamraah.pk` (providers) | For the admin's approval demo |

The demo seed also adds five customers with live requests (all `Demo@123`): `hina@` (searching for a mechanic),
`omer@` (battery accepted), `zainab@` (mechanic on the way, open SOS), `fahad@` (tyre fix, provider arrived) and
`mariam@` (tow in progress), all `@hamraah.pk`. The approved workshops are owned by `raheel@hamraah.pk`
and `zeeshan@hamraah.pk`; `npm run seed` prints every other demo account. (3D charts round) The 30-day
history for the charts adds three customers whose search is still open: `saad@`, `sana@` and `usama@`
(`@hamraah.pk`).

All demo people, businesses, phone numbers and plates are made up.

## Tests and checks

| Part | Command | Result (professional tables round) |
|---|---|---|
| Continuous integration | GitHub Actions, [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | backend, frontend and ml-service jobs on every push and pull request to `main` |
| Backend unit tests | `cd backend && npm test` | 517 tests in 52 files (8 for the seed history of the 3D charts round, 7 for the tables round) |
| Backend end-to-end tests | `cd backend && npm run test:e2e` | 78 tests on the real app and the `hamraah_test` database |
| Backend API tests | Postman / Newman, `backend/postman/` | 285 requests, 445 assertions |
| Frontend tests | `cd frontend && npm test` | 175 tests in 27 files (Vitest + React Testing Library): 36 on Day 15, then the UI rounds (animations, logo, 3D icons, 3D charts, voice, maps, videos) and 35 for the professional tables |
| ML service tests | `cd ml-service && pytest` | 27 tests |
| Lint | `npm run lint` in `backend/` and `frontend/` | 0 warnings |
| Accessibility | axe-core on 39 pages, light and dark, at 360 / 768 / 1280 px | 0 violations, no sideways scroll |
| Lighthouse (landing page) | production build, median of 3 runs | mobile 96 / 100 / 100 / 100, desktop 100 / 100 / 100 / 100 (performance / accessibility / best practices / SEO) |
| Full flow in a real browser (Day 15) | all 3 services together | book fuel → accept → prepay → demo drive → OTP → complete with receipt (OCR: MATCH) → pay → PDF invoice → 5-star review; scan of a dataset photo (tyre pressure + ABS); admin approval, price change, SOS resolved |

## Course outline coverage (whole project)

Each course topic, where to find it, and the day it was added. The READMEs of the three folders have a table per
day with the exact files.

| Course topic | Where it is used in Hamraah | Days |
|---|---|---|
| HTML5 and semantic markup | `<header>`, `<nav>`, `<main>`, `<aside>`, landmarks on every page, a skip link, labelled forms, `frontend/index.html` meta and Open Graph tags | 7-13 |
| CSS3: Flexbox, Grid, variables, pseudo-elements, filters, animation | `frontend/src/styles/main.scss` (`--hm-*` theme variables), `HowItWorks.module.scss` (`::before` / `::after`, counters), `Hero.module.scss` (filters), `StatusTimeline.module.scss`, `@keyframes` with `prefers-reduced-motion` | 7-13 |
| CSS3 transitions and animations (UI update) | `frontend/src/styles/_motion.scss`: card hover lift with an animated `conic-gradient` border (`::before` + `mask` + `@property`), scroll reveal with a Sass `@for` stagger, `:hover` / `:active` / `:focus-visible` / `:has()`, `prefers-reduced-motion`; route fade, count-up, sliding sidebar and tabs, pulses (see the frontend README, *UI animations*) | after 15 |
| SVG and CSS animation (logo + sidebar update) | `frontend/src/components/BrandLogo` (glowing ring, shine sweep, 3D hover tilt, letter-by-letter wordmark, bouncing dot, moving road line), the start-up screen in `frontend/index.html` (the logo draws itself with `stroke-dasharray` / `pathLength`), `frontend/src/components/Sidebar/Sidebar.module.scss` (slide-in, stagger, sliding pill with `translate` + `scale`, collapse with transforms + FLIP, blurred phone backdrop); bell wiggle, menu scale-fade, theme icon rotation, KPI count-up (see the frontend README, *Logo + sidebar animations*) | after 15 |
| 3D icons + 3D logo (UI update) | `frontend/src/components/Icon3D` (Microsoft Fluent Emoji 3D icons as 128 px WebP, `import.meta.glob`, fixed `width` / `height`, lazy loading, a shared IntersectionObserver so icons only float on screen), `.hm-icon3d` in `frontend/src/styles/_motion.scss` (soft `radial-gradient` shadow, float with `translate`, 3D tilt with `perspective` + `rotateX/Y` on card hover), `frontend/src/components/BrandLogo/LogoMark.jsx` (layered SVG badge: depth side, radial-lit face, bevel rim, gradient H, highlight); favicon and PWA icons regenerated from `public/logo.svg` (see the frontend README, *3D icons + 3D logo*) | after 15 |
| 3D charts + spread demo data (UI update) | `frontend/src/components/BarChart` (every bar an isometric 3D column: front face + `::after` side face with `skewY` + `::before` top face with `skewX`, a floor tilted with `perspective` + `rotateX`, bars that grow one by one with `--i` delays, hover / keyboard lift, glow and tooltip, roving tabindex), `frontend/src/styles/_charts3d.scss` (glossy 3D tubes for the service mix, leaderboard, reviews and progress bars), `backend/data/history.json` + `backend/src/database/history-plan.ts` (a pure function spreads 77 demo jobs over the last 30 days) | after 15 |
| Sass, Bootstrap 5, CSS Modules | `frontend/src/styles/_variables.scss` (custom Bootstrap build), every `*.module.scss` | 7-13 |
| Responsive design and dark mode | Bootstrap grid + media queries, sidebar drawer and bottom tab bar on phones; light / dark theme from `ThemeProvider` (checked at 360, 768, 1280 px) | 7-13 |
| JavaScript ES6+ | modules, async / await, destructuring, `AbortController`, `FormData`, Canvas, Geolocation, Web Speech API | 7-12 |
| React components, props, state, events | `frontend/src/components/*`, `pages/*` | 7-12 |
| React hooks and custom hooks | `useState`, `useEffect`, `useReducer` (booking wizard), `useRef`, `useMemo`, `useCallback`, `useSyncExternalStore`; custom hooks in `frontend/src/hooks/` (`useDebounce`, `useRequestTracking`, `useWatchPosition`, `useDocumentTitle`, `useInstallPrompt`, `useInView`, `useCountUp`, …) | 7-13 |
| Context API | `ThemeProvider`, `ToastProvider`, `SocketProvider`, `ProviderProvider`, `PartnerProvider` | 7-11 |
| Redux Toolkit | `frontend/src/app/store.js`, `features/*` slices with `createAsyncThunk` | 7-8 |
| React Router | `frontend/src/routes/AppRoutes.jsx`, `ProtectedRoute`, `RoleRoute`, `GuestRoute`, nested layouts, lazy portals | 7-13 |
| Forms and validation | `utils/validators.js` (same rules as the backend DTOs), booking wizard `validateStep()` | 7-11 |
| HTTP, REST, axios | `frontend/src/api/axios.js` (token header, refresh-on-401 queue), one API file per controller | 7-12 |
| Node.js and TypeScript | the whole backend; Node `fs` for seed files, logs, uploads and invoices; `node:crypto` for OTP and share tokens | 1-6 |
| NestJS modules, controllers, services, DI | `backend/src/*` (AppModule + 24 feature modules, 31 controllers, 100 routes under `/api`) | 1-12 |
| Custom providers and injection tokens | `PRICING_STRATEGY`, `PAYMENT_GATEWAY`, `OCR_SERVICE`, `WEATHER_SERVICE` (`useClass`), `ROUTING_SERVICE`, `AI_PROVIDER`, `ML_SERVICE` (`useFactory`) | 2-12 |
| DTOs, pipes and validation | global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform), `ParseUUIDPipe`, `ParseFilePipe`, custom `ParseCoordinatePipe`, custom validator `@IsInServiceArea`, env validation `backend/src/config/env.validation.ts` | 1-13 |
| Middleware | `LoggerMiddleware` (request log to `logs/app.log`), helmet security headers `backend/src/common/security-headers.ts` | 1, 13 |
| Guards, roles, custom decorators | `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`, `ApprovedGuard`; `@Public()`, `@Roles()`, `@CurrentUser()`, `@DocumentUpload()` | 2-3, 13 |
| Authentication and authorization | JWT access + refresh tokens with rotation, bcrypt, 4 roles, ownership checks | 2-3 |
| Exception filters and interceptors | `AllExceptionsFilter` (one error shape, no stack traces, details hidden in production), `ClassSerializerInterceptor`, `FileInterceptor` | 2-5, 13 |
| PostgreSQL and TypeORM | 21 entities and their relations, JSONB, indexes, CHECK constraints, QueryBuilder, raw SQL leaderboard, transactions with row locks | 1-6 |
| File upload | provider / partner documents, fuel receipts, dashboard photos (size and real file type checked) | 3, 5, 12 |
| WebSockets (Socket.io) | `backend/src/notifications/realtime.gateway.ts`, `frontend/src/context/SocketProvider.jsx`, live tracking | 5, 8-11 |
| Scheduling | 45-second offer timers and the dispatch sweep (`@nestjs/schedule`) | 4 |
| Outside APIs and AI | OSRM routing, Open-Meteo weather, Gemini voice intent, Tesseract OCR, YOLOv8 warning lights | 4-6, 12 |
| Machine learning service | `ml-service/` (FastAPI + ONNX Runtime), `ml-service/training/train_warning_lights.ipynb` | 12 |
| Security | helmet, CORS from `.env`, rate limits on login and uploads, hashed passwords, whitelisted input, env validation at startup | 2-6, 13 |
| PWA | `frontend/vite.config.js` (vite-plugin-pwa), `public/offline.html`, `components/PwaPrompts`, `InstallAppButton` | 13 |
| Performance | one lazy chunk per portal with skeletons, lazy maps, preloaded fonts, bundle check, Lighthouse | 7, 13 |
| Accessibility | skip link, focus styles, keyboard drawer with Escape, ARIA labels, AA colour contrast (axe-core: 0 violations) | 7-13 |
| Testing | Jest, supertest, Vitest + React Testing Library, pytest, Postman / Newman | 2-15 |
| Continuous integration | GitHub Actions: 3 jobs, a PostgreSQL service container for the e2e tests, npm and pip caches, README badge (`.github/workflows/ci.yml`) | 14 |
| Agile / Scrum | user stories with acceptance criteria and story points, 3 sprints, definition of done (`docs/AGILE.md`) | 14 |
| API documentation | Swagger UI at `/api/docs` | 1-12 |
| Git and GitHub | one commit per day on `main` | 1-15 |

## Dataset credit

The warning-light model was trained on the **"Car Dashboard Icons"** dataset from
[Roboflow Universe](https://universe.roboflow.com/), licensed **CC BY 4.0**. The trained model is
`ml-service/models/warning_lights.onnx` (YOLOv8n, 50 epochs, 640 × 640; test split: precision 0.84, recall 0.43,
mAP@50 0.59, mAP@50-95 0.39). See [ml-service/README.md](ml-service/README.md) and
[ml-service/training/](ml-service/training).

Map tiles © OpenStreetMap contributors. Weather from Open-Meteo. Road routes from the OSRM demo server.

3D icons: [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (3D style), Copyright (c)
Microsoft Corporation, **MIT licence**; 51 icons converted to 128 px WebP, licence text in
[frontend/src/assets/icons3d/README.md](frontend/src/assets/icons3d/README.md). Small UI icons: Bootstrap Icons (MIT).
