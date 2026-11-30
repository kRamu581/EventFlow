# EventFlow

[![Build & Verification](https://img.shields.io/badge/build-passing-brightgreen?style=flat-square)](https://github.com/kRamu581/EventFlow)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![Java 21](https://img.shields.io/badge/Java-21%20LTS-orange?style=flat-square&logo=openjdk)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-brightgreen?style=flat-square&logo=springboot)](https://spring.io/projects/spring-boot)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20Alpine-blue?style=flat-square&logo=postgresql)](https://www.postgresql.org/)
[![React 19](https://img.shields.io/badge/React-19%20SPA-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)

> **EventFlow** is a high-concurrency, transaction-safe event discovery and ticket reservation platform engineered to handle flash-crowd demand without seat overselling, inventory leakage, or double-booking.

Developed as a reference implementation for the **Snovasys Fresher Hiring Challenge 2026**, EventFlow combines a resilient **Spring Boot 3.3.5 / Java 21** backend with a high-performance **PostgreSQL 16** persistence layer and an editorial **React 19 / TypeScript** single-page application inspired by modern product design standards.

---

## Table of Contents

- [What is EventFlow?](#what-is-eventflow)
- [Key Architectural Features](#key-architectural-features)
- [System Architecture](#system-architecture)
- [Core Guarantees](#core-guarantees)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Quick Start with Docker Compose](#quick-start-with-docker-compose)
  - [Building and Running from Source](#building-and-running-from-source)
- [Database Schema & Invariants](#database-schema--invariants)
- [API Reference](#api-reference)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [Security](#security)
- [Code of Conduct](#code-of-conduct)
- [License](#license)

---

## What is EventFlow?

EventFlow is an open-source distributed booking platform designed for limited-capacity venues and live experiences where hundreds or thousands of simultaneous buyers compete for the final remaining seats.

Unlike traditional booking systems that rely on naive application-level checks, EventFlow pushes critical concurrency boundaries directly to the database engine. By combining atomic row-level conditional updates, pessimistic locking, Time-To-Live (TTL) hold workers, and cryptographic idempotency key resolution, EventFlow guarantees that inventory can never be oversold or leaked under any circumstance.

### Highlights

* **Atomic Seat Allocation**: Prevents race conditions at the database row level without in-memory locks.
* **Temporary Seat Holds (2-Minute TTL)**: Seats are temporarily reserved while attendees complete their checkout, automatically returning to inventory if expired.
* **Cryptographic Idempotent Confirmation**: Guarantees exactly-once booking semantics using SHA-256 fingerprinting.
* **Continuous Inventory Reconciliation**: Built-in diagnostic reconciliation engine with automated and audited repair capabilities.
* **Editorial SaaS UI**: Interactive discovery grid, monthly calendar with category filters, and digital Apple Wallet ticket pass generation with instant QR codes.

---

## Key Architectural Features

### 1. Database-Level Concurrency Control
```sql
UPDATE event_inventory
SET available_seats = available_seats - :quantity,
    held_seats = held_seats + :quantity,
    version = version + 1,
    updated_at = :now
WHERE event_id = :eventId
  AND available_seats >= :quantity;
```
When multiple simultaneous requests compete for the last available seat, PostgreSQL serializes the row write. Exactly **one** transaction succeeds (`rows affected = 1`); competing transactions update 0 rows and immediately receive `HTTP 409 Conflict`.

### 2. Time-To-Live (TTL) Hold Expiration
Each hold is assigned an immutable 120-second expiration timestamp. Expired holds are released through two complementary mechanisms:
* **Background Scheduled Worker**: `@Scheduled(fixedDelay = 10000)` sweeps overdue active holds.
* **Lazy In-Flight Evaluation**: Checks hold expiration lazily on confirmation or status fetch.
* **Double-Release Guard**: Uses atomic state transition (`UPDATE holds SET status = 'EXPIRED' WHERE id = :id AND status = 'ACTIVE'`) ensuring inventory is refunded exactly once.

### 3. Concurrent Idempotency Collision Handling
Simultaneous requests submitted with the exact same idempotency key are handled gracefully:
* Both transactions execute in isolated `REQUIRES_NEW` contexts.
* The winning transaction commits the booking and writes the record.
* The losing transaction intercepts the database unique constraint violation, resolves the committed booking state, and returns the original booking payload without throwing an unhandled error.

---

## System Architecture

```
                      +-----------------------------+
                      | React 19 + TypeScript SPA   |
                      | Vite + Tailwind CSS         |
                      +--------------+--------------+
                                     |
                       REST API / Bearer JWT Token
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
|  - holds (Atomic state machine: ACTIVE -> CONFIRMED / EXPIRED / CANCELLED|
|  - bookings (UNIQUE: hold_id, booking_reference)                         |
|  - idempotency_records (UNIQUE: user_id, operation_type, idempotency_key)|
|  - Flyway Versioned Migrations (V1, V2)                                  |
+--------------------------------------------------------------------------+
```

---

## Core Guarantees

| ID | Guarantee | Enforcement Mechanism |
|:---|:---|:---|
| **G1** | **No Overselling** | Guaranteed via atomic conditional database updates. Zero reliance on application-level locks. |
| **G2** | **Zero Seat Leaks** | Holds carry a strict 2-minute TTL. Background scheduler and lazy evaluation safely refund seats. |
| **G3** | **Idempotent Confirmation** | `Idempotency-Key` header with SHA-256 fingerprinting guarantees retried calls return identical results without duplicate bookings. |
| **G4** | **Server-Side Authorization** | Client-supplied user IDs are rejected; identity is strictly extracted from the authenticated JWT `UserPrincipal`. |
| **G5** | **Inventory Invariant** | Database check constraint `capacity = available_seats + held_seats + booked_seats` enforced natively by PostgreSQL. |

---

## Getting Started

### Prerequisites

* **Java**: OpenJDK 21 (LTS) or higher
* **Node.js**: Node 20+ and npm 10+
* **Docker**: Docker Engine 24+ and Docker Compose v2 (optional, for containerized run)
* **PostgreSQL**: PostgreSQL 16 (if running locally without Docker)

---

### Quick Start with Docker Compose

Launch the entire stack (PostgreSQL 16, Spring Boot backend, and Nginx-backed React frontend) with a single command:

```bash
docker compose up --build
```

Once initialized, access the services:
* **Frontend Application**: `http://localhost:5173` (or `http://localhost` if running full compose)
* **Backend REST API**: `http://localhost:8080/api`
* **Health & Actuator**: `http://localhost:8080/actuator/health`

---

### Building and Running from Source

#### 1. Start the Database
Ensure PostgreSQL 16 is running on `localhost:5432` with database `eventflow_db`, username `eventflow_user`, and password `eventflow_secret` (or configure via environment variables).

#### 2. Backend (Spring Boot)
```bash
cd backend
mvn clean spring-boot:run
```
Flyway database migrations execute automatically on startup.

#### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Database Schema & Invariants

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

## API Reference

### Authentication
| Method | Endpoint | Access | Description |
|:---|:---|:---|:---|
| `POST` | `/api/auth/register` | Public | Register user (`ROLE_USER` assigned server-side) |
| `POST` | `/api/auth/login` | Public | Authenticate email & password, returns JWT |
| `GET` | `/api/auth/me` | Authenticated | Retrieve current user profile and role |

### Events
| Method | Endpoint | Access | Description |
|:---|:---|:---|:---|
| `GET` | `/api/events` | Public | Paginated list of events with live inventory |
| `GET` | `/api/events/{id}` | Public | Event details and seat availability |
| `POST` | `/api/events` | `ROLE_ORGANIZER` | Create event and initialize inventory |
| `PUT` | `/api/events/{id}` | Event Owner | Update event details & capacity |
| `DELETE` | `/api/events/{id}` | Event Owner | Delete event (blocked if reservations exist) |

### Seat Holds & Confirmations
| Method | Endpoint | Access | Description |
|:---|:---|:---|:---|
| `POST` | `/api/events/{id}/holds` | Authenticated | Place temporary seat hold (2-minute TTL) |
| `GET` | `/api/holds/{id}` | Hold Owner | Get hold status and remaining seconds |
| `GET` | `/api/holds/my` | Authenticated | List current user's active/expired holds |
| `DELETE` | `/api/holds/{id}` | Hold Owner | Cancel hold and refund held inventory |
| `POST` | `/api/holds/{id}/confirm` | Hold Owner | Confirm hold into booking (`Idempotency-Key` required) |

### Bookings
| Method | Endpoint | Access | Description |
|:---|:---|:---|:---|
| `GET` | `/api/bookings/my` | Authenticated | Retrieve current user's booking history |
| `GET` | `/api/bookings/{id}` | Booking Owner | Retrieve booking details by reference / ID |
| `DELETE` | `/api/bookings/{id}` | Booking Owner | Cancel booking and release inventory |

### Admin & Reconciliation
| Method | Endpoint | Access | Description |
|:---|:---|:---|:---|
| `GET` | `/api/admin/reconciliation` | `ROLE_ORGANIZER` | Diagnostic report of all event inventories |
| `GET` | `/api/admin/reconciliation/events/{id}` | `ROLE_ORGANIZER` | Diagnostic report for single event |
| `POST` | `/api/admin/reconciliation/events/{id}/repair` | Event Owner | Authorized transactional inventory repair |
| `GET` | `/actuator/health` | Public | Health, database connectivity, and readiness |

---

## Testing & Quality Assurance

EventFlow includes comprehensive test suites across both backend and frontend layers:

### Backend Testing (JUnit 5 & Mockito)
```bash
cd backend
mvn test
```
* **50 Unit & Integration Tests**: Verify JWT security, role boundaries, concurrency handlers, and reconciliation repair logic.
* **PostgreSQL Concurrency Integration Suite**: Validates race condition handling and idempotency collision under real PostgreSQL 16 via Testcontainers.

### Frontend Testing (Vitest & React Testing Library)
```bash
cd frontend
npm run test
```
* **13 Vitest Tests**: Verify auth flows, countdown timers, idempotent confirmation retries, and cancellation modals.

### Frontend Production Build
```bash
cd frontend
npm run build
```
Compiles TypeScript and bundles assets with Vite into `frontend/dist/` with 0 errors.

---

## Security

For information on supported versions, vulnerability reporting, and our concurrency security guarantees, please review our [Security Policy](SECURITY.md).

---

## Code of Conduct

EventFlow adheres to the Contributor Covenant standard. Please review our [Code of Conduct](CODE_OF_CONDUCT.md) prior to contributing.

---

## License

This project is licensed under the terms of the [MIT License](LICENSE).
