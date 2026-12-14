# Hamraah – Backend API

**Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C**
CS-301L Full Stack Web Development Lab – Final Project

Hamraah is an AI-powered, on-demand fuel and roadside assistance platform for Islamabad and Rawalpindi. When a car or bike breaks down, the customer books one of these services:

- **Fuel delivery**, brought by a rider from a registered partner petrol pump
- **Tyre or puncture repair**
- **On-site mechanic**
- **Battery jump-start**
- **Towing**

The nearest verified provider comes to the customer at a fixed price.

| Role | Who |
|---|---|
| `CUSTOMER` | Person whose vehicle broke down |
| `PROVIDER` | Field worker: fuel rider, mechanic, tyre or battery person, tow driver |
| `PARTNER` | Petrol pump or workshop owner |
| `ADMIN` | Platform administrator |

This folder is the **NestJS backend**. The React frontend will live in `../frontend`.

---

## Tech stack

- **NestJS 12** (TypeScript, CommonJS) with modules, services, dependency injection, DTOs, `ValidationPipe` and middleware
- **PostgreSQL + TypeORM** with entities, relationships and repositories
- **@nestjs/config** for `.env` configuration, and **@nestjs/swagger** for API docs
- **class-validator** and **class-transformer** for DTO validation, and **bcryptjs** for password hashing
- **@nestjs/jwt** for login tokens (our own guard, no Passport), and **@nestjs/throttler** for rate limiting
- **Multer** (through `@nestjs/platform-express`) for document uploads, checked with `ParseFilePipe`, and Express static files for `/uploads` (Day 3)
- **Node `fs`** for seed data files, request logs and uploaded documents

## Prerequisites

- Node.js **20.19+ or 22.12+**. NestJS 12 packages are ESM-only and load through `require(esm)`. Tested on Node 24.
- PostgreSQL running locally (default port `5432`)

## Setup

```bash
cd backend
npm install

# 1. Create your .env from the example, then fill in your PostgreSQL password
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env

# 2. Create the hamraah_db database (does nothing if it already exists)
npm run db:create

# 3. Create the tables and the demo data (safe to run again)
npm run seed

# 4. Start the API in watch mode
npm run start:dev
```

The API runs at **http://localhost:4000/api**, and the Swagger docs are at **http://localhost:4000/api/docs**.

### Environment variables (`.env`)

| Variable | Example | Purpose |
|---|---|---|
| `DB_HOST` / `DB_PORT` | `localhost` / `5432` | PostgreSQL server |
| `DB_USERNAME` / `DB_PASSWORD` | `postgres` / `"1234"` | PostgreSQL login |
| `DB_NAME` | `hamraah_db` | Database name |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | two different long random strings | Sign the access and refresh tokens |
| `PORT` | `4000` | API port |

## Routes

Every route needs an access token (`Authorization: Bearer <accessToken>`) **except the ones marked Public**. This is "secure by default": the JWT guard is global, and open routes must be marked with `@Public()`.

### Public (Day 1, plus register, login and refresh)

| Method | URL | Description |
|---|---|---|
| GET | `/api/health` | API status and database connectivity |
| GET | `/api/service-types` | The 5 active services with PKR fees |
| GET | `/api/vehicle-specs` | Vehicle catalogue (13 cars and bikes) |
| GET | `/api/vehicle-specs?type=CAR` | Only cars (`BIKE` for bikes; lower case also works) |

Two invalid requests show the validation working:

- `?type=TRUCK` returns **400** "type must be CAR or BIKE".
- `?foo=1` returns **400** "property foo should not exist".

### Auth (Day 2)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | Public, 5/min | Create a **CUSTOMER** account and log in. Duplicate email returns **409**. |
| POST | `/api/auth/login` | Public, 5/min | Returns `accessToken` (15 min) and `refreshToken` (7 days). Wrong email or password returns **401** "Invalid email or password"; an inactive account returns **403**. |
| POST | `/api/auth/refresh` | Public, 10/min | Body `{ refreshToken }`. Returns a **new** pair; the old refresh token stops working (rotation). |
| POST | `/api/auth/logout` | Logged in | Clears the stored refresh token hash |
| GET | `/api/auth/me` | Logged in | The user who owns the token |

Register body: `name`, `email`, `phone` (`03XXXXXXXXX`; dashes and spaces are removed), `password` (8+ characters with a letter and a number), `city` (`Islamabad` or `Rawalpindi`).

