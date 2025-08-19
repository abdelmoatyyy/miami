# EventX Studio — Backend Requirements (Node.js + Express + MongoDB)

## 0) Goal & Scope
Build a secure, scalable REST API that powers EventX Studio. It must support **Admins** and **Users**, ticket booking with **seat selection**, **QR codes** for check‑in, and **analytics** for sales and attendee insights. JWT auth with role‑based access control (RBAC) is required. Payment is **simulated** (no gateway).

---

## 1) Tech Stack & Standards
- **Runtime:** Node.js LTS
- **Framework:** Express.js
- **Database:** MongoDB Atlas (Mongoose ODM)
- **Auth:** JWT (Access + Refresh), bcrypt for hashing
- **Validation:** zod (with express middleware)
- **QR Codes:** `qrcode` (server-side generation as PNG buffer or data URL)
- **Logging:** `pino`
- **Dates:** `dayjs` (UTC everywhere; client sends ISO-8601)
- **Testing:** Jest + supertest
- **Docs:** OpenAPI 3 (Swagger UI via `swagger-ui-express`)
- **Deployment:** Render/Heroku (server), MongoDB Atlas (DB)
- **Style:** ESM or CJS (pick one and stick to it), Prettier + ESLint

---

## 2) Architecture
- `src/`
  - `config/` (env, db, cors, logger)
  - `modules/`
    - `auth/` (controllers, routes, service)
    - `users/`
    - `events/`
    - `tickets/`
    - `analytics/`
    - `notifications/`
    - `reports/`
    - `checkin/`
  - `middlewares/` (auth, rbac, validate, error, rate-limit)
  - `utils/` (jwt, crypto, csv, pagination, queryBuilder)
  - `tests/`
  - `app.ts` / `server.ts`

**Non-goals (for v1):**
- Real payment gateway
- Complex seat map editors (keep to simple grid or linear numbering)
- Complex marketing automation

---

## 3) Data Model (Mongoose)
### User
```ts
{
  _id: ObjectId,
  role: 'ADMIN' | 'USER',
  name: string,
  email: string (unique, lowercased, indexed),
  passwordHash: string,
  age?: number,             // optional; for analytics
  gender?: 'male'|'female'|'other',
  interests?: string[],     // for analytics
  location?: string,        // city or country
  createdAt: Date,
  updatedAt: Date
}
```

### Event
```ts
{
  _id: ObjectId,
  title: string,
  description?: string,
  startAt: Date,            // ISO; UTC
  endAt?: Date,
  venue: { name: string, address?: string },
  price: number,            // in chosen currency (assume USD or EGP)
  capacity: number,         // total seats
  seating: {
    type: 'linear' | 'grid',
    total: number,          // must equal capacity
    grid?: { rows: number, cols: number, labels?: string[][] }
  },
  status: 'upcoming' | 'active' | 'closed', // derived from dates + admin override
  tags?: string[],
  bannerUrl?: string,
  createdBy: ObjectId (User ADMIN),
  createdAt: Date,
  updatedAt: Date
}
```

### Ticket
```ts
{
  _id: ObjectId,
  eventId: ObjectId,
  userId: ObjectId,
  seatNo: string,          // e.g., "A-12" or "57"
  pricePaid: number,
  status: 'booked' | 'cancelled' | 'checked_in',
  qr: {
    payload: string,       // signed compact string (see QR section)
    pngDataUrl?: string    // optional cached data URL
  },
  issuedAt: Date,
  checkInAt?: Date
}
```

### Notification
```ts
{
  _id: ObjectId,
  userId: ObjectId,
  type: 'EVENT_REMINDER' | 'TICKET_CONFIRMED',
  title: string,
  message: string,
  scheduledAt?: Date,
  sentAt?: Date,
  readAt?: Date,
  meta?: Record<string, any>
}
```

### (Optional) Hold (if you implement seat holds)
```ts
{
  _id: ObjectId,
  eventId: ObjectId,
  seatNo: string,
  userId: ObjectId,
  expiresAt: Date          // TTL index to auto-expire
}
```

**Indexes:**
- Users: `email` unique
- Events: `startAt`, `status`, text index on `title`/`description`
- Tickets: `eventId`, `userId`, `status`
- Holds: TTL on `expiresAt`

---

## 4) Security & Auth
- **JWT Access (15m)** & **Refresh (7d)**. Access in Authorization header: `Bearer <token>`.
- **Refresh** via `/auth/refresh` (token in httpOnly cookie or header—choose and document).
- **Password hashing:** bcrypt (10–12 rounds).
- **RBAC:** Guard routes with roles. Only **ADMIN** can CRUD events, view analytics, check-in.
- **CORS:** Allow frontend origin only. Send credentials if using cookie refresh.
- **Rate limit:** Auth & booking routes (e.g., 10 req/min/IP).
- **Input validation:** zod schemas per route.
- **Audit:** Log admin actions (create/update/delete event, check-in).

---

## 5) API Spec (High Level)
Base URL: `/api/v1`

### Auth
- `POST /auth/register` – body: `{name,email,password}` → 201 user + tokens
- `POST /auth/login` – body: `{email,password}` → 200 user + tokens
- `POST /auth/refresh` – uses refresh token → 200 new access token
- `POST /auth/logout` – invalidate refresh (server-side list/rotation or client delete)

### Users
- `GET /users/me` (auth) → profile
- `PATCH /users/me` (auth) → update profile fields (age, gender, interests, location)

