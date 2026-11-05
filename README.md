# ChamaPay

A mobile app for Kenyan group contributions (chama) and fundraiser collections —
KES currency, M-Pesa payments. Dark navy/slate UI with emerald/teal accents.

- **Mobile:** Expo SDK 58 + React Native + TypeScript + Expo Router (`src/app/`)
- **Backend:** Node.js + Express + TypeScript (`backend/`)
- **Product spec:** [`GUIDELINES.md`](GUIDELINES.md) (the working agreement for any coding agent)

## Repo layout

```
src/                  # mobile app
  app/                # Expo Router routes: login, (member)/, (admin)/
  components/         # reusable UI (common, events, contributions)
  context/            # AuthContext (session + role)
  services/           # api client + auth/events/share services (only place that fetches)
  domain/             # models, validation, calculations (pure, tested)
  theme/              # design tokens
  utils/              # csv, format
backend/              # API (see backend/README.md for the full contract)
```

## Run locally

**1. Backend** (port 4000 — 3000 collides with other processes on this host):

```bash
cd backend
cp .env.example .env     # only needed to set real M-Pesa creds
npm install
npm run dev              # http://localhost:4000/api
```

First run seeds dev accounts (see `backend/README.md`).

**2. Mobile:**

```bash
npm install
npx expo start
```

Point the app at the backend via `EXPO_PUBLIC_API_URL`. The default is
`http://localhost:4000/api`, which works in the iOS simulator / web. On a
**physical device**, `localhost` refers to the phone itself — use your machine's
LAN IP instead:

```bash
EXPO_PUBLIC_API_URL=http://192.168.x.x:4000/api npx expo start
```

**Dev accounts:** admin `0712 345 678` / `admin123` · member `0723 456 789` / `member123`.

## Commands

```bash
npm run lint          # eslint (expo lint)
npm run typecheck     # tsc --noEmit
npm test              # jest (domain unit tests)
npx expo-doctor       # dependency/config health
```

Backend: `cd backend && npm run typecheck` and `npm run build`.

## Release checklist

- [ ] `npm run lint` clean
- [ ] `npm run typecheck` clean (mobile + backend)
- [ ] `npm test` green
- [ ] `npx expo-doctor` 20/20
- [ ] `npx expo export --platform android` bundles without errors
- [ ] `cd backend && npm run build` compiles
- [ ] Backend `.env` has a strong `JWT_SECRET` (not the dev default)
- [ ] `EXPO_PUBLIC_API_URL` points at the deployed backend (HTTPS)
- [ ] `userInterfaceStyle` change (if any) is baked into a **new native build**, not OTA
- [ ] App icon + splash configured in `app.json`

## Known limitations / next steps

- **M-Pesa is scaffolded but not live.** The backend has the full Daraja
  client (STK push + query) and an idempotent webhook, but real Safaricom
  credentials + a public webhook URL are required. Until then payment endpoints
  return `503`.
- **The mobile contribute flow records a PENDING contribution** but does not yet
  trigger the STK push / poll for verification — that in-app payment lifecycle
  UI is the remaining piece, blocked on the above credentials.
- **Persistence is a JSON file** (`backend/data/db.json`) for self-contained dev;
  swap `backend/src/db/store.ts` for Postgres/Supabase for production.
- **Member onboarding** (register / join-via-invite-code) is not yet built —
  members are currently seeded.

## Security notes

- No M-Pesa PIN is ever collected or stored; the official flow handles PIN entry.
- Passwords are scrypt-hashed server-side; JWTs carry `sub` + `role` claims.
- Admin actions are enforced server-side (`requireRole('admin')`), not just hidden.
- A payment is never marked successful by the client — only the server, after
  provider verification (webhook or re-query).
- Provider secret keys live only in the backend `.env`, never in the mobile bundle.