### Users (Day 2)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/users/me` | Logged in | My profile |
| PATCH | `/api/users/me` | Logged in | Update `name`, `phone`, `city`. Sending `role`, `email` or `password` returns **400**. |
| PATCH | `/api/users/me/password` | Logged in | Body `{ oldPassword, newPassword }`. Also logs out other devices. |
| GET | `/api/users?role=&search=&page=&limit=` | **ADMIN** | Paginated list (`limit` at most 100). `search` matches name, email or phone. |
| PATCH | `/api/users/:id/status` | **ADMIN** | Body `{ isActive }`. A deactivated user is blocked on their next request. |

### Vehicles (Day 2, CUSTOMER only)

| Method | URL | Description |
|---|---|---|
| GET | `/api/vehicles/my` | My vehicles, each with its spec (make, model, engine, fuel type, tank, tyre size) |
| POST | `/api/vehicles` | Body `{ specId, year, plateNumber, colour }`. Plate format: `ICT-1234`, `LEB-12-1234` or `ICT-AQB-482`. Duplicate plate returns **409**. |
| PATCH | `/api/vehicles/:id` | Any of the same fields. Someone else's vehicle returns **403**. |
| DELETE | `/api/vehicles/:id` | Someone else's vehicle returns **403**. A vehicle used by a service request returns **409**. |

### Emergency contacts (Day 2, for SOS later)

| Method | URL | Description |
|---|---|---|
| GET | `/api/users/me/emergency-contacts` | My contacts |
| POST | `/api/users/me/emergency-contacts` | Body `{ name, phone, relation }`. At most **3**; your own number or a duplicate is refused. |
| PATCH | `/api/users/me/emergency-contacts/:id` | Update a contact |
| DELETE | `/api/users/me/emergency-contacts/:id` | Delete a contact |

`relation` is one of `FATHER`, `MOTHER`, `SPOUSE`, `BROTHER`, `SISTER`, `SON`, `DAUGHTER`, `RELATIVE`, `FRIEND`, `OTHER`.

Every `:id` goes through `ParseUUIDPipe`, so `/api/vehicles/abc` returns **400** before the database is queried.

### Partner and provider registration (Day 3)

| Method | URL | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register/partner` | Public, 5/min | Creates a **PARTNER** login and a **PENDING** petrol pump or workshop, then logs in |
| POST | `/api/auth/register/provider` | Public, 5/min | Creates a **PROVIDER** login and a **PENDING** profile, then logs in |

Both bodies start with the customer register fields (`name`, `email`, `phone`, `password`, `city`), plus:

- **Partner:** `businessName`, `type` (`PETROL_PUMP` or `WORKSHOP`), `area`, `address`, `lat`, `lng`, and an optional `businessPhone` (`051-2870101` or a mobile number). Without it, the owner's `phone` is used.
- **Provider:** `services` (codes from `/api/service-types`, e.g. `["FUEL"]`), `vehicleType` (`BIKE`, `CAR`, `PICKUP` or `TOW_TRUCK`), `cnicNumber` (`12345-1234567-1`; 13 digits without dashes also work) and an optional `partnerId` (a pump or workshop from `GET /api/partners`).

Rules:

- `lat` and `lng` must be inside the Islamabad/Rawalpindi box (latitude 33.40 to 33.85, longitude 72.80 to 73.40). Otherwise the custom `@IsInServiceArea()` validator returns **400**.
- A fuel rider (`FUEL`) needs the `partnerId` of an **APPROVED petrol pump**. Otherwise the request returns **400**.
- Joining a business that is not approved returns **400**, an unknown `partnerId` returns **404**, and a CNIC that is already registered returns **409**.

### Approval flow (Day 3)

```
register ─▶ PENDING ─▶ admin approves ─▶ APPROVED: work routes are open
              │
              └─▶ admin rejects (with a reason) ─▶ REJECTED ─▶ uploads a new document ─▶ PENDING again
```

A PENDING or REJECTED partner or provider **can log in**, see its profile and upload documents. Routes marked **approved** below return **403** until an admin approves the account. The message gives the status, and the reason after a rejection. This check is done by the `@RequireApproved()` decorator and the global `ApprovedGuard`.

### Partners (Day 3)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/partners?type=PETROL_PUMP` | Public | Approved pumps or workshops for the map, with public columns only |
| GET | `/api/partners/me` | PARTNER, approved | My business |
| PATCH | `/api/partners/me` | PARTNER, approved | `businessName`, `area`, `address`, `lat`, `lng`, `businessPhone`. Changing `type` returns **400**. |
| GET | `/api/partners/me/providers` | PARTNER, approved | Riders or mechanics who work for me (without their CNIC) |
| PATCH | `/api/partners/me/providers/:id/remove` | PARTNER, approved | The provider (profile id) stops working for me and goes offline. A provider who is not mine returns **404**. |
| POST | `/api/partners/me/documents` | PARTNER, any status | Upload a business document (see below) |

