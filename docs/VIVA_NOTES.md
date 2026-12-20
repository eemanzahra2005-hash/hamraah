<!-- Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C -->

# Hamraah – viva notes

> Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

Short notes in simple English. Each point says **what** and **where** (file paths from the project folder).
The folder READMEs have the long version.

## 1. Hamraah in one minute

- Roadside help for Islamabad and Rawalpindi: **fuel delivery, tyre fix, battery jump-start, mechanic, towing**.
- **Rescue** (book a verified provider and watch them come on a live map), **prevent** (weather alerts, a
  dashboard warning-light scanner) and **protect** (SOS button, trip-share link, emergency contacts).
- **4 roles:** customer, provider (rider or mechanic), partner (petrol pump or workshop), admin.
- A job moves through 8 statuses: `REQUESTED → SEARCHING → ACCEPTED → ON_THE_WAY → ARRIVED → IN_PROGRESS →
  COMPLETED`, or `CANCELLED`. The allowed steps are in one table: `backend/src/requests/request-state-machine.ts`.

## 2. Architecture

```
React 19 SPA / PWA  ──REST (axios, JWT)──▶  NestJS API  ──TypeORM──▶  PostgreSQL
  (frontend/, :5173) ◀──Socket.io events──  (backend/, :4000)
                                                │  HTTP (multipart photo)
                                                ▼
                                       FastAPI + ONNX Runtime
                                       (ml-service/, :8000)
```

