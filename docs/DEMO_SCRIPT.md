<!-- Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C -->

# Hamraah – 10-minute viva demo script

> Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

What to click, in which order, and with which login. Every password is **`Demo@123`**. All people, businesses,
phone numbers and plates in the demo data are made up.

## Before the viva (10 minutes, at home or before you enter)

1. **Fresh demo data.** Stop the API if it is running, then in `backend/`:
   ```bash
   npm run seed:demo -- --reset
   ```
   This empties `hamraah_db` and fills it again: 40 accounts, requests in every status, an open SOS, receipt
   checks, scans and notifications. (Without `--reset` it only adds what is missing.)
2. **`backend/.env`**: `DEMO_MODE=true` (the customer may start the drive simulation) and
   `ML_SERVICE_URL=http://localhost:8000` (or the port you start the detector on).
3. **Start the 3 services** (one terminal each, see [the commands at the end](#commands-to-start-the-3-services)).
   Check: http://localhost:4000/api/health says `"database":"up"`, and http://localhost:8000/health says
   `"modelLoaded":true`.
4. **Open 3 separate browser sessions** (a login is kept per browser profile, so two tabs of the same window
   would share one login):
   - **Window A** – normal Chrome: http://localhost:5173, log in as **Ayesha** (customer).
   - **Window B** – an Incognito / InPrivate window (or a second browser): log in as **Usman** (provider) and stay
     on his dashboard. He is already **online** at Blue Area.
   - **Window C** – another browser (for example Edge): log in as **Admin**.
   The login page has one button per role in development, so you do not have to type the emails.
5. Have these two files ready to upload: `backend/postman/sample-fuel-receipt.png` (pump receipt) and
   `backend/postman/sample-dashboard.jpg` (dashboard photo).
6. Allow location in Window A, or plan to **tap the map near Blue Area** (the app only serves Islamabad and
   Rawalpindi, so "Use my location" outside them is refused on purpose).

## The script

| Time | Login (window) | What to click | What to say (one line) |
|---|---|---|---|
| 0:00 | – | Landing page http://localhost:5173 | "Hamraah is roadside help for Islamabad and Rawalpindi: rescue, prevent, protect. Three services: React, NestJS + PostgreSQL, and a Python ML service." |
| 0:45 | Admin (C) | **Overview**: the numbers and the live map | "The demo data has a request in every status: searching, accepted, on the way, arrived, in progress. Each dot is a live job." |
| 1:30 | Ayesha (A) | **Book a service** → **Fuel Delivery** → 3 litres → **Continue** → **Use my location** (or tap the map) → type a landmark → **Continue** | "The wizard is one `useReducer`. Every step is checked with the same rules as the backend DTOs." |
| 2:00 | Ayesha (A) | Providers: choose **Usman Ghani** → **Continue** → payment **Card** → **Continue** → **Book now** | "The quote comes from the `PRICING_STRATEGY` token: call-out fee, distance, litres × petrol price, and the night surcharge after 10 pm." |
| 2:20 | Usman (B) | The offer pops up with a 45-second ring → **Accept job** | "The offer arrives over Socket.io in Usman's room. If he waits 45 seconds, the dispatcher offers it to the next provider." |
| 2:40 | Ayesha (A) | The request page: **Pay PKR …** with card `4242 4242 4242 4242` (the fuel is paid first) | "Fuel is paid before the rider leaves, so a rider never buys fuel for nobody. The gateway is a simulated one behind the `PAYMENT_GATEWAY` token." |
| 3:00 | Ayesha (A) | **Simulate the drive** | "The server moves Usman along the real road route every 2 seconds and sends the same `provider:location` events a phone would." |
| 3:05 | Ayesha (A) | While the drive runs (about 1.5 minutes): **Share your trip** → open the tracking link in a new tab | "Family can follow without an account. The share page gets less data than the customer: no phone numbers." |
| 3:40 | Usman (B) | Show his job page: the same map, the ETA, "Demo drive: point x of 45" | "Both screens are in the `request:<id>` room, so they move together." |
| 4:30 | Ayesha (A) | Status becomes **Arrived**; the **OTP** card shows 4 digits | "Usman cannot start without the code that only Ayesha sees. It proves he is really at her car." |
| 4:40 | Usman (B) | Type the OTP → **Verify & start** → **Complete the job** → litres **3**, receipt photo `sample-fuel-receipt.png` → **Complete · PKR …** | "The receipt is read with Tesseract OCR behind the `OCR_SERVICE` token and compared with the order, with 5% tolerance." |
| 5:10 | Ayesha (A) | Reload: **Fuel receipt check: MATCH** → pay the service with card → **Download invoice** (PDF) → 5 stars + comment → **Send review** | "The invoice is made with pdfkit. The review updates Usman's rating and the leaderboard." |
| 5:50 | Ayesha (A) | **Warning lights** → **Upload a photo** → `sample-dashboard.jpg` | "A YOLOv8n model, trained in Colab and exported to ONNX, finds the lights. Each light gets a severity, steps, and a button to book help. Speedometer digits that the dataset also labels are hidden." |
| 6:40 | Admin (C) | **Approvals** → **Go Petroleum I-10 Markaz** → **Approve** → confirm; tab **Providers** → **Danish** → **Approve**; **Owais** → **Reject** with a reason | "Partners and providers cannot work until an admin approves them. `ApprovedGuard` gives 403 until then. A rejection must have a reason." |
| 7:30 | Admin (C) | **Pricing & settings** → change the petrol price → **Review & save** → **Save 1 change** | "The next quote uses the new price. Jobs that are already booked keep their old price." |
| 8:00 | Admin (C) | **SOS centre** → **Zainab Riaz** (open) → **Mark resolved** → note → **Resolve** | "An SOS goes to every admin at once over the `admins` room, with the location, the phone numbers and the tracking link." |
| 8:30 | Admin (C) | **Fuel receipts** → the **MISMATCH** (Zainab's 4 L order, 3 L on the receipt) | "The partner of the rider, Tariq, was told as well. This is how cheating on fuel is caught." |
| 9:00 | – | GitHub: the green **CI** badge in the README; then http://localhost:4000/api/docs | "Every push runs lint, 517 unit tests, 78 end-to-end tests on a PostgreSQL container, the frontend tests and build, and 27 Python tests. Swagger lists all 100 routes." |
| 9:30 | – | Questions | |

**If there is time left**, log in as **Tariq** (`tariq@hamraah.pk`, partner) in Window C: his pump's riders,
their jobs and earnings, and the receipt mismatch of his rider Asif. Or open the **Top providers** leaderboard.

## If something goes wrong

| Problem | What to do |
|---|---|
| "Use my location" says outside the service area | Tap the map near Blue Area and drag the pin. |
| Usman does not get the offer | Check that Window B is Usman's dashboard and says **Online**. If the 45 seconds ran out, Ayesha's page offers **Search again**. |
| "Simulate the drive" is missing | `DEMO_MODE=true` is not set in `backend/.env` (restart the API after changing it), or the fuel is not paid yet. |
| Warning-light page says the detector is offline | The ML service is not running, or `ML_SERVICE_URL` has the wrong port. The rest of the app still works; show the light guide below. |
| A step says 409 | The job is in another status (for example the drive already marked it Arrived). Reload the page. |
| The demo data looks used up | Stop the API, run `npm run seed:demo -- --reset`, start the API again (about 30 seconds). |

## Commands to start the 3 services

```powershell
# Terminal 1 – backend API (http://localhost:4000/api, Swagger at /api/docs)
cd backend
npm run seed:demo            # first time or after a reset: npm run seed:demo -- --reset (API stopped)
npm run start:dev

# Terminal 2 – warning-light detector (http://localhost:8000/health)
cd ml-service
.venv\Scripts\activate
uvicorn app.main:app --port 8000

# Terminal 3 – frontend (http://localhost:5173)
cd frontend
npm run dev
```

If port 8000 is used by another program, start the detector with `--port 8100` and set
`ML_SERVICE_URL=http://localhost:8100` in `backend/.env`.