### Providers (Day 3)

| Method | URL | Access | Description |
|---|---|---|---|
| GET | `/api/providers/nearby?lat=&lng=&service=&radiusKm=` | Public | Online, approved providers, nearest first, each with `distanceKm` (Haversine formula). `service` is optional. `radiusKm` is 10 by default, 50 at most, and at most 20 providers are returned. |
| GET | `/api/providers/me` | PROVIDER, any status | My profile, services, partner and approval status |
| PATCH | `/api/providers/me` | PROVIDER, any status | `services` and `vehicleType`. Adding `FUEL` needs an approved petrol pump. |
| PATCH | `/api/providers/me/availability` | PROVIDER, approved | `{ isOnline }`. Going online checks the fuel rule again. |
| PATCH | `/api/providers/me/location` | PROVIDER, approved | `{ lat, lng }` inside Islamabad/Rawalpindi, **only while online**. When offline it returns **400**. |
| POST | `/api/providers/me/documents` | PROVIDER, any status | Upload a CNIC or licence (see below) |

The nearby search returns **400** for a missing, non-numeric or out-of-area `lat`/`lng` (`ParseCoordinatePipe`), an unknown `service` (`ParseEnumPipe`), or a `radiusKm` that is not a number between 0 and 50. Its response has safe fields only: name, vehicle type, services, partner name, rating, a position rounded to about 100 m, and `distanceKm`. It does not include the CNIC, the documents, the email or the phone.

### Admin (Day 3, ADMIN only)

| Method | URL | Description |
|---|---|---|
| GET | `/api/admin/partners?status=&page=&limit=` | Partners with their owner, who verified them, and `providerIds` (their riders and mechanics) |
| GET | `/api/admin/providers?status=&service=&page=&limit=` | Providers with their user, partner, all their services, CNIC and document |
| PATCH | `/api/admin/partners/:id/verify` | Body `{ status: "APPROVED" \| "REJECTED", reason? }`. `:id` is the partner id. |
| PATCH | `/api/admin/providers/:id/verify` | Same body. `:id` is the provider profile id. |
| GET | `/api/admin/stats` | Users per role, pending approvals and providers online |

- `reason` is **required when rejecting** (400 without it). The applicant sees it in the 403 message.
- Every decision saves **who** made it (`verifiedBy`) and **when** (`verifiedAt`).
- Approving a fuel rider whose petrol pump is not APPROVED returns **400**.
- Rejecting a provider takes them offline. Rejecting a partner takes all its providers offline and removes it from the map.

### Document uploads (Day 3)

- Send `multipart/form-data` with one file in the field **`document`**. In Swagger, these routes have a **Choose file** button.
- The file must be a **JPG, PNG, WEBP or PDF of at most 3 MB**. `ParseFilePipe` checks the size (`MaxFileSizeValidator`) and the real type, read from the first bytes of the file (`FileTypeValidator`). A text file renamed to `.pdf` is refused with **400**. Multer cuts off anything over 5 MB with **413**.
- The file is only written after these checks. It is saved in `backend/uploads` (git-ignored) under a random name such as `provider-<uuid>.pdf`, with the extension of the detected type. A new upload replaces the old file and deletes it.
- Files are served as static files at `http://localhost:4000/uploads/<name>` (without `/api`). The URL is stored in `documentUrl`.
- A REJECTED partner or provider who uploads a new document goes back to **PENDING**, which counts as applying again.

The static files are public. Only the random UUID name keeps a document private, and only the owner and the admin receive the URL. A production app would serve CNIC scans through an authenticated route or from private storage.

### Error format

Every error has the same JSON shape, made by the global `AllExceptionsFilter`:

```json
{
  "statusCode": 403,
  "message": "Only ADMIN accounts can use this route",
  "path": "/api/users",
  "timestamp": "2026-12-14T18:03:31.531Z"
}
```

For validation errors, `message` is a list with one message per broken rule.

## Security (Day 2)