- **frontend/**: React 19, Vite, Redux Toolkit, React Router 7, Bootstrap 5 + Sass, Leaflet maps, PWA.
- **backend/**: NestJS 12 (TypeScript), TypeORM, PostgreSQL, Socket.io, JWT, Swagger at `/api/docs`.
  AppModule + 24 feature modules, 31 controllers, 100 routes, 21 entities.
- **ml-service/**: Python FastAPI that runs the trained YOLOv8n model (`models/warning_lights.onnx`) with
  ONNX Runtime. The backend calls it; the browser never does.
- **Outside services, each with a fallback:** OSRM roads → straight-line distance; Gemini → keyword rules;
  the ML service → "detector unavailable"; Open-Meteo weather; Tesseract OCR (runs locally).

## 3. Course outline topics and where they are

| Topic | Where (file paths) |
|---|---|
| HTML5, semantic markup | `frontend/index.html` (meta, Open Graph), landmarks in `frontend/src/layouts/`, skip link in `frontend/src/App.jsx` |
| CSS3, Flexbox, Grid, animation | `frontend/src/styles/main.scss`, `frontend/src/styles/_motion.scss` (transitions, `@keyframes`, `conic-gradient` + `mask` + `@property` card border, the SVG logo drawing itself with `stroke-dashoffset`, reduced motion), `frontend/src/components/BrandLogo/BrandLogo.module.scss` (3D hover tilt, letter stagger), `frontend/src/components/Sidebar/Sidebar.module.scss` (sliding pill, collapse with transforms), `pages/Landing/sections/HowItWorks.module.scss` (`::before`, counters), `components/StatusTimeline/StatusTimeline.module.scss` |
| Sass, Bootstrap, CSS Modules | `frontend/src/styles/_variables.scss` (own Bootstrap colours), every `*.module.scss` |
| Responsive design, dark mode | Bootstrap grid + media queries, phone drawer and bottom tab bar; `context/ThemeProvider.jsx` |
| JavaScript ES6+ | modules, async/await, `AbortController`, `FormData`, Canvas (scan boxes), Geolocation, Web Speech API (`hooks/useSpeechRecognition.js`) |
| React components, props, state | `frontend/src/components/`, `frontend/src/pages/` |
| Hooks | built-in hooks everywhere; `useReducer` in `pages/customer/booking/bookingReducer.js`; 20 custom hooks in `frontend/src/hooks/` |
| Context API | `frontend/src/context/` (Theme, Toast, Socket, Provider, Partner) |
| Redux Toolkit | `frontend/src/app/store.js`, slices in `frontend/src/features/` |
| React Router | `frontend/src/routes/AppRoutes.jsx`, `ProtectedRoute.jsx`, `RoleRoute.jsx`, `GuestRoute.jsx` |
| HTTP and REST with axios | `frontend/src/api/axios.js` (token header, refresh on 401), one API file per controller in `frontend/src/api/` |
| Node.js and TypeScript | the whole backend; Node `fs` in `backend/src/database/seed.ts`, the logger and the invoices; `node:crypto` for OTP and share tokens |
| NestJS modules, controllers, services, DI | `backend/src/*/` (one folder per module), `backend/src/app.module.ts` |
| Injection tokens | section 4 below; `backend/src/pricing/pricing.module.ts` is the simplest example |
| DTOs, validation, pipes | `backend/src/**/dto/`, `backend/src/app.setup.ts` (global `ValidationPipe`), `backend/src/geo/parse-coordinate.pipe.ts`, `backend/src/geo/is-in-service-area.validator.ts` |
| Middleware | `backend/src/common/middleware/logger.middleware.ts`, helmet in `backend/src/common/security-headers.ts` |
| Guards and decorators | `backend/src/auth/guards/`, `backend/src/auth/decorators/` |
| Exception filters, interceptors | `backend/src/common/filters/all-exceptions.filter.ts`, `ClassSerializerInterceptor` in `app.module.ts` |
| Auth (JWT, bcrypt, roles) | `backend/src/auth/` |
| PostgreSQL and TypeORM | `backend/src/**/entities/`, transactions with row locks in `backend/src/requests/dispatch.service.ts` and `provider-jobs.service.ts` |
| File upload | `backend/src/uploads/`, fuel receipts in `backend/src/receipts/`, scans in `backend/src/warning-lights/` |
| WebSockets | `backend/src/notifications/realtime.gateway.ts`, `frontend/src/context/SocketProvider.jsx` |
| Scheduling | 45-second offer timers and the sweep in `backend/src/requests/dispatch.service.ts` |
| Machine learning | `ml-service/app/`, `ml-service/training/train_warning_lights.ipynb` |
| PWA, performance, accessibility | `frontend/vite.config.js` (vite-plugin-pwa), `frontend/public/offline.html`, lazy portals in `AppRoutes.jsx`; axe-core 0 violations, Lighthouse 96-100 |
| Testing | Jest `backend/src/**/*.spec.ts`, supertest `backend/test/app.e2e-spec.ts`, Vitest `frontend/src/**/*.test.js(x)`, pytest `ml-service/tests/`, Postman `backend/postman/` |
| CI and Agile | `.github/workflows/ci.yml`, `docs/AGILE.md` |

## 4. The 7 injection tokens

A token is the **key** Nest uses to find a provider. Ours are `Symbol`s because the type behind them is a
TypeScript interface, and interfaces do not exist when the code runs. A service asks for the token, never the
class, so the class can be swapped in one line and a test can pass a fake with `useValue`.

| Token | How it is bound | What it does |
|---|---|---|
| `PRICING_STRATEGY` | `useClass` → `StandardPricingStrategy` | The price lines: call-out fee, distance, litres × fuel price, night surcharge |
| `ROUTING_SERVICE` | `useFactory` (reads `ROUTING_PROVIDER`) → OSRM or Haversine | Road distance, ETA and the route line |
| `PAYMENT_GATEWAY` | `useClass` → `SimulatedGateway` | Card, JazzCash, EasyPaisa (card `4000 0000 0000 0002` is declined) |
| `OCR_SERVICE` | `useClass` → `TesseractOcrService` | Reads the fuel receipt photo |
| `WEATHER_SERVICE` | `useClass` → `OpenMeteoWeatherService` | Weather and air quality for the alerts |
| `AI_PROVIDER` | `useFactory` (reads `GEMINI_API_KEY`) → Gemini or keyword rules | Voice booking intent and the warning-light explanation |
| `ML_SERVICE` | `useFactory` (reads `ML_SERVICE_URL`) → HTTP client or "unavailable" | Sends the dashboard photo to the Python detector |

Nest's own tokens make things global in `app.module.ts`: `APP_GUARD` (×4), `APP_FILTER`, `APP_INTERCEPTOR`.

## 5. Middleware, guards, pipes, interceptors, filters

Order of one request in Nest: **middleware → guards → interceptors (before) → pipes → controller → interceptors
(after)**; if anything throws, the **exception filter** writes the answer.

| Piece | Ours | What it does |
|---|---|---|
| Middleware | `LoggerMiddleware`; helmet | Logs method, URL, status and time to `backend/logs/app.log`; adds security headers |
| Guards (global, in order) | `ThrottlerGuard` → `JwtAuthGuard` → `RolesGuard` → `ApprovedGuard` | 429 too many requests → 401 no valid token → 403 wrong role → 403 partner or provider not approved yet |
| Decorators | `@Public()`, `@Roles()`, `@RequireApproved()`, `@CurrentUser()`, `@DocumentUpload()` | Put metadata on a route that the guards read with `Reflector`; `@CurrentUser()` gives the logged-in user |
| Pipes | global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform), `ParseUUIDPipe`, `ParseFilePipe`, our `ParseCoordinatePipe` | Check and convert the input before the controller sees it. An unknown field like `role` is a 400 |
| Interceptors | `ClassSerializerInterceptor`, `FileInterceptor` | Remove `@Exclude()` fields (password hash) from answers; read the uploaded file |
| Filter | `AllExceptionsFilter` | One error shape `{ statusCode, message, path, timestamp }`, no stack traces, database duplicates become 409 |

## 6. Frontend: Redux, Router, hooks

- **Redux Toolkit** (`frontend/src/app/store.js`): 4 slices. `auth` (login, register, refresh, fetchMe,
  logout), `bookings` (create, fetchActive, fetchOne, cancel, retry), `vehicles` (CRUD), `notifications` (the
  bell). Server calls are `createAsyncThunk`s, so each has `pending / fulfilled / rejected` states for spinners
  and errors.
- **Context** is used for things that are not app data: theme, toasts, the socket connection, and the provider's
  and partner's own state.
- **React Router 7** (`frontend/src/routes/AppRoutes.jsx`): `GuestRoute` (login/register only when logged out),
  `ProtectedRoute` (must be logged in), `RoleRoute` (right role, otherwise your own portal). Each portal is a
  `React.lazy` chunk with nested routes under a shared layout. The real security is still the backend guards.
- **Hooks**: `useState`, `useEffect` (with `AbortController` clean-up), `useReducer` (booking wizard),
  `useRef`, `useMemo`, `useCallback`, `useId`, `useSyncExternalStore`. Custom hooks: `useRequestTracking`
  (joins the socket room of a request), `useWatchPosition` and `useLocationSync` (provider GPS), `useCountdown`
  (45-second offer ring), `useDebounce`, `useSpeechRecognition`, `useInstallPrompt`, `useOnlineStatus`, and for
  the animations `useInView` (IntersectionObserver), `useCountUp` (requestAnimationFrame), `useReducedMotion`
  (`useSyncExternalStore` over `matchMedia`), `useSlidingIndicator` (measures in `useLayoutEffect`) and
  `useSidebarCollapsed` (the collapsed sidebar, saved in `localStorage`).
- **axios** (`frontend/src/api/axios.js`): adds the access token; on a 401 it refreshes once and replays the
  waiting requests (a queue), so many requests at the same moment cause only one refresh.

## 7. Sockets (Socket.io)

- Gateway: `backend/src/notifications/realtime.gateway.ts`. The JWT is checked **when the socket connects**;
  a bad token is disconnected.
- **Rooms**: `user:<id>` (my own events), `request:<id>` (everyone on one job: customer, provider, admins),
  `admins` (every admin), and a separate tracking room for the public share link, which gets less data (no
  phone numbers, no address, no price).
- **Events** (`realtime.constants.ts`): `offer:new` (a job for a provider, 45 s to answer), `request:status`,
  `provider:location` (live map), `payment:updated`, `notification:new`, `sos:new`, `sos:resolved`. The client
  sends `request:join` / `request:leave`.
- Events are sent **after the database transaction commits**, so a screen never shows a change that was
  rolled back.
- Frontend: `context/SocketProvider.jsx` opens one connection after login; `hooks/useRequestTracking.js` joins
  the request room and updates the map and timeline.

## 8. The ML model (warning lights)

- **Dataset:** "Car Dashboard Icons" from **Roboflow Universe**, licence **CC BY 4.0** (free to use with credit).
- **Model:** **YOLOv8n** (nano, about 3 million weights), fine-tuned in **Google Colab** on a GPU,
  **50 epochs**, images **640 × 640**, notebook `ml-service/training/train_warning_lights.ipynb`.
- **Export:** ONNX (`ml-service/models/warning_lights.onnx`, 12 MB). The server runs it with ONNX Runtime on
  the CPU: no PyTorch (about 2 GB) and no GPU needed.
- **Test results** (`ml-service/training/results/metrics.json`, test split):

  | Precision | Recall | mAP50 | mAP50-95 |
  |---|---|---|---|
  | **0.837** | **0.426** | **0.594** | **0.389** |

  High precision, low recall: when it names a light it is usually right, but it misses more than half of them
  (small or blurry symbols). So the page always shows the **light guide** too, and an unknown light gets safe
  default advice.
- **19 classes**: 10 real lights + 9 digit classes (`0`-`9` without `5`) that the dataset also labels on the
  speedometer. The backend hides the digits (`ignoredClasses` in `backend/data/warning-lights.json`).
- **How a scan works:** photo → backend (`ParseFilePipe`: size and real file type) → ML service: letterbox to
  640 × 640 with grey borders → model → 8400 candidate boxes → drop scores under 25% → NMS per class (IoU 45%)
  → boxes back to photo pixels → backend maps each class to a light (severity, steps, which service to book),
  writes an explanation (rules, or Gemini that is checked) and saves the scan.
- **Checked live (Day 15):** a dataset photo found **Tyre pressure 52%** and **ABS 32%**; the sample dashboard
  found the **charging (battery)** light at 83%.

## 9. Tests and CI

- Backend: **517 unit tests** (Jest, no database), **78 end-to-end tests** (supertest on the real app and a
  separate `hamraah_test` database that is wiped first), Postman: 285 requests, 445 assertions.
- Frontend: **175 tests in 27 files** (Vitest + React Testing Library). ML service: **27 pytest tests**.
- **GitHub Actions** (`.github/workflows/ci.yml`): 3 jobs on every push and pull request to `main`. Backend:
  `npm ci`, lint, build, unit tests, e2e tests on a **PostgreSQL 17 service container**. Frontend: `npm ci`,
  lint, tests, build. ML service: Python 3.12, `pip install`, `pytest`. npm and pip downloads are cached.
- Accessibility: axe-core on 39 pages, 0 violations. Lighthouse (landing page): mobile 96 / 100 / 100 / 100,
  desktop 100 on all four.

## 10. Likely viva questions

**Why NestJS and not plain Express?**
Nest runs on Express but gives a fixed structure: modules, dependency injection, guards, pipes and filters. Big
features stay separate, and the DI makes every service easy to test with fakes.

**What is dependency injection?**
A class does not create what it needs; it asks for it in the constructor and Nest gives it. So a test can give a
fake (for example a fake payment gateway), and the real class can change without touching its users.

**Why is a token a `Symbol` and not the interface?**
TypeScript interfaces disappear when the code is compiled, so Nest cannot use them as a key at runtime. A
`Symbol` is a unique value that exists at runtime.

**`useClass` vs `useFactory`?**
`useClass` always uses one class. `useFactory` runs a function at startup that can read the `.env` and choose,
for example OSRM or Haversine for routing, or the real ML client or the "unavailable" one.

**Guard vs middleware vs pipe?**
Middleware runs first and knows nothing about the route (we log every request). A guard decides "may this user
call this route?" (401/403). A pipe checks and converts the input data (400).

**How does login work?**
bcrypt checks the password. The API gives a 15-minute access token and a 7-day refresh token. The refresh token
is stored only as a hash and changes on every refresh (rotation), so an old one stops working. Logout deletes it.

**Where are the tokens stored in the browser? Is that safe?**
In `localStorage`. The risk is XSS (a script injected into the page could read them). React escapes all text and
the app never inserts raw HTML, every input is validated, and the access token lives only 15 minutes. For a real
launch the refresh token would move to an httpOnly cookie, and the frontend host would send a
Content-Security-Policy.

**How do you stop two providers accepting the same job?**
Accept runs in a database transaction with a `pessimistic_write` row lock on the request and checks the status
inside it. The second provider waits, then sees the job is no longer SEARCHING and gets 409.

**How does dispatch work?**
Providers within 15 km who offer the service and are online are sorted: the customer's chosen provider first,
then the shortest road ETA. The best one gets an offer
with a 45-second timer (`SchedulerRegistry`). On reject or timeout the next one gets it, up to 3 per round. A
sweep every 15 s catches timers lost in a restart.

**Why an OTP?**
It proves the provider is really at the customer's car before work starts. Only the customer sees the 4 digits;
the API never sends it to the provider. It is compared with `timingSafeEqual`, and 5 wrong tries lock it (423).

**How does live tracking work?**
The provider's phone sends its GPS position (or the demo simulation does). The server saves it, works out the
ETA, and sends `provider:location` to the request room and the share-link room. The map moves without a reload.

**How do you stop fuel fraud?**
The rider uploads the pump receipt. Tesseract OCR reads the litres and the amount and compares them with the
order (5% tolerance). A mismatch notifies the admins and the rider's petrol pump.

**How is the price calculated?**
`StandardPricingStrategy`: call-out fee + distance × rate per km; for fuel, litres × fuel price + a delivery fee
per km; a 20% night surcharge on the service fee from 22:00 to 6:00. Admins change the prices in Pricing &
settings; a booked job keeps its price. The platform keeps 10% commission of the service fee.

**What happens when the ML service is down?**
The `ML_SERVICE` client has a timeout and answers "detector unavailable" (503). The page says so and still shows
the light guide. Nothing else in the app breaks. The same idea is used for OSRM, Gemini and the weather.

**Why ONNX?**
It is an open format for a trained network. ONNX Runtime runs it on a normal CPU, so the server does not need
PyTorch or a GPU, and the model loads fast.

**Explain precision, recall and mAP.**
Precision: of the boxes the model drew, how many were right (0.837). Recall: of the real lights, how many it
found (0.426). mAP50: average precision over all classes when a box counts as right if it overlaps the true box
by at least 50% (0.594). mAP50-95 averages that over stricter overlaps from 50% to 95% (0.389).

**How would you improve the recall?**
More and better photos (more of each light, night photos), more epochs, a bigger model (YOLOv8s), a larger image
size for small icons, and a lower confidence threshold, checked against the precision.

**Why are digits hidden?**
The dataset also labels the speedometer numbers. They are not warning lights, so the backend drops those classes
before it builds the answer.

**Redux or Context: when which?**
Redux for app data that many pages share and change through server calls (login, bookings, vehicles,
notifications), with the DevTools and thunks. Context for simple shared things that rarely change (theme,
toasts, the socket).

**Why `useReducer` in the booking wizard?**
The wizard has many fields and steps that change together. A reducer keeps every change in one pure function
that can be unit-tested without React.

**What is the PWA part?**
`vite-plugin-pwa` makes a service worker that caches the app files, so it loads fast, can be installed on a
phone, and shows an offline page without a network. A toast offers new versions.

**What does the demo seed do, and why "idempotent"?**
`npm run seed:demo` fills the database for the viva. Every demo row has a fixed id made from its name (UUID v5),
so a second run finds it and adds nothing. `--reset` empties the database first.

**What does CI give you?**
Every push is tested on a clean machine: lint, build, all tests, and the e2e tests on a real PostgreSQL in a
service container. A broken change shows a red badge at once.

**Why PostgreSQL?**
The data is relational (users, providers, requests, payments). We need transactions and row locks for money and
job status, and JSONB for flexible parts like the price lines and the receipt check.

**How do the card animations work, and why only `transform` and `opacity`?**
One shared class, `.hm-card-hover` in `frontend/src/styles/_motion.scss`. On hover, tap (`:active`) or keyboard
focus the card moves up 8 px and grows to 1.02; a `::before` with a `conic-gradient` is cut to a 2 px ring with
`mask`, and its angle (`@property --hm-border-angle`) turns, so a blue → sky line runs around the edge. The browser
can move and fade a finished layer on the GPU; changing `top`, `width` or `box-shadow` would make it measure or
repaint the page on every frame and stutter on a phone.

**What about users who get sick from motion?**
`@media (prefers-reduced-motion: reduce)` turns the lift, the running border, the pings and the shine off, and
shows every revealed element at once; `useReducedMotion()` makes the count-up show the final number and skips the
theme cross-fade. Lighthouse mobile stayed 90+ (median 96) after two fixes found with a performance trace.

**How does the logo draw itself on the loading screen?**
The logo is an SVG. `pathLength="1"` tells the browser to treat every line as 1 long, so one rule works for all
of them: `stroke-dasharray: 1` makes one dash as long as the line, and animating `stroke-dashoffset` from 1 to 0
slides that dash in, which looks like a pen drawing it (frame first, then the H; the square fades in, the dot
pops). The start-up screen is plain HTML in `index.html`, so it exists before JavaScript loads; React removes it
after its first paint (`hideBootScreen()`). The logo waits 1 s before it appears, so a fast load shows no loader
at all, and Lighthouse stays 90+ (an early logo paint made Lighthouse rate the main content 3.5 s late).

**How does the sidebar collapse smoothly without animating its width?**
Animating `width` makes the browser lay out the whole page on every frame. Instead the sidebar moves 184 px left
(`translateX`) while its content moves 184 px right, so the icons stay in place and the visible edge goes from 264
to 80 px; the labels fade. The page uses FLIP: its margin changes once (264 → 80 px), then a CSS animation starts
it from where it was (`translateX(184px)` → 0), so it glides along. Only `transform` and `opacity` change.

**How does the active pill slide, and why does the bell wiggle only for a new notification?**
`useSlidingIndicator` measures the active link (`offsetTop`) and writes a CSS variable; the CSS moves the pill with
the `translate` property, and a separate `scale` stretches the accent bar while it travels. The bell icon's React
`key` is a counter that goes up when a live notification arrives: a new key makes React mount a new icon, and a
new element plays its CSS animation again.

**Where do the 3D icons come from, and may we use them?**
Microsoft's Fluent Emoji, the "3D" style, under the MIT licence: free to use, also commercially, as long as the
copyright and licence text travel with them (`frontend/src/assets/icons3d/README.md` and the README credits).
Only the 51 icons we need were downloaded and made into 128 × 128 WebP files of about 3 KB each, so the whole set
is smaller than one photo. Orange-heavy ones were left out to keep the navy / royal blue / sky theme. Tiny UI
icons (close, arrows, chevrons, input icons) stay Bootstrap Icons: a 3D picture at 16 px would just be a blur.

**How does a picture icon not make the page jump while it loads?**
`<Icon3D>` gives the `<img>` real `width` and `height` attributes (= `size`), so the browser keeps the box free
before the file arrives; Lighthouse measured layout shift 0. The icons are `loading="lazy"` (fetched only near
the screen), `alt=""` + `aria-hidden` because the text next to them already says what they mean, and Vite's
`import.meta.glob` finds the files and gives them hashed names so they can be cached for a year.

**How is the 3D effect made — the shadow, the float and the tilt?**
The picture is already shaded in 3D; CSS adds the rest. A `::after` ellipse with a `radial-gradient` is the soft
shadow; the image floats up and down with the `translate` property while the shadow gets smaller and lighter.
When the card is hovered, a Sass mixin sets a CSS variable to `perspective(240px) rotateX(12deg) rotateY(-18deg)
scale(1.14)` and the image's `transform` uses it. `translate` and `transform` are separate properties, so the
float and the tilt work at the same time. Icons only float while they are on screen: one shared
IntersectionObserver marks them, because 19 icons floating far below the fold made the page load measurably
slower.

**How is the logo 3D, and why is it still sharp on a phone's home screen?**
It is one SVG made of layers, like a badge: a darker copy 4 units lower is the side (the depth), the face has a
radial gradient as if lit from the top left, then a sheen, a light bevel rim, the H with its own shadow, a navy →
royal blue → sky gradient and a highlight, and a pearl dot. SVG is vector, so it is sharp at any size; the PNG
and ICO app icons were generated from the same `logo.svg` with `npm run generate-pwa-assets`. The drawing
animation still works because the rim and the H keep `pathLength="1"`.

**What did Lighthouse find in this round?**
The logo dot from the last round had two animations on the same property (`transform`), so Chrome could not run
the bounce on the GPU and restyled the whole page 60 times a second. The bounce now uses `translate`, a separate
property. The old and new builds were measured one after the other: landing median 99, `/login` 93, desktop 99;
accessibility, best practices and SEO 100.

**How is a bar a 3D column without a chart library or WebGL?**
Each bar is still an `<li>` in an `<ol>`. Its front face is the stacked parts (one `<span>` per series, sized
with `flex-grow` = the count) with a gradient that lights it from the left. Every part has an `::after` box next
to it, tilted with `skewY(-45deg)` and darker: the side face. The top part has a `::before` box above it, tilted
with `skewX(-45deg)` and lighter: the top face. Two skewed parallelograms make an isometric box, and because each
part draws its own faces, a stacked bar keeps its green / blue / slate on every face. The floor is a grid tilted
with `perspective(420px) rotateX(48deg)`, and a `radial-gradient` ellipse under each bar is its shadow.

**How do the bars grow one after another, and only when you can see them?**
React puts two CSS variables on each bar: `--p`, its height as a share of the biggest bar, and `--i`, its
number. The grow animation (`scale: 1 0` → `1`, from the floor) has `animation-delay: calc(0.1s + var(--i) *
70ms)`, so bar 0 starts at 0.1 s, bar 1 at 0.17 s and so on. It starts `paused`; the `useInView` hook
(IntersectionObserver) adds a class when the chart enters the screen and the animation runs. With *reduce
motion* there is no animation at all.

**How can a keyboard or screen-reader user read the chart?**
Every bar has visually hidden text, e.g. "Thursday, 17 December: Completed 6, Still open 1, Cancelled 1 (8
booked)"; the drawing and the tooltip are `aria-hidden` so nothing is read twice. The chart is one tab stop:
only one bar has `tabIndex=0`, and the arrow keys, Home and End move the focus (a "roving tabindex"). The
focused bar lifts and shows the same tooltip as on hover.

**What are the glossy tubes?**
A shared style in `_charts3d.scss`: the groove has inset shadows (it looks carved in), the fill has a vertical
gradient, a white stripe on top (`::after`) and a soft glow, so it looks like a glass tube of liquid. It fills
from the left with `scale: 0 1` → `1`, one row after another. The service mix, top providers, the leaderboard,
the reviews score bars, the earnings splits and Bootstrap's progress bars all use it.

**Why did the chart show data on only one day, and how was it fixed?**
The demo jobs were dated relative to the moment the seed ran and almost all on that day. Now `data/history.json`
says how many jobs were completed, cancelled or left open on each of the last 30 days, and `buildHistory()` (a
pure function, no random numbers) turns that plan into jobs with a fixed rotation of services, providers, places
and payments. They go through the same seed code as every other demo job (real prices, status history,
payments, earnings, reviews), and a share token `history-<key>` makes a second run add nothing. A unit test
checks that each of the last 7 days gets a different total, and an e2e test checks the admin dashboard API.
Open jobs belong to three extra customers, because a customer may only have one open request.

**What did Lighthouse find in the 3D charts round?**
The admin dashboard with the 3D charts scored 100 / 100 / 100 (performance, accessibility, best practices). The
customer leaderboard scored 77 because of an older problem: the three badge cards appeared after the data
arrived and pushed the list down (layout shift 0.66). Placeholders of the same height now keep their place:
0.009 and a score of 100.