### Events
- `GET /events` – public; query: search, tags, status, date range, pagination, sort
- `GET /events/:id` – public
- `GET /events/:id/seats` – public; returns availability map
- `POST /events` (ADMIN) – create
- `PATCH /events/:id` (ADMIN) – update
- `DELETE /events/:id` (ADMIN) – delete (soft delete recommended)

### Booking & Tickets
- **Atomic booking** (simple v1):
  - `POST /events/:id/book` (USER)
    - body: `{ seats: string[] }` (one or multiple)
    - server validates availability in a **transaction**; creates tickets; returns tickets.
- **Optional seat hold** (advanced v1.1):
  - `POST /events/:id/hold` – create short hold (5 min) for seats
  - `DELETE /events/:id/hold/:holdId` – release
- `GET /tickets/my` (USER) – list own tickets
- `GET /tickets/:ticketId` (auth owner or ADMIN)
- `POST /tickets/:ticketId/cancel` (USER) – allowed until `startAt - policyMinutes`

### QR & Check-in
- **QR payload format (signed):**
  - `base64url( JSON.stringify({ tid, eid, ts }) ).<HMAC-SHA256 signature>`
  - signature secret: `QR_SIGN_SECRET`
- `GET /tickets/:ticketId/qr` (USER) – returns PNG data URL (or generated on create)
- `POST /checkin/scan` (ADMIN) – body: `{ qrPayload }` → validates signature + status, marks `checked_in`, returns attendee info

### Analytics (ADMIN)
- `GET /analytics/overview?range=7d|30d|custom&from&to`
  - totals: events, tickets sold, revenue, unique attendees
- `GET /analytics/attendees?group=age|gender|location|interest`
  - returns buckets and counts
- `GET /analytics/events/popularity` – tickets sold per event

### Reports (ADMIN)
- `GET /reports/export?entity=tickets|attendees|events&format=csv`
  - streams CSV; large-data safe

### Notifications
- `GET /notifications` (USER)
- (Server job) send `EVENT_REMINDER` at T‑24h before `startAt`

### Health
- `GET /health` → `{ status:'ok', uptime, version }`

---

## 6) Validation Schemas (zod) — Examples
- Register: name (2–60), email, password (>=8, 1 number)
- Event: title (3–120), startAt (future), capacity (>0), price (>=0), seating config valid
- Booking: seats non-empty, max seats per order (e.g., 6)

---

## 7) Business Rules
- Event `status` auto-derives from now vs `startAt/endAt`; admin can force `closed`.
- A seat can be sold **once**. Use unique compound index: `{ eventId, seatNo }`.
- Ticket cancellation cutoff: e.g., **2 hours before start**.
- Check-in allowed only for `booked` tickets; each ticket scanned once.
- Simulated payment always succeeds; record `pricePaid = event.price`.

---

## 8) Background Jobs
- `node-cron` job every hour: schedule reminders for events in next 24h.
- TTL cleanup for optional holds collection.

---

## 9) Environment Variables
```
PORT=
MONGODB_URI=
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=7d
QR_SIGN_SECRET=
CORS_ORIGIN=
LOG_LEVEL=info
```

---

## 10) Testing & Seed
- Seed script: creates 1 admin, 20 users, 10 events (mixed sizes), random tickets.
- Jest tests: auth, event CRUD, booking race condition (parallel attempts), check-in, analytics.
- Postman collection exported under `/docs/postman/`.

---

## 11) Deployment Checklist
- Health check route
- Proper CORS & HTTPS enforced
- Environment variables set
- MongoDB indexes ensured (`mongoose.syncIndexes()` once)
- Logging to stdout (pino) + error boundaries
- OpenAPI served at `/docs`

---

## 12) Step‑by‑Step Plan (Phases & Acceptance Criteria)
**Phase 1 – Setup & Auth**
1. Scaffold Express + Mongo connection + logger + error handler.
2. Implement `/auth/register`, `/auth/login`, `/auth/refresh`, `/users/me`.
3. RBAC middleware & tests.
**Done when**: Can register/login, get profile, refresh token; eslint passes; CI green.

**Phase 2 – Events CRUD**
1. Event model, routes (ADMIN create/update/delete), public list/detail.
2. Seat availability endpoint.
**Done when**: Admin can CRUD; public list supports filters & pagination.

**Phase 3 – Booking & Tickets**
1. Atomic booking with transaction and unique `{eventId, seatNo}` index.
2. Generate QR payload + PNG on ticket creation.
3. My tickets endpoints.
**Done when**: A user can book seats and see QR codes; duplicates prevented under load.

**Phase 4 – Check-in**
1. `/checkin/scan` verifies signature, marks checked_in, idempotent.
**Done when**: Admin can scan QR and attendee is marked checked in once.

**Phase 5 – Analytics & Reports**
1. Overview, attendees grouping, popularity.
2. CSV export streaming.
**Done when**: Admin dashboard numbers match DB; CSV downloads open in Excel.

**Phase 6 – Notifications**
1. Reminder job + endpoint to list notifications.
**Done when**: Users scheduled for events in 24h receive reminders (in-app or email if added).

**Phase 7 – Hardening & Deploy**
1. Rate limits, input validation everywhere, seeds, CI, OpenAPI docs.
2. Deploy to Render/Heroku + MongoDB Atlas.
**Done when**: Live API reachable, `/health` ok, Swagger available.
