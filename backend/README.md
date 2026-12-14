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
- **Node `fs`** for seed data files and request logs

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

## Demo data and logins

`npm run seed` reads `data/*.json` with Node `fs` and prints the full login table at the end.
**The password for every demo account is `Demo@123`.**

| Role | Email | Notes |
|---|---|---|
| ADMIN | `admin@hamraah.pk` | Full access |
| CUSTOMER | `ayesha@hamraah.pk` | Suzuki Alto (ICT-AQB-482), Islamabad, 2 emergency contacts |
| CUSTOMER | `ali@hamraah.pk` | Honda CG 125 (RIM-4521), Rawalpindi, 1 emergency contact |
| PARTNER | `tariq@hamraah.pk` | PSO Blue Area Service Station (and 7 more pumps and workshops) |
| PROVIDER | `usman@hamraah.pk` | Fuel rider, Blue Area, online (and 19 more providers) |

Running the seed again **repairs the login of every demo account**: the password goes back to `Demo@123` if you changed it, a deactivated demo account is re-activated, and Day 1 phones such as `0300-1112233` become `03001112233`. The "repaired" column of the seed summary shows how many accounts were fixed. Nothing else you edited is overwritten, and no rows are duplicated.

| Seed file | What it holds |
|---|---|
| `vehicle-catalogue.json` | 13 common Pakistani cars and bikes, with engine cc, fuel type, tank capacity and tyre size |
| `petrol-pumps.json` | 6 partner petrol pumps and 2 workshops, each with an owner account |
| `providers.json` | 20 approved providers across 11 areas (10 online). Fuel riders are linked to their pump. |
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

`npm test` runs 22 unit tests with jest mocks. No database is needed.

| File | What it checks |
|---|---|
| `src/auth/auth.service.spec.ts` | Duplicate email returns 409; a new user is a CUSTOMER with a bcrypt hash; a wrong password returns 401 with the generic message; an unknown email gets the same message; an inactive user gets 403; a correct login returns both tokens; only a hash of the refresh token is stored; refresh fails after logout; logout clears the hash |
| `src/auth/guards/roles.guard.spec.ts` | No `@Roles()` lets the user through; an allowed role passes; a wrong role or no user returns 403; roles are read from the method, then the class; it works with the real `@Roles(Role.ADMIN)` metadata |
| `src/auth/guards/jwt-auth.guard.spec.ts` | `@Public()` skips the token; a missing or invalid token returns 401; an inactive user gets 403; a valid token puts the user on `request.user` |
| `src/app.controller.spec.ts` | Health check (Day 1) |

## Postman

Import `postman/Hamraah.postman_collection.json` into Postman. It has 35 requests in 4 folders: **Auth**, **Users**, **Vehicles** and **Emergency Contacts**.

- The `{{baseUrl}}` collection variable defaults to `http://localhost:4000/api`.
- The **Login** request saves the access token into `{{token}}` with a test script. All other requests use it automatically (collection-level Bearer auth). **Login as admin** saves `{{adminToken}}`.
- Every request has a status-code test. It includes the error cases: 400, 401, 403, 404 and the max of 3 contacts.
- Run the folders in order with **Run collection**. Login is limited to 5 requests per minute, so wait one minute between full runs.

## Project structure

```
backend/
├── data/                     # Seed data (JSON), read with Node fs
├── logs/app.log              # Request log written by LoggerMiddleware (git-ignored)
├── postman/                  # Hamraah.postman_collection.json
└── src/
    ├── main.ts               # Bootstrap: /api prefix, ValidationPipe, CORS, Swagger, port
    ├── app.module.ts         # Root module: ConfigModule, TypeORM, Throttler, global guards/filter
    ├── app.controller.ts     # GET /api/health
    ├── common/
    │   ├── dto/              # PaginationQueryDto (page, limit)
    │   ├── filters/          # AllExceptionsFilter: { statusCode, message, path, timestamp }
    │   ├── middleware/       # LoggerMiddleware
    │   ├── validation.ts     # Shared regexes (phone, password, plate) and @Transform helpers
    │   └── ...               # Base entity, enums, decimal transformer
    ├── auth/                 # Register, login, refresh, logout, me
    │   ├── decorators/       # @Public(), @Roles(), @CurrentUser()
    │   ├── guards/           # JwtAuthGuard, RolesGuard (+ unit tests)
    │   └── dto/              # RegisterDto, LoginDto, RefreshTokenDto
    ├── users/                # User, profile routes, ADMIN user management
    ├── emergency-contacts/   # EmergencyContact, /users/me/emergency-contacts
    ├── database/             # create-database.ts (db:create) and seed.ts (seed)
    ├── vehicles/             # VehicleSpec (catalogue), Vehicle, /vehicle-specs and /vehicles
    ├── partners/             # Partner (petrol pump / workshop)
    ├── service-types/        # ServiceType, GET /api/service-types
    ├── providers/            # ProviderProfile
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
| `Partner` (`partners`) | One-to-one with `User` (owner) |
| `ServiceType` (`service_types`) | Unique code: FUEL, TYRE, MECHANIC, BATTERY or TOWING |
| `ProviderProfile` (`provider_profiles`) | One-to-one with `User`; many-to-one with `Partner` (nullable); many-to-many with `ServiceType` through the `provider_services` join table; **index on `isOnline`** |
| `ServiceRequest` (`service_requests`) | Many-to-one with customer, vehicle, service type, provider and partner; `details` and `priceBreakdown` are JSONB; `@VersionColumn` for optimistic locking; **indexes on `status` and `city`** |
| `RequestStatusHistory` | Many-to-one with `ServiceRequest` and with `User` (changedBy) |
| `Payment` (`payments`) | Many-to-one with `ServiceRequest` and with `User` (payer) |
| `WalletTransaction` | Many-to-one with `User`; stores a running `balanceAfter` |
| `Review` (`reviews`) | One-to-one with `ServiceRequest`; a CHECK constraint keeps the rating between 1 and 5 |
| `Setting` (`settings`) | Unique key with a value |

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

## Notes

- When the app starts, `pg` may print *"DeprecationWarning: Calling client.query() when the client is already executing a query"*. It comes from TypeORM's `synchronize` schema check, not from project code, and it is harmless.