| What | How |
|---|---|
| Passwords | Stored only as **bcrypt** hashes (10 rounds, salt included). `passwordHash` has `select: false` and `@Exclude()`, so it never appears in a response. |
| Login errors | Unknown email and wrong password give the **same** 401 message, and both run a bcrypt comparison, so attackers cannot find out which emails are registered. |
| Access token | JWT, 15 minutes, signed with `JWT_ACCESS_SECRET`. Payload: `sub` (user id), `email`, `role`. |
| Refresh token | JWT, 7 days, signed with a **different** secret (`JWT_REFRESH_SECRET`), so one token type cannot be used as the other. Only a bcrypt hash of its SHA-256 fingerprint is stored. bcrypt reads only 72 bytes, and every JWT starts with the same header, so the fingerprint is hashed instead of the token. Each refresh issues a new pair and invalidates the old token (rotation). Logout sets the hash to `null`. |
| Authentication | Global `JwtAuthGuard` (`APP_GUARD`). It checks the token, then loads the user, so a deactivated account is blocked at once. |
| Authorization | Global `RolesGuard` reads `@Roles(...)` with `Reflector`. The vehicle routes also check **ownership** (403 if the vehicle is not yours). |
| Rate limiting | `@nestjs/throttler`: 100 requests per minute per IP by default; login and register 5 per minute, refresh 10 per minute. Over the limit returns **429**. |
| Input | Global `ValidationPipe` (whitelist + forbidNonWhitelisted), so unknown fields such as `role` are refused. `ParseUUIDPipe` checks every `:id`. |
| SQL injection | Every query uses TypeORM parameters (`:search`), never string concatenation. |

Access tokens are **stateless**: after logout, the access token keeps working until it expires (at most 15 minutes), and only the refresh token is revoked. This is the normal trade-off of short-lived JWTs. Deactivated users are an exception, because the guard checks `isActive` in the database on every request.

## Security (Day 3)

| What | How |
|---|---|
| Approval | `@RequireApproved()` and the global `ApprovedGuard`, the 4th guard after `RolesGuard`. PENDING or REJECTED partners and providers get **403** on work routes, with their status and the rejection reason. |
| Roles from the route | The registration routes set the role (`PARTNER` or `PROVIDER`) and the `PENDING` status themselves. A `role` or `verificationStatus` field in the body is refused with 400. |
| Uploads | Multer keeps the file in memory until `ParseFilePipe` has checked the size and the real type, so an invalid file never reaches the disk. File names are random, so no name chosen by the user is used. Static files are served with `X-Content-Type-Options: nosniff`, without folder listing and without dotfiles. |
| Public data | `GET /api/partners` selects public columns only. `GET /api/providers/nearby` returns a safe view with the position rounded to about 100 m. A partner's provider list leaves out CNIC numbers. |
| Ownership | `/partners/me/providers/:id/remove` only searches the logged-in partner's own providers, so another partner's provider returns 404. |
| Location | Every `lat`/`lng` must be inside Islamabad/Rawalpindi (custom validator for bodies, custom pipe for query strings). |
| Transactions | Registration saves the `User` and its `Partner` or `ProviderProfile` in one transaction, so a failure never leaves a login without a business or profile. |

## Demo data and logins

`npm run seed` reads `data/*.json` with Node `fs` and prints the full login table at the end.
**The password for every demo account is `Demo@123`.**

| Role | Email | Notes |
|---|---|---|
| ADMIN | `admin@hamraah.pk` | Full access |
| CUSTOMER | `ayesha@hamraah.pk` | Suzuki Alto (ICT-AQB-482), Islamabad, 2 emergency contacts |
| CUSTOMER | `ali@hamraah.pk` | Honda CG 125 (RIM-4521), Rawalpindi, 1 emergency contact |
| PARTNER | `tariq@hamraah.pk` | PSO Blue Area Service Station (and 7 more pumps and workshops) |
| PROVIDER | `usman@hamraah.pk` | Fuel rider at PSO Blue Area, online (and 19 more approved providers) |
| PARTNER | `asad@hamraah.pk` | Go Petroleum I-10 Markaz: **PENDING** (Day 3, for the admin demo) |
| PROVIDER | `danish@hamraah.pk` | Fuel rider at Shell F-8: **PENDING** |
| PROVIDER | `owais@hamraah.pk` | Independent tyre and battery provider: **PENDING** |

Running the seed again **repairs the login of every demo account**: the password goes back to `Demo@123` if you changed it, a deactivated demo account is re-activated, and Day 1 phones such as `0300-1112233` become `03001112233`. The "repaired" column of the seed summary shows how many accounts were fixed. Nothing else you edited is overwritten, and no rows are duplicated.

**Day 3:** the seed also repairs the **approval status**. The normal demo partners and providers go back to APPROVED (approved by the demo admin), and the 3 demo applications go back to PENDING, so you can repeat the admin demo after approving or rejecting them. Accounts you create through Swagger or Postman (for example `...@example.com`) are not removed.

