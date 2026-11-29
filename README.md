# EventFlow – High-Concurrency Event Booking Platform

> **Snovasys Fresher Hiring Challenge 2026**  
> A production-ready, transaction-safe, limited-capacity event booking system engineered to prevent seat overselling under extreme concurrent traffic, manage time-to-live (TTL) seat reservations, guarantee idempotent confirmations, and provide real-time inventory reconciliation.

---

## 1. System Architecture & Core Guarantees

EventFlow is built with a strict layered architecture adhering to five foundational guarantees:

```
                      +-----------------------------+
                      | React 19 + TypeScript SPA   |
                      | Vite + Tailwind CSS         |
                      +--------------+--------------+
                                     |
                       REST API / JWT Bearer Token
                                     |
                                     v
+--------------------------------------------------------------------------+
|                     Spring Boot 3.3.5 REST Backend                       |
|                                                                          |
|  [SecurityFilterChain]  -->  [Controllers]  -->  [Transactional Services] |
|   (Stateless JWT, RBAC)       - Auth               - AuthService          |
|                               - Events             - EventService         |
|                               - Holds              - HoldService          |
|                               - Bookings           - BookingService       |
|                               - Reconciliation     - ReconService         |
+------------------------------------+-------------------------------------+
                                     |
                          HikariCP Connection Pool
                                     |
                                     v
+--------------------------------------------------------------------------+
|                         PostgreSQL 16 Database                           |
|                                                                          |
|  - event_inventory (CHECK: capacity = available + held + booked)        |
|  - holds (Atomic state machine: ACTIVE -> CONFIRMED / EXPIRED)           |
|  - bookings (UNIQUE: hold_id, booking_reference)                         |
|  - idempotency_records (UNIQUE: user_id, operation_type, idempotency_key)|
|  - Flyway Versioned Migrations (V1, V2)                                  |
+--------------------------------------------------------------------------+
```

### The 5 Core Guarantees

| ID | Guarantee | Architectural Implementation |
|---|---|---|
| **G1** | **No Overselling** | Guaranteed via atomic conditional database updates: `UPDATE event_inventory SET available_seats = available_seats - :qty, held_seats = held_seats + :qty WHERE event_id = :id AND available_seats >= :qty`. Zero reliance on application-level `if` checks. |
| **G2** | **Zero Seat Leaks / Automatic Expiry** | Holds carry a strict 2-minute Time-To-Live (`expiresAt`). Background `@Scheduled` worker every 10s plus lazy check on read automatically release expired holds. Atomic status change (`ACTIVE -> EXPIRED`) guarantees seats are refunded exactly once. |
| **G3** | **Idempotent Confirmation** | `POST /api/holds/{holdId}/confirm` enforces `Idempotency-Key` header with SHA-256 fingerprinting. Retrying the same key and payload returns the original booking response without duplicate booking creation or inventory modification. Duplicate key with altered payload returns `HTTP 409 Conflict`. |
| **G4** | **Server-Side Authorization** | Client-supplied user IDs in request bodies are rejected. All user identifiers are strictly derived from the authenticated `UserPrincipal`. Ordinary users are prohibited from organizer capabilities (`ROLE_ORGANIZER`). |
| **G5** | **Inventory Invariant Consistency** | Database check constraint `chk_inventory_reconciliation_invariant CHECK (capacity = available_seats + held_seats + booked_seats)` is enforced directly by PostgreSQL on every insert and update. |

---

## 2. Technology Stack

### Backend
- **Language**: Java 21 (LTS)
- **Framework**: Spring Boot 3.3.5
- **Security**: Spring Security 6 (Stateless JWT, BCrypt, `@EnableMethodSecurity`)
- **Persistence**: Spring Data JPA, Hibernate 6 (`ddl-auto=validate`)
- **Database Migrations**: Flyway 10
- **Database Driver**: PostgreSQL JDBC 42.7.4
- **Connection Pool**: HikariCP
- **Testing**: JUnit 5, Mockito, Testcontainers PostgreSQL 16
- **Build Tool**: Maven 3.9

### Frontend
- **Framework**: React 19
- **Language**: TypeScript 5.8
- **Build & Bundler**: Vite 8
- **Styling**: Tailwind CSS 3.4
- **Routing**: React Router 7
- **HTTP Client**: Axios with request/response interceptors
- **Icons**: Lucide React
- **Testing**: Vitest, React Testing Library, JSDOM

### Infrastructure & Deployment
- **Database**: PostgreSQL 16-Alpine
- **Containerization**: Multi-stage Dockerfiles for Backend & Frontend, Docker Compose
- **Web Server**: Nginx Alpine (SPA fallback, Gzip compression)
- **CI/CD**: GitHub Actions workflow running unit tests, PostgreSQL concurrency tests, and production builds

---

## 3. Database Schema Overview

