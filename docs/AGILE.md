<!-- Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C -->

# Hamraah – Agile board

> Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

Hamraah was built in **3 sprints over 15 lab days**, with a small form of Scrum for a one-person team:

| Scrum idea | How it was used here |
|---|---|
| Product owner | The student: wrote the user stories and decided the order (the "day specs") |
| Development team | The student, with an AI pair programmer for code and checks |
| Sprint | A group of lab days with one goal (below) |
| Daily scrum | The start of each lab day: what is done, what is next, what blocks me |
| Sprint review | A demo of the increment at the end of the sprint (Swagger/Postman for Sprint 1, the browser for Sprints 2 and 3) |
| Retrospective | Short notes at the end of each sprint: what went well, what to change |
| Board | Todo / In progress / Done (a GitHub Project, see [the last section](#the-github-project-board)) |

**Story points** use the Fibonacci scale (1, 2, 3, 5, 8, 13): they compare effort and risk, not hours. A 1 is a
small form or route; a 13 is a feature with new technology and many moving parts (live tracking, the ML model).

---

## Product backlog

Each story says **who** wants **what** and **why**, then the **acceptance criteria**: the checks that must pass
before the story is Done. "Sprint" says where it was built: **S1** = backend API (Days 1-6), **S2** = frontend
(Days 7-11), **S3** = ML and polish (Days 12-15).

### Customer portal

| ID | User story | Acceptance criteria | Points | Sprint | Status |
|---|---|---|---|---|---|
| C1 | As a **customer**, I want to register and log in, so that my vehicles and bookings are kept safe. | Email + strong password; the password is stored as a bcrypt hash; a wrong password gives the same message as an unknown email; I stay logged in (refresh token) | 3 | S1, S2 | Done |
| C2 | As a customer, I want to save my vehicles, so that I do not type the car details on every booking. | Add / edit / delete; a plate like `ICT-AQB-482` is checked; make and model come from a catalogue with the fuel type | 2 | S1, S2 | Done |
| C3 | As a customer, I want to add emergency contacts, so that they get my location when I press SOS. | At most 3 contacts; Pakistani mobile numbers only; used in the SOS message | 2 | S1, S2 | Done |
| C4 | As a customer, I want to see the price **before** I book, so that there are no surprises. | The quote lists base fee, distance, fuel and night surcharge; the server calculates it (the browser cannot change it) | 5 | S1, S2 | Done |
| C5 | As a customer, I want to book fuel, tyre, battery, mechanic or towing in a few steps, so that help comes quickly. | 7-step wizard (vehicle, service, details, place on a map, quote, payment choice, confirm); each step is validated; only one open request at a time | 8 | S1, S2 | Done |
| C6 | As a customer, I want to book **by voice** in Urdu or English, so that I can ask for help without typing. | Speech is turned into text; the text fills service, litres and place; I check it before booking; typing still works when the browser has no microphone | 8 | S1, S2 | Done |
| C7 | As a customer, I want to follow my provider **live on a map** with an ETA, so that I know when help arrives. | The marker moves every few seconds; road route and ETA; a "reconnecting" state; works on a phone | 13 | S1, S2 | Done |
| C8 | As a customer, I want to share a trip link, so that my family can watch without an account. | Public `/track/:token` page; no phone numbers on it; the link stops working when the job ends (410) | 3 | S1, S2 | Done |
| C9 | As a customer, I want an OTP code, so that I know the person at my car is the real provider. | 4-digit code shown only to me; the provider must enter it before the work starts; wrong codes are limited | 3 | S1, S2 | Done |
| C10 | As a customer, I want to pay by wallet, card, JazzCash, Easypaisa or cash, so that I can use what I have. | The amount always comes from the server; fuel is paid before the rider leaves the pump; a declined card shows a clear message | 8 | S1, S2 | Done |
| C11 | As a customer, I want a PDF invoice, so that I have a record of the payment. | Invoice number, price lines, payments; only the customer, the provider, their partner and admins can download it | 3 | S1, S2 | Done |
| C12 | As a customer, I want to rate the provider, so that good providers rise and bad ones are flagged. | 1-5 stars once per job, after it is completed; the average updates; below 3.0 after 5 reviews = flagged | 3 | S1, S2 | Done |
| C13 | As a customer, I want an **SOS** button, so that I can get help in danger. | Sends my location to admins and the job's partner; shows 1122 / 15 / 130 and a WhatsApp message for my contacts | 5 | S1, S2 | Done |
| C14 | As a customer, I want weather and smog alerts for my area, so that I can avoid trouble. | Fog, rain, wind and smog from Open-Meteo, in English and Roman Urdu; the page still works when the weather service is down | 3 | S1, S2 | Done |
| C15 | As a customer, I want to **photograph my dashboard** and learn what the warning lights mean, so that I know if I must stop. | Boxes on the photo; each light with severity, meaning and what to do; "Book this service" fills the booking; digits of the speedometer are ignored; the page says when the detector is offline | 13 | S3 | Done |
| C16 | As a customer, I want to cancel a booking, so that I am not charged for help I no longer need. | Free while searching; a fee warning once a provider has accepted; a reason is saved | 3 | S1, S2 | Done |
| C17 | As a customer, I want live notifications, so that I see every status change at once. | Socket.io bell with an unread count; works after a page reload; falls back to polling when the socket is down | 5 | S1, S2 | Done |

### Provider portal (fuel rider, mechanic, tyre, battery, tow)

| ID | User story | Acceptance criteria | Points | Sprint | Status |
|---|---|---|---|---|---|
| P1 | As a **provider**, I want to apply with my CNIC, licence and photo, so that I can work on Hamraah. | Upload JPG / PNG / PDF up to 5 MB (real file type checked); I see "pending" until an admin decides; a rejected document can be uploaded again | 5 | S1, S2 | Done |
| P2 | As a provider, I want to go online and share my location, so that I get jobs near me. | Online switch; GPS every 5 s while online; I cannot go offline during a job | 5 | S1, S2 | Done |
| P3 | As a provider, I want job offers with a countdown, so that I can accept or reject quickly. | Offer pops up live with distance and my earning; 45 s timer; when it runs out the next provider gets it | 8 | S1, S2 | Done |
| P4 | As a provider, I want to move the job step by step, so that the customer always knows where I am. | On the way → arrived → OTP → in progress → completed; a skipped step is refused (409) | 8 | S1, S2 | Done |
| P5 | As a fuel rider, I want to upload the pump receipt, so that the delivery is checked automatically. | OCR reads litres and amount; MATCH within 5 %, MISMATCH alerts the pump and admins, UNREADABLE goes to an admin | 8 | S1, S2 | Done |
| P6 | As a provider, I want to see my earnings, so that I know what I made after commission. | Daily chart, per-service totals, the 10 % commission on the service fee only | 5 | S1, S2 | Done |
| P7 | As a provider, I want to see my reviews and leaderboard rank, so that I can improve. | Average, latest comments, weekly leaderboard and badges | 3 | S1, S2 | Done |

### Partner portal (petrol pump or workshop owner)

| ID | User story | Acceptance criteria | Points | Sprint | Status |
|---|---|---|---|---|---|
| R1 | As a **partner**, I want to register my pump or workshop, so that my riders and mechanics can take jobs. | Business details, location on a map, services offered, documents; dashboard opens after approval | 5 | S1, S2 | Done |
| R2 | As a partner, I want to see my providers and their jobs, so that I can manage my team. | List with online status and rating; jobs filtered by service and date; invoice copy without the customer's contact details | 5 | S1, S2 | Done |
| R3 | As a partner, I want earnings per day with a CSV export, so that I can do my accounts. | Daily totals, fuel sales, commission, CSV download | 5 | S1, S2 | Done |
| R4 | As a partner, I want to be told about receipt mismatches, so that I can check my rider. | Notification with the litres and amount read vs. ordered | 3 | S1, S2 | Done |

### Admin portal

| ID | User story | Acceptance criteria | Points | Sprint | Status |
|---|---|---|---|---|---|
| A1 | As an **admin**, I want to approve or reject partners and providers, so that only verified people work. | Pending list; document viewer with zoom; a reason is required to reject; the person is told | 8 | S1, S2 | Done |
| A2 | As an admin, I want a dashboard, so that I see the platform at a glance. | KPI cards, requests per day chart, a live map of providers and jobs | 8 | S1, S2 | Done |
| A3 | As an admin, I want to change fuel prices and service fees, so that prices follow the market. | Values are validated; old → new confirmation; all changes saved in one transaction; new quotes use them at once | 5 | S1, S2 | Done |
| A4 | As an admin, I want to handle SOS alerts, so that nobody is left alone in danger. | Open alerts first, live; map link and customer phone; resolve with a note; the customer is told | 3 | S1, S2 | Done |
| A5 | As an admin, I want to decide unreadable fuel receipts, so that no delivery stays unchecked. | Photo + OCR text; mark MATCH or MISMATCH with a note | 3 | S1, S2 | Done |
| A6 | As an admin, I want to search users and requests and cancel a request, so that I can solve problems. | Filters kept in the URL; request timeline and offers; cancel with a reason | 5 | S1, S2 | Done |
| A7 | As an admin, I want to see flagged providers and all reviews, so that quality stays high. | Flagged = below 3.0 after 5 reviews; review list with filters | 3 | S1, S2 | Done |

### Platform and quality

| ID | User story | Acceptance criteria | Points | Sprint | Status |
|---|---|---|---|---|---|
| Q1 | As a **phone user**, I want to install Hamraah like an app, so that it opens fast and works on a bad network. | Manifest + service worker; offline page; "New version available – refresh" toast; Lighthouse 90+ | 5 | S3 | Done |
| Q2 | As a **keyboard or screen-reader user**, I want every page to be accessible, so that I can use Hamraah too. | Skip link, focus rings, labelled forms, WCAG AA contrast in light and dark mode (axe: 0 violations) | 5 | S3 | Done |
| Q3 | As the **owner**, I want the API hardened, so that attackers cannot misuse it. | helmet headers, CORS from `.env`, rate limits on login and uploads, unknown fields refused, no stack traces, settings checked at startup | 5 | S3 | Done |
| Q4 | As a **developer**, I want automated tests and CI, so that a mistake is caught before the demo. | Jest unit + e2e, Vitest, pytest, Postman; GitHub Actions runs them on every push | 8 | S1, S3 | Done |
| Q5 | As the **student**, I want demo data and viva notes, so that the demo is full and I can explain every part. | `npm run seed:demo` (idempotent, `--reset`); demo script; viva notes | 5 | S3 | Done |

### Not started (next sprints)

| ID | User story | Acceptance criteria | Points | Status |
|---|---|---|---|---|
| F1 | As the owner, I want Hamraah deployed, so that people can use it outside the lab. | Backend + PostgreSQL + ML service + frontend online with HTTPS; secrets only in the host's settings | 8 | Todo |
| F2 | As a customer, I want real JazzCash / Easypaisa payments, so that money really moves. | Sandbox accounts, callback check, refunds | 13 | Todo |
| F3 | As a customer, I want push notifications, so that I am told even when the app is closed. | Web Push with the service worker; opt-in | 5 | Todo |
| F4 | As a customer, I want the app in Urdu, so that more people can use it. | All texts translated; right-to-left layout | 8 | Todo |
| F5 | As a partner, I want to add my own riders, so that I do not need an admin for it. | Invite by phone; the rider joins my pump after approval | 5 | Todo |
| F6 | As a provider, I want a payout history, so that I can see when I was paid. | Payout records and a monthly statement | 5 | Todo |
| F7 | As a customer, I want the scanner to find more lights, so that it misses fewer. | More training photos; recall above 0.6 on the test split | 8 | Todo |

**Totals:** 40 stories done (213 points), 7 in the backlog (52 points).

---

## Sprint plan

| Sprint | Days | Sprint goal | Main stories | Increment (what was shown at the review) |
|---|---|---|---|---|
| **Sprint 1 – Backend** | 1-6 | "Every Hamraah action works through the API, with tests." | API part of C1-C14, C16, C17, P1-P7, R1-R4, A1-A7, Q4 | NestJS API (99 routes by Day 12), PostgreSQL schema, JWT + roles, booking → dispatch → OTP → payment → review, OCR, Socket.io, SOS, weather, voice intent; Swagger; Jest + supertest + Postman |
| **Sprint 2 – Frontend** | 7-11 | "Every portal can be used in the browser, on a phone and a laptop." | UI part of all C, P, R and A stories; live map C7 | React app: customer portal (booking wizard, voice, live tracking), provider portal (offers, active job, earnings), partner and admin portals; light / dark theme |
| **Sprint 3 – ML and polish** | 12-15 | "Hamraah prevents breakdowns and is ready for the viva." | C15, Q1-Q5 | Python ML service with the trained YOLOv8n model, warning-light page; PWA, Lighthouse, accessibility, security hardening, Vitest; CI, demo data, viva documents |

### Sprint 1 – Backend (Days 1-6)

| Day | Work |
|---|---|
| 1 | Project setup, entities, JSON seed with Node `fs`, logger middleware |
| 2 | JWT auth with refresh tokens, roles and guards, vehicles, emergency contacts |
| 3 | Partner and provider sign-up, document uploads, admin approval, nearby search |
| 4 | Pricing strategy, routing, quote, booking, dispatch with 45 s offers, OTP, cancel, tracking link |
| 5 | Payments, wallet, earnings, reviews and flagging, leaderboard, PDF invoices, receipt OCR, notifications + Socket.io |
| 6 | Weather alerts, SOS, voice intent (Gemini or rules), e2e tests, Postman collection |

*Retrospective:* injection tokens (`PRICING_STRATEGY`, `ROUTING_SERVICE`, …) made every outside service easy to fake
in tests, so keep that pattern. To improve: write the e2e test together with each feature, not at the end.

### Sprint 2 – Frontend (Days 7-11)

| Day | Work |
|---|---|
| 7 | Vite + React setup, design system (navy / royal blue / sky), Redux auth, protected and role routes, landing page |
| 8 | Customer portal: booking wizard, voice booking, request page, wallet, notifications |
| 9 | Live tracking map, route and ETA, share-trip page, demo simulation |
| 10 | Provider portal: onboarding, online switch with GPS, offers, active job, earnings |
| 11 | Partner and admin portals: approvals, dashboard and live map, pricing, SOS, receipts, CSV |

*Retrospective:* building each portal on top of a finished API was fast. To improve: check the phone layout every
day (two layout bugs were only found in the Day 13 screenshots).

### Sprint 3 – ML and polish (Days 12-15)

| Day | Work |
|---|---|
| 12 | ML service (FastAPI + ONNX Runtime), training notebook (YOLOv8n in Colab), warning-light page; then the trained model, digits ignored |
| 13 | PWA, lazy portals, Lighthouse, accessibility, ErrorBoundary, 404 / 500 pages, backend hardening, Vitest tests |
| 14 | GitHub Actions CI, this Agile board, the viva demo data (`npm run seed:demo`) |
| 15 | Full end-to-end check of all 3 services, clean-up, demo script and viva notes |

*Retrospective:* measuring (Lighthouse, axe) found problems that looking did not. To improve: more training photos
for the model (recall 0.43).

---

## Definition of Ready

A story can enter a sprint when it has a clear user and goal, acceptance criteria, an estimate, and no open
question about the data it needs.

## Definition of Done

A story is **Done** only when all of these are true:

1. The acceptance criteria are met and shown in the running app (or in Swagger / Postman for API-only work).
2. Input is validated on the server (DTO + `ValidationPipe`) and, for forms, also in the browser.
3. Tests are written and **all** tests pass: backend unit + e2e, frontend Vitest, ml-service pytest, Postman.
4. `npm run lint` shows 0 warnings and the code is formatted with Prettier.
5. The page works at 360, 768 and 1280 px, in light and dark mode, with the keyboard.
6. No secrets in git (`.env` is ignored), no `console.log` left, and the credit line is at the top of each new file.
7. Simple comments explain **why** (for the viva), and the README and the Postman collection are updated.
8. The work is committed and pushed, and the GitHub Actions CI run is green.

---

## The GitHub Project board

The board has three columns, **Todo**, **In progress** and **Done**, with one issue per story above.

| Todo | In progress | Done |
|---|---|---|
| F1 Deploy, F2 Real payments, F3 Push notifications, F4 Urdu UI, F5 Partner adds riders, F6 Payout history, F7 Better model recall | – | C1-C17, P1-P7, R1-R4, A1-A7, Q1-Q5 |

The GitHub CLI (`gh`) was not installed on the development machine, so the board was not created from the command
line. To create it by hand (about 10 minutes):

1. On GitHub open your profile → **Projects** → **New project** → template **Board**, name it **Hamraah**. The
   template already has the columns *Todo*, *In Progress* and *Done*.
2. In the project, **⚙ Settings → Manage access** (or the repository's **Projects** tab → **Link a project**) and
   link the `hamraah` repository.
3. In the repository, **Issues → Labels**: add `customer`, `provider`, `partner`, `admin`, `platform`, and
   `sprint-1`, `sprint-2`, `sprint-3`.
4. For each story, **Issues → New issue**: title `C5 Book a service in a few steps`, body = the user story and its
   acceptance criteria as a checklist (`- [x] ...`), labels = portal + sprint. Add it to the **Hamraah** project.
5. Move the 40 finished stories to **Done** (close those issues) and leave F1-F7 in **Todo**.
6. Optional: add a **Number** field "Story points" in the project and fill it in, then use the **Insights** tab
   to see points per sprint.

With the GitHub CLI installed and logged in (`gh auth login --scopes project`), the same can be scripted:

```bash
gh project create --owner "@me" --title "Hamraah"
gh issue create --repo <owner>/hamraah --title "C5 Book a service in a few steps" \
  --body-file c5.md --label customer,sprint-2
gh project item-add <project-number> --owner "@me" --url <issue-url>
```