| Seed file | What it holds |
|---|---|
| `vehicle-catalogue.json` | 13 common Pakistani cars and bikes, with engine cc, fuel type, tank capacity and tyre size |
| `petrol-pumps.json` | 6 partner petrol pumps and 2 workshops, each with an owner account, plus 1 PENDING pump (Day 3) |
| `providers.json` | 22 providers across 12 areas: 20 approved (10 online) and 2 PENDING. Fuel riders are linked to their pump. A row is APPROVED unless it says `"verificationStatus": "PENDING"`. |
| `service-types.json` | Fuel, Tyre, Battery, Mechanic and Towing, with base fee and per-km rate |
| `settings.json` | Fuel prices, delivery fee per km and night surcharge settings |
| `demo-users.json` | Admin and 2 customers, each with a vehicle and emergency contacts |

The fuel prices in `settings.json` are demo values. Update them to the current rates if needed.

## Scripts

| Command | What it does |
|---|---|
| `npm run start:dev` | Start the API with auto-reload |
| `npm run db:create` | Create `hamraah_db` if it does not exist |
| `npm run seed` | Build, then seed demo data (idempotent) |
| `npm run build` | Compile to `dist/` |
| `npm test` | Unit tests (no database needed) |
| `npm run test:e2e` | End-to-end test of `/health` (needs PostgreSQL) |
| `npm run lint` / `npm run format` | oxlint / Prettier |

## Tests

`npm test` runs 61 unit tests with jest mocks. No database is needed.

| File | What it checks |
|---|---|
| `src/auth/auth.service.spec.ts` | Duplicate email returns 409; a new user is a CUSTOMER with a bcrypt hash; a wrong password returns 401 with the generic message; an unknown email gets the same message; an inactive user gets 403; a correct login returns both tokens; only a hash of the refresh token is stored; refresh fails after logout; logout clears the hash |
| `src/auth/guards/roles.guard.spec.ts` | No `@Roles()` lets the user through; an allowed role passes; a wrong role or no user returns 403; roles are read from the method, then the class; it works with the real `@Roles(Role.ADMIN)` metadata |
| `src/auth/guards/jwt-auth.guard.spec.ts` | `@Public()` skips the token; a missing or invalid token returns 401; an inactive user gets 403; a valid token puts the user on `request.user` |
| `src/app.controller.spec.ts` | Health check (Day 1) |
| `src/geo/geo.service.spec.ts` | Day 3, Haversine: 0 km for the same point, 111.19 km per degree of latitude, Blue Area to Saddar about 12.65 km, Islamabad to Lahore about 272 km, the same in both directions. Also the service-area box, sorting nearest first and the radius filter. |
| `src/geo/parse-coordinate.pipe.spec.ts` | Day 3: text becomes a number; a missing, non-numeric or out-of-area value returns 400 |
| `src/auth/guards/approved.guard.spec.ts` | Day 3: routes without `@RequireApproved()` skip the database; APPROVED passes; PENDING and REJECTED get 403 (with the reason); other roles pass |
| `src/admin/admin.service.spec.ts` | Day 3 approval logic: approving saves the status, who and when; rejecting saves the reason and takes the business's riders offline; 404 for unknown ids; a fuel rider whose pump is PENDING cannot be approved (400) but can be rejected; stats counts |
| `src/providers/provider-rules.spec.ts` | Day 3 fuel rule: an approved pump is accepted; no partner, a workshop or a pending pump returns 400; providers without `FUEL` are not affected; a provider of an unapproved workshop is refused |
| `src/auth/auth.service.spec.ts` (Day 3 part) | Partner and provider registration take their role from the route and hash the password, the business phone defaults to the mobile number, and a taken email gives 409 before anything is created |

## Postman

Import `postman/Hamraah.postman_collection.json` into Postman. It has 81 requests in 7 folders: **Auth**, **Users**, **Vehicles**, **Emergency Contacts**, and from Day 3 **Partners**, **Providers** and **Admin**.

- The `{{baseUrl}}` collection variable defaults to `http://localhost:4000/api`.
- The **Login** request saves the access token into `{{token}}` with a test script. All other requests use it automatically (collection-level Bearer auth). **Login as admin** saves `{{adminToken}}`.
- Every request has a status-code test. It includes the error cases: 400, 401, 403, 404 and the max of 3 contacts.
- Day 3: **Login as partner** (Tariq) saves `{{partnerToken}}` and **Login as provider** (Usman) saves `{{providerToken}}`. The registration requests save `{{pendingPartnerToken}}`, `{{riderToken}}` and the new ids. The **Admin** folder uses `{{adminToken}}` from the Users folder.
- The upload requests send a tiny PDF written by hand (a raw multipart body), so they run without choosing a file. To send a real file, use Body → form-data, key `document`, type File.
- Run the folders in order with **Run collection**. A full run calls login exactly 5 times, the limit per minute, so wait one minute between full runs.
- A full run leaves test accounts behind (emails ending in `@example.com`), including one approved test pump that then appears on the map.