```
+-------------------+       +--------------------+       +-------------------------+
|      users        |       |       events       |       |     event_inventory     |
+-------------------+       +--------------------+       +-------------------------+
| id (PK)           |<-----\| id (PK)            |<-----\| event_id (PK, FK)       |
| email (UQ)        |       | organizer_id (FK)  |       | capacity                |
| password_hash     |       | title              |       | available_seats         |
| first_name        |       | venue              |       | held_seats              |
| last_name         |       | start_time         |       | booked_seats            |
| role              |       | end_time           |       | version                 |
+-------------------+       +--------------------+       +-------------------------+
          |                           |
          |                           |
          v                           v
+------------------------------------------------+       +-------------------------+
|                     holds                      |       |        bookings         |
+------------------------------------------------+       +-------------------------+
| id (PK)                                        |<-----\| id (PK)                 |
| hold_reference (UQ)                            |       | booking_reference (UQ)  |
| user_id (FK)                                   |       | hold_id (UQ, FK)        |
| event_id (FK)                                  |       | user_id (FK)            |
| quantity                                       |       | event_id (FK)           |
| status (ACTIVE, CONFIRMED, EXPIRED, CANCELLED) |       | quantity                |
| expires_at                                     |       | status                  |
+------------------------------------------------+       +-------------------------+
                                                                      |
                                                                      v
                                                         +-------------------------+
                                                         |   idempotency_records   |
                                                         +-------------------------+
                                                         | id (PK)                 |
                                                         | user_id (FK)            |
                                                         | operation_type          |
                                                         | idempotency_key         |
                                                         | request_hash (SHA-256)  |
                                                         | response_payload        |
                                                         | status                  |
                                                         +-------------------------+
```

---

## 4. Complete Booking Lifecycle

1. **Discovery**: Authenticated or guest users browse events (`GET /api/events`). Real-time availability numbers (`available`, `held`, `booked`) are displayed directly from PostgreSQL.
2. **Hold Creation**: An authenticated user requests between 1 and N seats (`POST /api/events/{id}/holds`).
   - PostgreSQL executes atomic decrement on `available_seats` and increment on `held_seats`.
   - If available seats are insufficient, returns `HTTP 409 Conflict`.
   - Returns a hold with exactly 120 seconds TTL.
3. **Countdown & Lock**: The user sees a live 2-minute countdown timer on the UI.
4. **Hold Confirmation**: User clicks confirm (`POST /api/holds/{holdId}/confirm`) sending an `Idempotency-Key` header.
   - Transitions hold status `ACTIVE -> CONFIRMED`.
   - Moves seats `held_seats -> booked_seats` (available seats unchanged).
   - Creates a unique `Booking` record.
   - Caches response in `idempotency_records`.
5. **Idempotent Retries**: If network blips or timeouts occur, client retries with the **same idempotency key**. Backend returns the cached booking without creating a second booking or altering seat counts.
6. **Cancellation**:
   - **Hold Cancellation**: `DELETE /api/holds/{holdId}` transitions hold to `CANCELLED` and moves `held_seats -> available_seats`.
   - **Booking Cancellation**: `DELETE /api/bookings/{bookingId}` transitions booking to `CANCELLED` and moves `booked_seats -> available_seats`.
   - Duplicate cancellation calls are idempotent.

---

## 5. Concurrency & Idempotency Deep Dive

### Atomic Seat Allocation
```sql
UPDATE event_inventory
SET available_seats = available_seats - :quantity,
    held_seats = held_seats + :quantity,
    version = version + 1,
    updated_at = :now
WHERE event_id = :eventId
  AND available_seats >= :quantity;
```
If 100 concurrent threads compete for 1 remaining seat, PostgreSQL serializes the row update. Exactly **one** thread updates 1 row; the other 99 threads update 0 rows and immediately receive `SeatUnavailableException` (`HTTP 409 Conflict`).

### Concurrent Idempotency Collision Handling
When two concurrent requests with identical keys arrive simultaneously:
1. Both requests attempt `BookingConfirmationExecutor.executeConfirmation()` in isolated transactions (`REQUIRES_NEW`).
2. The winning transaction commits the booking and inserts into `idempotency_records`.
3. The losing transaction hits PostgreSQL's unique constraint (`uq_idempotency_user_op_key`).
4. Instead of generic 409 or 500 failure, `resolveConcurrentConfirmation()` catches the constraint violation, polls the committed database state, validates matching request SHA-256 hash, and returns the committed `BookingResponse`. Both callers receive the exact same booking.

---

## 6. Inventory Reconciliation Diagnostic Service

An administrative reconciliation engine monitors database integrity:
- **Calculation Formula**:
  $$\text{Calculated Held} = \sum_{\text{ACTIVE holds}} \text{quantity} \quad (\text{expiresAt} > \text{now})$$
  $$\text{Calculated Booked} = \sum_{\text{CONFIRMED bookings}} \text{quantity}$$
  $$\text{Calculated Available} = \text{Capacity} - \text{Calculated Held} - \text{Calculated Booked}$$
- **Read-Only Diagnostics**: `GET /api/admin/reconciliation` compares stored counters vs calculated actual records without mutating data.
- **Audited Repair**: `POST /api/admin/reconciliation/events/{id}/repair` provides authorized, transactional, pessimistic-locked synchronization of stored counters.

---

## 7. API Reference

