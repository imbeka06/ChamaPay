# ChamaPay Backend

Node.js + Express + TypeScript API for the ChamaPay mobile app. Auth, events,
contributions, and M-Pesa (Safaricom Daraja) integration.

## Run

```bash
cd backend
cp .env.example .env      # fill in secrets if needed
npm install
npm run dev               # http://localhost:4000
```

First run seeds `data/db.json` with a dev admin + member and a demo event:

| Role   | Phone        | Password   |
|--------|--------------|------------|
| Admin  | 254712345678 | admin123   |
| Member | 254723456789 | member123  |

> `data/` is a JSON file store so the backend is self-contained for local dev.
> Swap `src/db/store.ts` for Postgres/Supabase in production without changing
> the service layer.

## API contract

Base URL: `http://localhost:4000/api`. All endpoints (except login + M-Pesa
webhook) require `Authorization: Bearer <token>`.

### Auth
| Method | Path | Body | Returns |
|--------|------|------|---------|
| POST | `/auth/login` | `{ phone, password }` | `{ token, user: { id, name, phone, role } }` |

Roles: `admin` | `member`. The role is issued server-side in the JWT (`sub`,
`role` claims) and drives all authorization.

### Events
| Method | Path | Auth | Body | Returns |
|--------|------|------|------|---------|
| GET | `/events` | any | — | `Event[]` (open-first) |
| GET | `/events/:id` | any | — | `Event` |
| POST | `/events` | admin | `{ title, description?, organizerName?, targetKes?, deadline? }` | `Event` (201) |
| PATCH | `/events/:id` | admin | `{ isOpen: boolean }` | `Event` |

### Contributions
| Method | Path | Auth | Body | Returns |
|--------|------|------|------|---------|
| GET | `/events/:id/contributions` | any | — | `Contribution[]` (newest-first) |
| POST | `/events/:id/contributions` | member | `{ contributorName, phone, amountKes }` | `Contribution` (201, **status `pending`**) |
| POST | `/events/:id/contributions/manual` | admin | `{ contributorName, phone?, amountKes, method: 'cash'\|'bank', reference? }` | `Contribution` (201, `isManual`, `success`) |
| GET | `/contributions/:id` | any | — | `Contribution` |

`Event` and `Contribution` field names mirror the mobile `src/domain/models.ts`.
A member contribution is **never** created as `success` — the server promotes it
to `success` only after M-Pesa verification (webhook or re-query).

### Payments (M-Pesa)
| Method | Path | Auth | Body | Returns |
|--------|------|------|------|---------|
| POST | `/payments/mpesa/initiate` | any | `{ contributionId }` | `{ status: 'initiated', checkoutRequestId }` — sends the STK push |
| POST | `/payments/mpesa/webhook` | none (Daraja) | Daraja callback | `{ ResultCode: 0, ... }` — reconciles the contribution |
| POST | `/payments/mpesa/query` | any | `{ checkoutRequestId }` | `{ status }` — re-queries Daraja for the authoritative result |

Payment status model: `initiated → pending → processing → success` (or
`failed`/`cancelled`/`reversed`). The client never marks a payment successful;
only the server does, after provider verification.

### M-Pesa setup (production only)
Fill `MPESA_*` in `.env` (consumer key/secret, passkey, shortcode) and expose
`/api/payments/mpesa/webhook` on a public URL (e.g. ngrok) via
`MPESA_CALLBACK_BASE_URL`. Until credentials are provided, payment endpoints
return `503` and the app runs fully without a provider.