## Project structure

```
backend/
├── data/                     # Seed data (JSON), read with Node fs
├── logs/app.log              # Request log written by LoggerMiddleware (git-ignored)
├── uploads/                  # Day 3: uploaded documents (git-ignored), served at /uploads
├── postman/                  # Hamraah.postman_collection.json
└── src/
    ├── main.ts               # Bootstrap: /api prefix, ValidationPipe, CORS, Swagger, port
    ├── app.module.ts         # Root module: ConfigModule, TypeORM, Throttler, global guards/filter
    ├── app.controller.ts     # GET /api/health
    ├── common/
    │   ├── dto/              # PaginationQueryDto (page, limit)
    │   ├── filters/          # AllExceptionsFilter: { statusCode, message, path, timestamp }
    │   ├── middleware/       # LoggerMiddleware
    │   ├── validation.ts     # Shared regexes (phone, password, plate, CNIC) and @Transform helpers
    │   ├── verification.ts   # Day 3: approve / reject / re-apply rules for partners and providers
    │   └── ...               # Base entities (AppBaseEntity, VerifiableEntity), enums, decimal transformer
    ├── auth/                 # Register, login, refresh, logout, me
    │   ├── decorators/       # @Public(), @Roles(), @CurrentUser(), @RequireApproved()
    │   ├── guards/           # JwtAuthGuard, RolesGuard, ApprovedGuard (+ unit tests)
    │   └── dto/              # RegisterDto, LoginDto, RefreshTokenDto, RegisterPartnerDto, RegisterProviderDto
    ├── users/                # User, profile routes, ADMIN user management
    ├── emergency-contacts/   # EmergencyContact, /users/me/emergency-contacts
    ├── database/             # create-database.ts (db:create) and seed.ts (seed)
    ├── vehicles/             # VehicleSpec (catalogue), Vehicle, /vehicle-specs and /vehicles
    ├── partners/             # Partner (petrol pump / workshop), public map, /partners/me
    ├── service-types/        # ServiceType, GET /api/service-types
    ├── providers/            # ProviderProfile, /providers/nearby, /providers/me, fuel rider rules
    ├── admin/                # Day 3: approval lists, verify, dashboard stats
    ├── geo/                  # Day 3: GeoService (Haversine), service area, ParseCoordinatePipe, @IsInServiceArea, LocationDto
    ├── uploads/              # Day 3: UploadsService, @DocumentUpload(), documentFilePipe
    ├── requests/             # ServiceRequest, RequestStatusHistory
    ├── payments/             # Payment, WalletTransaction
    ├── reviews/              # Review
    └── settings/             # Setting (key/value)
```

## Database design

Every table has a UUID `id`, `createdAt` and `updatedAt`, which come from `AppBaseEntity`.

| Entity (table) | Key relationships |
|---|---|
| `User` (`users`) | Role enum; unique email; `passwordHash` and `refreshTokenHash` hidden (`select: false` + `@Exclude`) |
| `VehicleSpec` (`vehicle_specs`) | Catalogue entry; unique (make, model) |
| `Vehicle` (`vehicles`) | Many-to-one with `User` (owner, also exposed as the `ownerId` column) and with `VehicleSpec`; unique plate |
| `EmergencyContact` (`emergency_contacts`) | Many-to-one with `User` (`userId`, CASCADE); `relation` enum; unique (userId, phone); at most 3 per user |
| `Partner` (`partners`) | One-to-one with `User` (owner); one-to-many with `ProviderProfile` (`providers`, the inverse side, Day 3); approval columns from `VerifiableEntity` |
| `ServiceType` (`service_types`) | Unique code: FUEL, TYRE, MECHANIC, BATTERY or TOWING |
| `ProviderProfile` (`provider_profiles`) | One-to-one with `User`; many-to-one with `Partner` (nullable, inverse `Partner.providers`); many-to-many with `ServiceType` through the `provider_services` join table; **index on `isOnline`**; approval columns from `VerifiableEntity` |
| `ServiceRequest` (`service_requests`) | Many-to-one with customer, vehicle, service type, provider and partner; `details` and `priceBreakdown` are JSONB; `@VersionColumn` for optimistic locking; **indexes on `status` and `city`** |
| `RequestStatusHistory` | Many-to-one with `ServiceRequest` and with `User` (changedBy) |
| `Payment` (`payments`) | Many-to-one with `ServiceRequest` and with `User` (payer) |
| `WalletTransaction` | Many-to-one with `User`; stores a running `balanceAfter` |
| `Review` (`reviews`) | One-to-one with `ServiceRequest`; a CHECK constraint keeps the rating between 1 and 5 |
| `Setting` (`settings`) | Unique key with a value |