### Authentication
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register user (assigned `ROLE_USER` server-side) |
| `POST` | `/api/auth/login` | Public | Authenticate email & password, returns JWT |
| `GET` | `/api/auth/me` | Authenticated | Retrieve current user profile and role |

### Events
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/events` | Public | List paginated events with live inventory |
| `GET` | `/api/events/{id}` | Public | Event details and seat availability |
| `POST` | `/api/events` | `ROLE_ORGANIZER` | Create event and initialize inventory |
| `PUT` | `/api/events/{id}` | Event Owner | Update event details & capacity |
| `DELETE` | `/api/events/{id}` | Event Owner | Delete event (blocked if reservations exist) |

### Seat Holds & Confirmations
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/events/{id}/holds` | Authenticated | Place temporary seat hold (2-minute TTL) |
| `GET` | `/api/holds/{id}` | Hold Owner | Get hold status and remaining seconds |
| `GET` | `/api/holds/my` | Authenticated | Get current user's active/expired holds |
| `DELETE` | `/api/holds/{id}` | Hold Owner | Cancel hold and release held inventory |
| `POST` | `/api/holds/{id}/confirm` | Hold Owner | Confirm hold into booking (`Idempotency-Key` required) |

### Bookings
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/bookings/my` | Authenticated | Retrieve user's bookings |
| `GET` | `/api/bookings/{id}` | Booking Owner | Retrieve booking details by ref/ID |
| `DELETE` | `/api/bookings/{id}` | Booking Owner | Cancel booking and refund inventory |

### Admin & Diagnostics
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/reconciliation` | `ROLE_ORGANIZER` | Diagnostic report of all event inventories |
| `GET` | `/api/admin/reconciliation/events/{id}` | `ROLE_ORGANIZER` | Diagnostic report for single event |
| `POST` | `/api/admin/reconciliation/events/{id}/repair` | Event Owner | Authorized transactional inventory repair |
| `GET` | `/actuator/health` | Public | Health, database connectivity, and probes |

---

## 8. Environment Variables

Configure via `.env` file (copy from `.env.example`):

| Variable | Default | Description |
|---|---|---|
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_NAME` | `eventflow_db` | PostgreSQL database name |
| `DB_USER` | `eventflow_user` | PostgreSQL database username |
| `DB_PASSWORD` | `eventflow_secret` | PostgreSQL database password |
| `JWT_SECRET` | *512-bit key* | Minimum 512-bit secret for HMAC signing |
| `JWT_EXPIRATION_MS` | `86400000` | JWT token validity (24 hours) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Allowed CORS origins (comma-separated) |
| `EVENTFLOW_HOLD_TTL_SECONDS` | `120` | Hold expiration Time-To-Live |
| `EVENTFLOW_HOLD_CLEANUP_RATE_MS` | `10000` | Expiration worker scan frequency |

---

## 9. Local Setup & Execution

### Option A: Complete Docker Compose (Recommended)
Launch PostgreSQL, Spring Boot backend, and React frontend with a single command:
```bash
docker compose up --build
```
- Frontend: `http://localhost` (or `http://localhost:80`)
- Backend API: `http://localhost:8080/api`
- Actuator Health: `http://localhost:8080/actuator/health`

### Option B: Local Development

#### 1. Start PostgreSQL
```bash
docker compose up -d postgres
```

#### 2. Run Backend (Spring Boot)
```bash
cd backend
mvn clean spring-boot:run
```

#### 3. Run Frontend (Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 10. Automated Testing

### Backend Test Suite
```bash
cd backend
mvn test
```
- **Unit & Security Tests**: Verify token issuance, authorization entry points, role boundaries, and business rules.
- **Concurrency Integration Tests (`PostgreSqlConcurrencyIntegrationTest`)**: Uses real PostgreSQL 16 via Testcontainers to verify:
  1. Multiple threads competing for the final available seat.
  2. Concurrent idempotency key inserts.
  3. Reused key with altered request payload.
  4. Confirmation racing with expiration.
  5. Cancellation racing with expiration.
  6. Duplicate simultaneous cancellations.
  7. Invariant check constraint violations.
  8. Transaction rollback state integrity.

### Frontend Test Suite
```bash
cd frontend
npm run test
```
Runs 12 Vitest suites covering Authentication, Protected Routes, Event Listing, Seat Hold Placement, TTL Countdown Timer, Idempotent Confirmation Retry, and Booking Cancellation.

---

## 11. Production Deployment

### Frontend (Vercel)
1. Link repository to Vercel.
2. Root directory: `frontend`.
3. Framework Preset: `Vite`.
4. Environment variable: `BACKEND_API_URL` set to your public backend domain.
5. Deploy. `frontend/vercel.json` ensures client-side routing fallback.

### Backend (Docker / Cloud Hosting)
1. Deploy `backend/Dockerfile` to Railway, Render, Fly.io, or AWS ECS.
2. Provide managed PostgreSQL credentials (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).
3. Flyway migrations execute automatically on startup.
4. Set `CORS_ALLOWED_ORIGINS` to your deployed Vercel domain.
