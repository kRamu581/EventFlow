# Security Policy

EventFlow takes security, data integrity, and transactional guarantees seriously. This document outlines our security policies, supported versions, and how to responsibly report vulnerabilities.

---

## Supported Versions

We provide security updates and patches for the following versions:

| Version | Supported | Java / Runtime | Database |
| :--- | :---: | :--- | :--- |
| **1.0.x** | :white_check_mark: | Java 21 LTS / Spring Boot 3.3.5 | PostgreSQL 16+ |
| < 1.0.0 | :x: | Unsupported | - |

---

## Reporting a Vulnerability

If you discover a security vulnerability or critical race-condition exploit within EventFlow, please **do not open a public issue**. Instead, follow our responsible disclosure procedure:

1. **Email Details**: Send a detailed advisory to `security@eventflow.dev` or use GitHub's private vulnerability reporting feature on the repository.
2. **Provide Reproducible Steps**: Include:
   - A description of the vulnerability (e.g., race condition, authorization bypass, idempotency conflict, or memory leak).
   - Step-by-step reproduction instructions or a minimal test script / cURL commands.
   - Potential impact and affected endpoints.
3. **Acknowledgment & Timeline**:
   - **Initial Response**: Within 24-48 hours acknowledging receipt of your report.
   - **Triage & Reproduction**: Within 3 business days confirming severity and remediation plan.
   - **Patch Release**: High and critical issues will be prioritized and released as a hotfix accompanied by a security advisory.

Please allow reasonable time for our team to triage and release a patch before disclosing any information publicly.

---

## Core Security & Concurrency Architecture

EventFlow is engineered to prevent common web and transactional vulnerabilities by design:

### 1. Concurrency & Race Condition Defense
- **Zero In-Memory Locking**: Concurrency control is strictly delegated to PostgreSQL row-level locks and atomic conditional updates (`WHERE available_seats >= :quantity`).
- **Pessimistic Locking**: Sensitive inventory updates and administrative repairs execute with `SELECT ... FOR UPDATE`, preventing dirty reads or lost updates.
- **Atomic State Transitions**: Holds and Bookings transition states conditionally (`UPDATE holds SET status = 'EXPIRED' WHERE id = :id AND status = 'ACTIVE'`). Only the winning transaction acquires the rights to modify inventory.

### 2. Idempotency & Replay Attack Protection
- **Cryptographic Request Fingerprinting**: Every confirmation request requires an `Idempotency-Key` header. A SHA-256 digest of the request body is computed and stored.
- **Duplicate Key Collision Resolution**: Simultaneous requests using the same idempotency key and payload resolve cleanly to the committed booking without creating duplicate bookings or violating seat capacity. Tampered payloads trigger `HTTP 409 Conflict`.

### 3. Authentication & Authorization
- **Stateless JWT Tokens**: Signed using HMAC-SHA256 with secrets possessing over 512 bits of entropy (`Jwts.SIG.HS256`).
- **Role-Based Access Control (RBAC)**: Enforced using Spring Security 6 with `@EnableMethodSecurity`. Administrative and organizer capabilities (`ROLE_ORGANIZER`) are strictly isolated from standard attendees (`ROLE_USER`).
- **Server-Side Identity Verification**: Client-provided user IDs in request payloads are ignored. Identity is derived directly from the authenticated `UserPrincipal`.

### 4. Database Integrity Invariant
- PostgreSQL database check constraint:
  ```sql
  CONSTRAINT chk_inventory_reconciliation_invariant 
  CHECK (capacity = available_seats + held_seats + booked_seats);
  ```
  Even in the event of an unhandled exception or rogue query, PostgreSQL rejects any write that violates the fundamental capacity invariant.

---

## Best Practices for Deployment

When deploying EventFlow to production:

- **Database Credentials**: Never commit `.env` files containing production database passwords or JWT secrets. Use secrets managers (e.g., AWS Secrets Manager, GitHub Secrets, Docker Secrets).
- **HTTPS Enforcement**: Always place EventFlow behind a TLS-terminating reverse proxy (such as NGINX or Cloudflare) with HTTP Strict Transport Security (HSTS) enabled.
- **CORS Configuration**: Restrict `CORS_ALLOWED_ORIGINS` to trusted frontend domains.