Day 3: `Partner` and `ProviderProfile` extend the abstract **`VerifiableEntity`**, so both tables get the same approval columns: `verificationStatus`, `documentUrl`, `verifiedBy` (many-to-one with `User`, the admin who decided, `SET NULL`), `verifiedAt` and `rejectionReason`.

`synchronize: true` creates the tables automatically. It is for **development only**; production would use migrations.

## Course outline coverage (Day 1)

| Course topic | Where it is used |
|---|---|
| NestJS modules | `AppModule` plus 9 feature modules, one folder each |
| Services and dependency injection | Every service gets its TypeORM repository through `@InjectRepository`. `ConfigService` is injected into `TypeOrmModule.forRootAsync`, and `DataSource` is injected into `AppService`. |
| Controllers | `AppController` (health), `ServiceTypesController`, `VehicleSpecsController` |
| DTOs and ValidationPipe | `QueryVehicleSpecsDto` (`@IsOptional`, `@IsEnum`, `@Transform`), checked by the global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform) |
| Pipes | Global `ValidationPipe`, which turns query strings into a DTO class instance and rejects bad input |
| Middleware | `LoggerMiddleware` logs method, URL, status and time for every request |
| Guards | Not used yet. The JWT `AuthGuard` and role-based `RolesGuard` come with authentication on Day 2 (see below). |
| PostgreSQL and TypeORM | 12 entities with one-to-one, many-to-one, one-to-many and many-to-many relations; repositories, enums, JSONB, indexes, a CHECK constraint, a version column and a seed transaction |
| Node `fs` | The seed reads `data/*.json` with `fs.readFileSync`. The logger creates `logs/` with `fs.mkdirSync` and appends lines with `fs.appendFile`. |
| Configuration | `@nestjs/config` with `.env` and `.env.example` |
| API documentation | Swagger UI at `/api/docs`, with bearer-auth support ready for Day 2 |

## Course outline coverage (Day 2)

| Course topic | Where it is used |
|---|---|
| DTOs and ValidationPipe | `RegisterDto`, `LoginDto`, `RefreshTokenDto`, `UpdateProfileDto`, `ChangePasswordDto`, `QueryUsersDto`, `UpdateUserStatusDto`, `CreateVehicleDto`, `UpdateVehicleDto`, `CreateEmergencyContactDto`, `UpdateEmergencyContactDto`. They use `@IsEmail`, `@Matches` (phone, password, plate), `@IsIn`, `@IsEnum`, `@IsUUID`, `@IsJWT`, `@Min`/`@Max` and `@Transform` to clean the input first. |
| Mapped types | `UpdateProfileDto = PartialType(PickType(RegisterDto, [...]))`, plus `PartialType` for the vehicle and contact update DTOs, and `PaginationQueryDto` inheritance |
| Security: validation | `whitelist` + `forbidNonWhitelisted` refuse `role` and `email` on profile update; password policy; Pakistani phone and plate formats; `limit` at most 100 |
| Security: authentication | `AuthModule` with `@nestjs/jwt` (no Passport): bcrypt password hashes, 15-minute access tokens, 7-day refresh tokens stored only as hashes, rotation, logout |
| Security: authorization | `@Roles(Role.ADMIN)` / `@Roles(Role.CUSTOMER)` with `RolesGuard`, and ownership checks in `VehiclesService` (403) and `EmergencyContactsService` |
| Guards | Three global guards through `APP_GUARD`, in order: `ThrottlerGuard` (429), `JwtAuthGuard` (401) and `RolesGuard` (403). Both auth guards use `Reflector` to read decorator metadata. |
| Custom decorators | `@Public()` and `@Roles()` (`SetMetadata`), `@CurrentUser()` (`createParamDecorator`) |
| Pipes | Global `ValidationPipe`; `ParseUUIDPipe` on every `:id`; `@Type(() => Number)` for the query strings `page` and `limit` |
| Middleware | `LoggerMiddleware` (Day 1) still logs every request, including 401, 403 and 429 responses |
| Exception filters | Global `AllExceptionsFilter` (`APP_FILTER`): one error shape; PostgreSQL unique and foreign-key errors become 409; unexpected errors become 500 without leaking details |
| Interceptors | Global `ClassSerializerInterceptor` (`APP_INTERCEPTOR`) applies `@Exclude()` |
| Rate limiting | `ThrottlerModule` with a default of 100/min; `@Throttle()` sets 5/min on login and register |
| Services and DI | `AuthService` uses `UsersService`, `JwtService` and `ConfigService`; `EmergencyContactsService` imports `UsersModule` |
| TypeORM | New `EmergencyContact` entity; `refreshTokenHash` column; explicit FK columns (`ownerId`, `userId`); `QueryBuilder` with `ILIKE`, `skip`/`take` and `getManyAndCount` for pagination |
| Unit testing | Jest with `Test.createTestingModule` and `jest.fn()` / `jest.spyOn` mocks for `AuthService`, `RolesGuard` and `JwtAuthGuard` |
| API documentation | `@ApiTags` per module, `@ApiProperty` on every DTO, `@ApiBearerAuth()` + the **Authorize** button (token kept after a page refresh), `@ApiOperation` and response descriptions |
| API testing | Postman collection with variables, a script that saves the token, and status-code tests |

