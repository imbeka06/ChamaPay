# ChamaPay Backend

Node.js + Express + TypeScript API for the ChamaPay mobile app. Auth, events,
memberships, contributions, and M-Pesa collection through **Paystack**.

## Run

```bash
cd backend
cp .env.example .env      # only needed for a real Paystack key
npm install
npm run dev               # http://localhost:4000
```

First run seeds `data/db.json` with a dev admin + member, two events and their
memberships:

| Role   | Phone        | Password   |
|--------|--------------|------------|
| Admin  | 254712345678 | admin123   |
| Member | 254723456789 | member123  |

> `data/` is a JSON file store so the backend is self-contained for local dev.
> Swap `src/db/store.ts` for Postgres/Supabase in production without changing
> the service layer. Set `CHAMAPAY_DATA_DIR` to move the file elsewhere (the
> end-to-end script points it at a temporary directory).

## Commands

```bash
npm run dev        # tsx watch
npm run typecheck  # tsc --noEmit
npm test           # node test runner through tsx (no database needed)
npm run test:e2e   # full API flow against a mocked Paystack (no credentials)
npm run build      # compiles to dist/
npm start          # runs the compiled server
```

## API contract

Base URL: `http://localhost:4000/api`. All endpoints except login, register and
the Paystack webhook require `Authorization: Bearer <token>`.

### Auth
| Method | Path | Body | Returns |
|--------|------|------|---------|
| POST | `/auth/login` | `{ phone, password }` | `{ token, user }` |
| POST | `/auth/register` | `{ name, phone, password }` | `{ token, user }` (201, member) |
| PATCH | `/auth/me` | `{ name }` | `PublicUser` |
| PATCH | `/auth/password` | `{ currentPassword, newPassword }` | `{ ok: true }` |

Roles: `admin` | `member`. The role is issued server-side in the JWT (`sub`,
`role` claims) and drives all authorization. Self-registration can only create
members; admins are provisioned server-side. Passwords are at least 8 characters.

### Events
| Method | Path | Auth | Body | Returns |
|--------|------|------|------|---------|
| GET | `/events` | any | — | `Event[]` — admin: all, member: joined only |
| GET | `/events/:id` | member of it / admin | — | `Event` |
| POST | `/events/join` | member | `{ inviteCode }` | `{ event, alreadyJoined }` |
| POST | `/events` | admin | `{ title, description?, organizerName?, targetKes?, deadline? }` | `Event` (201) |
| PATCH | `/events/:id` | admin | any of the create fields, `null` clears, plus `isOpen` | `Event` |
| DELETE | `/events/:id` | admin | — | `{ ok: true }` — removes its contributions and memberships |
| GET | `/events/:id/contributions` | member of it / admin | — | `Contribution[]` (newest-first) |

Deadlines are ISO-8601 and must be in the future when set. Contributions are
refused once an event is closed **or** past its deadline (`409`).

### Contributions
| Method | Path | Auth | Body | Returns |
|--------|------|------|------|---------|
| POST | `/events/:id/contributions` | member of it | `{ contributorName, phone, amountKes }` | `Contribution` (201, **`pending`**) |
| POST | `/events/:id/contributions/manual` | admin | `{ contributorName, phone?, amountKes, method: 'cash'\|'bank', reference? }` | `Contribution` (201, `isManual`, `success`) |
| GET | `/contributions/:id` | member of the event / admin | — | `Contribution` |
| POST | `/contributions/:id/void` | admin | `{ reason? }` | `Contribution` (`reversed`) |

`Event` and `Contribution` field names mirror the mobile `src/domain/models.ts`.
A member contribution is **never** created as `success` — the server promotes it
only after Paystack verification. Voiding keeps the row (audit trail) and
removes it from collected totals.

### Payments (M-Pesa via Paystack)
| Method | Path | Auth | Body | Returns |
|--------|------|------|------|---------|
| GET | `/payments/config` | any | — | `{ provider: 'paystack', configured, currency: 'KES' }` |
| POST | `/payments/mpesa/initiate` | owner / admin | `{ contributionId }` | `{ status: 'initiated', reference, displayText }` — sends the STK push |
| POST | `/payments/mpesa/webhook` | Paystack (signature) | Paystack charge event | `{ status: true, outcome }` |
| POST | `/payments/mpesa/verify` | owner / admin | `{ contributionId }` | `{ status, receipt?, failureReason?, contribution }` |
| POST | `/payments/mpesa/reconcile` | admin | `{ eventId }` | `{ checked, confirmed, failed, stillPending, errors }` |

Payment status model: `pending → initiated → processing → success` (or
`failed` / `cancelled` / `reversed`). The client never marks a payment
successful; only the server does, after Paystack confirms it.

**Webhook safety**

- `x-paystack-signature` (HMAC SHA512 of the raw body, keyed with the secret
  key) and the newer `Paystack-Signature` header are both verified; anything
  else gets `401`.
- Reconciliation is idempotent: confirmed and reversed rows are never
  downgraded, and a charge whose amount differs from the contribution is
  recorded as failed rather than confirmed.
- `charge.success` confirms, `charge.failed` records the provider reason, and
  `refund.processed` reverses. A `charge.success` arriving after a confirmed
  row is ignored.

### Paystack setup

1. Create a Paystack account for a Kenya-based business and complete onboarding.
2. Dashboard → Settings → API Keys & Webhooks → copy the **secret key**
   (`sk_test_…` for sandbox, `sk_live_…` when live) into `PAYSTACK_SECRET_KEY`.
3. Expose the API publicly (e.g. `ngrok http 4000`) and set the webhook URL in
   the dashboard to `https://<your-host>/api/payments/mpesa/webhook`.
4. Test with a Safaricom line: `POST /payments/mpesa/initiate` returns
   `displayText` and the customer receives an STK push; the webhook (or
   `verify`) moves the contribution to `success`.

Paystack requires an email per charge. Members only have phone numbers, so the
server derives `<phone>@PAYSTACK_EMAIL_DOMAIN` (default `chamapay.app`).

Until `PAYSTACK_SECRET_KEY` is set, `/payments/config` reports
`configured: false`, initiate/verify/reconcile return `503`, and the app records
pending contributions without charging.

## Security notes

- No M-Pesa PIN is ever collected or stored; the official STK flow handles it.
- Passwords are scrypt-hashed server-side; JWTs carry `sub` + `role` claims.
- Admin actions are enforced server-side (`requireRole('admin')`), not just hidden.
- Members can only read events and contributions they joined, and see
  contributor phone numbers masked; only admins see the full number.
- Provider secret keys live only in the backend `.env`, never in the mobile bundle.
- Helmet, a CORS allowlist (`CORS_ORIGINS`) and auth rate limiting are enabled;
  requests are logged without bodies.
- Set a strong `JWT_SECRET` and use HTTPS for anything beyond local development.
