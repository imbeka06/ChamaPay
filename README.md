# ChamaPay

A mobile app for Kenyan group contributions (chama) and fundraiser collections —
KES currency, M-Pesa payments through Paystack. Dark navy/slate UI with
emerald/teal accents.

- **Mobile:** Expo SDK 58 + React Native + TypeScript + Expo Router (`src/app/`)
- **Backend:** Node.js + Express + TypeScript (`backend/`)
- **Payments:** Paystack M-Pesa STK push (charge → webhook / verify)

## Repo layout

```
src/                  # mobile app
  app/                # Expo Router routes: login, register, (member)/, (admin)/
  components/         # reusable UI (common, events, contributions)
  context/            # AuthContext (session, role, 401 sign-out)
  features/           # shared feature components (event form, profile)
  services/           # api client + auth/events/payments/share (only place that fetches)
  domain/             # models, validation, calculations, deadlines, payments (pure, tested)
  theme/              # design tokens
  utils/              # csv, date, format, errors
backend/              # API (see backend/README.md for the full contract)
```

## What the app does

**Members**

- Sign in, or self-register with name + phone + password.
- Join an event with the organiser's invite code (`CP-…`); they only see events
  they joined.
- Contribute: enter a phone and amount, receive the M-Pesa STK push, and follow
  the payment status screen (polling, manual re-check, retry on failure).
- Open a receipt once the provider confirms, and edit their name, password and
  biometric unlock from the profile tab.

**Admins**

- Create, edit, close/reopen and delete events; target, deadline and invite code.
- Record cash/bank contributions manually, with an audit trail.
- Void a mistaken contribution (kept as `reversed`).
- Re-check unsettled M-Pesa payments against Paystack.
- Share a WhatsApp summary or export the ledger as CSV.

## Run locally

**1. Backend** (port 4000 — 3000 collides with other processes on this host):

```bash
cd backend
cp .env.example .env     # only needed for a real Paystack key
npm install
npm run dev              # http://localhost:4000/api
```

First run seeds dev accounts and demo memberships (see `backend/README.md`).

**2. Mobile:**

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS). The phone and
the computer must be on the same Wi-Fi.

In development the app reuses the Expo packager host for the API, so scanning
reaches the backend on port 4000 without any setup. Override it with
`EXPO_PUBLIC_API_URL` when the backend lives elsewhere:

```bash
EXPO_PUBLIC_API_URL=http://192.168.x.x:4000/api npx expo start
```

Common failures: `Could not reach the server. Is the backend running?` means the
API is not up on port 4000 (or a firewall blocks it); an Expo Go "incompatible
SDK" screen means the app on the phone is older than SDK 58 — update Expo Go
from the store, or run `npx expo start --tunnel` if your network isolates
clients (set `EXPO_PUBLIC_API_URL` to a tunnel for the backend too).

**Dev accounts:** admin `0712 345 678` / `admin123` · member `0723 456 789` / `member123`.

## Commands

```bash
npm run lint          # eslint (expo lint)
npm run typecheck     # tsc --noEmit
npm test              # jest (domain + utils unit tests)
npx expo-doctor       # dependency/config health
```

Backend: `cd backend && npm test`, `npm run test:e2e`, `npm run typecheck`,
`npm run build`. `test:e2e` starts a mocked Paystack provider and the real API
against a throwaway database, so the whole payment lifecycle can be verified
without credentials.

## Enabling real M-Pesa payments

1. Create a Paystack account for a Kenya-based business and finish onboarding.
2. Put the **secret key** in `backend/.env` as `PAYSTACK_SECRET_KEY`
   (`sk_test_…` first, `sk_live_…` for real money).
3. Expose the backend publicly (e.g. `ngrok http 4000`) and register
   `https://<your-host>/api/payments/mpesa/webhook` under
   Dashboard → Settings → API Keys & Webhooks → Webhook URL.
4. Restart the backend. `GET /api/payments/config` should report
   `configured: true`, and contributions will trigger STK pushes.

Without a key the app still runs end to end: contributions are recorded as
`pending` and the UI says payments are not switched on.

## Release checklist

- [ ] `npm run lint` clean
- [ ] `npm run typecheck` clean (mobile + backend)
- [ ] `npm test` green (mobile + backend)
- [ ] `npx expo-doctor` 20/20
- [ ] `npx expo export --platform android` bundles without errors
- [ ] `cd backend && npm run build` compiles
- [ ] Backend `.env` has a strong `JWT_SECRET` (not the dev default)
- [ ] `PAYSTACK_SECRET_KEY` is the live key and the webhook is registered
- [ ] `CORS_ORIGINS` is an explicit allowlist, not `*`
- [ ] `EXPO_PUBLIC_API_URL` points at the deployed backend (HTTPS)
- [ ] `userInterfaceStyle` change (if any) is baked into a **new native build**, not OTA
- [ ] App icon + splash configured in `app.json`

## Known limitations / next steps

- **Persistence is a JSON file** (`backend/data/db.json`) for self-contained dev;
  swap `backend/src/db/store.ts` for Postgres/Supabase for production.
- **No group entity yet.** Events are the unit of membership; a chama that wants
  several separate groups needs either multiple events or a future group model.
- **Payments use a derived placeholder email** (`<phone>@PAYSTACK_EMAIL_DOMAIN`)
  because members have no email address; give users real emails before enabling
  receipts/invoices from Paystack.
- **Refunds are recorded, not initiated.** Paystack refunds are actioned in the
  Paystack dashboard and reconciled through `refund.processed`.

## Security notes

- No M-Pesa PIN is ever collected or stored; the official flow handles PIN entry.
- Passwords are scrypt-hashed server-side; JWTs carry only the `sub` claim.
- Organiser actions are enforced server-side by event ownership (`createdBy`).
- Members only see events and contributions they joined, with contributor
  phones masked in the ledger; organiser views keep the full number.
- The demo account box on the login screen shows only in development builds
  (`__DEV__`), never in a release APK or AAB.
- Biometric unlock prompts automatically on the lock screen, so a returning user
  does not need the password.
- A payment is never marked successful by the client — only the server, after
  provider verification (webhook or re-query).
- Provider secret keys live only in the backend `.env`, never in the mobile bundle.