## Course outline coverage (Day 3)

| Course topic | Where it is used |
|---|---|
| NestJS modules | New `AdminModule`, `GeoModule` and `UploadsModule`; `PartnersModule` and `ProvidersModule` now have controllers. `PartnersModule` registers the `ProviderProfile` repository itself, to avoid a circular import with `ProvidersModule`. |
| Services and dependency injection | `GeoService` is injected into `ProvidersService`, which also uses `PartnersService`, `ServiceTypesService`, `UploadsService` and `DataSource` (transactions). `AuthService` uses `PartnersService` and `ProvidersService`, and the global `ApprovedGuard` injects both. |
| Controllers | `PartnersController`, `ProvidersController`, `AdminController`, and two new `AuthController` routes |
| DTOs and ValidationPipe | `RegisterPartnerDto`, `RegisterProviderDto`, `LocationDto`, `UpdatePartnerDto`, `UpdateProviderDto`, `UpdateAvailabilityDto`, `QueryPartnersDto`, `QueryAdminPartnersDto`, `QueryAdminProvidersDto`, `VerifyDto`. They use `@IsEnum({ each: true })`, `@ArrayNotEmpty`, `@ArrayUnique`, `@Matches` (CNIC, business phone), `@IsUUID`, `@ValidateIf` (reason required only when rejecting) and `@Transform` (upper case, CNIC dashes). |
| Mapped types and inheritance | `IntersectionType(RegisterDto, LocationDto)`; `PartialType(PickType(...))` for the update DTOs; `RegisterProviderDto extends RegisterDto`; `QueryAdminProvidersDto extends QueryAdminPartnersDto extends PaginationQueryDto` |
| Custom validator | `@IsInServiceArea('lat' \| 'lng')`, built with `registerDecorator` |
| Pipes | Custom `ParseCoordinatePipe`; built-in `ParseEnumPipe` and `ParseFloatPipe` (both optional), `ParseUUIDPipe`, and `ParseFilePipe` with `MaxFileSizeValidator` and `FileTypeValidator` |
| Guards | A 4th global guard, `ApprovedGuard`, reads `@RequireApproved()` with `Reflector` (PENDING or REJECTED get 403) |
| Custom decorators | `@RequireApproved()` and `@DocumentUpload()`, built with `applyDecorators` |
| Interceptors | `FileInterceptor` (Multer) on the upload routes; `ClassSerializerInterceptor` still removes password hashes from the registration responses |
| File upload and Node `fs` | Multer memory storage and validation before writing; `fs.promises.writeFile` and `unlink`, `fs.mkdirSync`; static files with `useStaticAssets` |
| TypeORM relations | Abstract `VerifiableEntity` inherited by two tables (with a many-to-one `verifiedBy`); inverse one-to-many `Partner.providers`; many-to-many services saved through the join table; relation filters (`where: { partner: { id } }`); partial selects of joined relations; `loadRelationIdAndMap`; a second join to filter by service while still loading all services; `GROUP BY` for the stats; transactions for registration |
| Unit testing | Repository mocks with `getRepositoryToken`, a real `Reflector` reading real decorator metadata, and pure-function tests for the Haversine maths and the approval rules |
| API documentation | Swagger tags Partners, Providers and Admin; `@ApiConsumes('multipart/form-data')` and `@ApiBody` for the file picker; `@ApiQuery` for the nearby parameters; `NearbyProviderDto` as the response type |
| API testing | Postman folders Partners, Providers and Admin with saved tokens and ids, status tests, and raw multipart bodies for the uploads |

## Notes

- When the app starts, `pg` may print *"DeprecationWarning: Calling client.query() when the client is already executing a query"*. It comes from TypeORM's `synchronize` schema check, not from project code, and it is harmless.
