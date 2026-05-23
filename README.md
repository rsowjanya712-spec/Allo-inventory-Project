# Allo — Inventory & Reservation Platform

Multi-warehouse inventory with race-condition-safe reservations.

## Local setup

### Prerequisites

- Node.js 18+
- A hosted Postgres instance (Supabase, Neon, or Railway — all have free tiers)
- Optional: Upstash Redis (for idempotency bonus)

### 1. Clone & install

```bash
git clone <repo>
cd allo-inventory
npm install
```

### 2. Environment variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

| Variable | Description |
|---|---|
| `DATABASE_URL` | Postgres connection string (with `?pgbouncer=true` for Supabase) |
| `DIRECT_URL` | Direct Postgres URL (no pooler — for migrations) |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL (optional — for idempotency) |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis token (optional) |
| `RESERVATION_TTL_MINUTES` | Hold duration — defaults to `10` |
| `CRON_SECRET` | Secret for the expiry cron endpoint |

### 3. Migrate & seed

```bash
npm run db:migrate   # runs prisma migrate dev
npm run db:seed      # seeds 4 products × 3 warehouses
```

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## How the concurrency guarantee works

The core of the exercise is `POST /api/reservations`. When two requests arrive simultaneously for the last unit of a SKU:

1. Both open a Postgres transaction.
2. Both execute `SELECT ... FOR UPDATE` on the `StockLevel` row.
3. **One wins the row lock.** The other blocks.
4. The winner reads `available = total - reserved`, finds `available >= quantity`, increments `reserved`, and creates the reservation. It commits.
5. The blocked request unblocks, re-reads the row (now seeing the committed write), finds `available = 0`, and throws → 409.

This is correct under PostgreSQL's default `READ COMMITTED` isolation because `FOR UPDATE` forces the blocked transaction to re-read the row after the lock is released, picking up the committed change. No Redis, no application-level mutex needed.

See `app/api/reservations/route.ts` for the implementation.

---

## How reservation expiry works

Two mechanisms, both needed:

**Vercel Cron (every minute):**
`/api/cron/expire-reservations` runs on a `* * * * *` schedule (configured in `vercel.json`). It finds all `PENDING` reservations where `expiresAt < now`, marks them `RELEASED`, and decrements `reserved` on the corresponding `StockLevel` rows — in a single transaction.

The endpoint is protected by a `CRON_SECRET` bearer token to prevent public abuse.

**Lazy cleanup on read:**
`POST /api/reservations/:id/confirm` checks `expiresAt` before confirming. If expired, it releases the reservation on the spot and returns 410. This ensures the edge case where the cron hasn't run yet is handled correctly from the user's perspective.

The cron is authoritative for bulk cleanup; lazy cleanup is the safety net for individual flows.

---

## Idempotency (bonus)

If `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set, the `POST /api/reservations` and `POST /api/reservations/:id/confirm` endpoints support idempotent retries via an `Idempotency-Key` header.

On first request: run the operation, cache `{ status, body }` in Redis at `idem:<endpoint>:<key>` with a 24-hour TTL.

On retry with the same key: return the cached response immediately, without re-running the side effect.

If Redis is not configured, the endpoints work normally without idempotency.

---

## Trade-offs & what I'd do differently

**What's here:**
- Race-condition-free reservations via `SELECT FOR UPDATE`
- Dual expiry: cron + lazy cleanup on confirm
- Idempotency via Redis with graceful degradation
- Clean DTOs — no Prisma internals leak to the client
- Zod validation shared between API and client

**What I'd add with more time:**
- **WebSockets / SSE for stock updates** — currently the product listing is a server component that re-fetches on navigation. A real app would push stock changes so all open tabs update in real time.
- **Optimistic UI on the product page** — the Reserve button triggers a full navigation to the checkout page. In production you'd want an inline "reserved" state before redirecting.
- **Retry logic with exponential backoff** on the client for transient network errors.
- **Audit log table** — a `ReservationEvent` table tracking every status transition with timestamps and actor, useful for ops debugging.
- **Rate limiting** on `POST /api/reservations` per IP/session to prevent hold-flooding attacks.
- **Tests** — at minimum, a concurrent-reservation integration test: two simultaneous `fetch` calls for a product with 1 unit should return exactly one 201 and one 409.
