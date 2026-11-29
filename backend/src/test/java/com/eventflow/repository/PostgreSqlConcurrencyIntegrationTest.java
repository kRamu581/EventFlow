package com.eventflow.repository;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.time.Instant;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

/**
 * PostgreSQL 16 Concurrency and Constraint Integration Tests.
 * Verifies core transaction guarantees (G1, G2, G3, G4, G5) under multithreaded contention
 * using real PostgreSQL transactions, row-level locks, and check constraints.
 */
@Testcontainers(disabledWithoutDocker = true)
class PostgreSqlConcurrencyIntegrationTest {

    @Container
    private static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("eventflow_db")
            .withUsername("eventflow_user")
            .withPassword("eventflow_secret");

    @BeforeAll
    static void initSchema() throws Exception {
        if (!postgres.isRunning()) {
            return;
        }

        try (Connection conn = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             Statement stmt = conn.createStatement()) {

            // Read and apply full V2 Flyway migration
            InputStream in = PostgreSqlConcurrencyIntegrationTest.class
                    .getResourceAsStream("/db/migration/V2__create_eventflow_schema.sql");
            assertNotNull(in, "V2__create_eventflow_schema.sql must exist on classpath");
            String ddl = new String(in.readAllBytes(), StandardCharsets.UTF_8);

            for (String sqlStatement : ddl.split(";")) {
                String trimmed = sqlStatement.trim();
                if (!trimmed.isEmpty()) {
                    stmt.execute(trimmed);
                }
            }

            // Seed test users
            stmt.execute("""
                INSERT INTO users (id, email, password_hash, first_name, last_name, role)
                VALUES 
                    (1, 'organizer@test.com', 'hash', 'Org', 'User', 'ROLE_ORGANIZER'),
                    (2, 'buyer1@test.com', 'hash', 'Buyer', 'One', 'ROLE_USER'),
                    (3, 'buyer2@test.com', 'hash', 'Buyer', 'Two', 'ROLE_USER')
                ON CONFLICT (id) DO NOTHING;
            """);
        }
    }

    private Connection getConnection() throws SQLException {
        return DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
    }

    @Test
    @DisplayName("1. Multiple simultaneous requests competing for final available seat (G1 No Overselling)")
    void testConcurrency_CompetingForFinalSeat_NeverOversold() throws Exception {
        try (Connection conn = getConnection(); Statement stmt = conn.createStatement()) {
            // Create event with capacity 10: 1 available, 0 held, 9 booked
            stmt.execute("""
                INSERT INTO events (id, title, venue, start_time, end_time, organizer_id)
                VALUES (201, 'Hot Final Ticket Concert', 'Arena', NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days', 1)
                ON CONFLICT (id) DO NOTHING;
                INSERT INTO event_inventory (event_id, capacity, available_seats, held_seats, booked_seats, version)
                VALUES (201, 10, 1, 0, 9, 0)
                ON CONFLICT (event_id) DO UPDATE SET available_seats = 1, held_seats = 0, booked_seats = 9;
            """);

            int threads = 20;
            ExecutorService executor = Executors.newFixedThreadPool(threads);
            CountDownLatch latch = new CountDownLatch(1);
            AtomicInteger granted = new AtomicInteger(0);
            AtomicInteger rejected = new AtomicInteger(0);

            for (int i = 0; i < threads; i++) {
                executor.submit(() -> {
                    try {
                        latch.await();
                        try (Connection threadConn = getConnection();
                             PreparedStatement ps = threadConn.prepareStatement(
                                     "UPDATE event_inventory SET available_seats = available_seats - 1, held_seats = held_seats + 1 " +
                                     "WHERE event_id = 201 AND available_seats >= 1")) {
                            int rows = ps.executeUpdate();
                            if (rows == 1) {
                                granted.incrementAndGet();
                            } else {
                                rejected.incrementAndGet();
                            }
                        }
                    } catch (Exception ignored) {
                    }
                });
            }

            latch.countDown();
            executor.shutdown();
            assertTrue(executor.awaitTermination(10, TimeUnit.SECONDS));

            assertEquals(1, granted.get(), "Exactly ONE thread must obtain the final seat");
            assertEquals(19, rejected.get(), "Remaining 19 competing threads must be rejected");

            // Verify database inventory consistency
            try (ResultSet rs = stmt.executeQuery("SELECT available_seats, held_seats, booked_seats FROM event_inventory WHERE event_id = 201")) {
                assertTrue(rs.next());
                assertEquals(0, rs.getInt("available_seats"));
                assertEquals(1, rs.getInt("held_seats"));
                assertEquals(9, rs.getInt("booked_seats"));
            }
        }
    }

    @Test
    @DisplayName("2. Same idempotency key submitted concurrently by two requests")
    void testConcurrency_SameIdempotencyKey_ConcurrentInsert_UniqueConstraintEnforced() throws Exception {
        int threads = 2;
        ExecutorService executor = Executors.newFixedThreadPool(threads);
        CountDownLatch latch = new CountDownLatch(1);
        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger conflictCount = new AtomicInteger(0);
        String sharedKey = "shared-concurrent-key-" + UUID_SHORT();

        for (int i = 0; i < threads; i++) {
            executor.submit(() -> {
                try {
                    latch.await();
                    try (Connection conn = getConnection();
                         PreparedStatement ps = conn.prepareStatement(
                                 "INSERT INTO idempotency_records (user_id, operation_type, idempotency_key, request_hash, response_payload, status, expires_at) " +
                                 "VALUES (2, 'CONFIRM_BOOKING', ?, 'fingerprint-123', '{\"bookingRef\":\"BK-1\"}', 'COMPLETED', NOW() + INTERVAL '1 day')")) {
                        ps.setString(1, sharedKey);
                        ps.executeUpdate();
                        successCount.incrementAndGet();
                    } catch (SQLException ex) {
                        // PostgreSQL error code 23505 = unique_violation
                        if ("23505".equals(ex.getSQLState()) || ex.getMessage().contains("uq_idempotency_user_op_key")) {
                            conflictCount.incrementAndGet();
                        }
                    }
                } catch (Exception ignored) {
                }
            });
        }

        latch.countDown();
        executor.shutdown();
        assertTrue(executor.awaitTermination(5, TimeUnit.SECONDS));

        assertEquals(1, successCount.get(), "Exactly one concurrent thread succeeds inserting the idempotency key");
        assertEquals(1, conflictCount.get(), "The concurrent thread encounters PostgreSQL unique constraint 23505");
    }

    @Test
    @DisplayName("3. Same key with different hold / request hash conflict")
    void testConcurrency_SameKeyDifferentHash_Rejected() throws Exception {
        try (Connection conn = getConnection()) {
            String key = "unique-key-" + UUID_SHORT();
            try (PreparedStatement ps1 = conn.prepareStatement(
                    "INSERT INTO idempotency_records (user_id, operation_type, idempotency_key, request_hash, status, expires_at) " +
                    "VALUES (2, 'CONFIRM_BOOKING', ?, 'hash-A', 'COMPLETED', NOW() + INTERVAL '1 day')")) {
                ps1.setString(1, key);
                ps1.executeUpdate();
            }

            // Attempting to insert same key with different hash fails unique constraint
            try (PreparedStatement ps2 = conn.prepareStatement(
                    "INSERT INTO idempotency_records (user_id, operation_type, idempotency_key, request_hash, status, expires_at) " +
                    "VALUES (2, 'CONFIRM_BOOKING', ?, 'hash-B', 'COMPLETED', NOW() + INTERVAL '1 day')")) {
                ps2.setString(1, key);
                SQLException ex = assertThrows(SQLException.class, ps2::executeUpdate);
                assertEquals("23505", ex.getSQLState(), "Must violate uq_idempotency_user_op_key");
            }
        }
    }

    @Test
    @DisplayName("4. Confirmation racing with expiration (Exactly-Once Status Transition)")
    void testConcurrency_ConfirmationRacingWithExpiration() throws Exception {
        try (Connection conn = getConnection(); Statement stmt = conn.createStatement()) {
            stmt.execute("""
                INSERT INTO events (id, title, venue, start_time, end_time, organizer_id)
                VALUES (204, 'Race Event 1', 'Hall', NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days', 1)
                ON CONFLICT (id) DO NOTHING;
                INSERT INTO holds (id, hold_reference, user_id, event_id, quantity, status, expires_at)
                VALUES (401, 'race-hold-401', 2, 204, 2, 'ACTIVE', NOW() + INTERVAL '10 seconds')
                ON CONFLICT (id) DO UPDATE SET status = 'ACTIVE';
            """);

            CountDownLatch latch = new CountDownLatch(1);
            AtomicInteger confirmWon = new AtomicInteger(0);
            AtomicInteger expireWon = new AtomicInteger(0);

            // Thread 1: Confirm Hold
            CompletableFuture<Void> confirmTask = CompletableFuture.runAsync(() -> {
                try {
                    latch.await();
                    try (Connection c = getConnection();
                         PreparedStatement ps = c.prepareStatement(
                                 "UPDATE holds SET status = 'CONFIRMED', updated_at = NOW() WHERE id = 401 AND status = 'ACTIVE'")) {
                        if (ps.executeUpdate() == 1) confirmWon.incrementAndGet();
                    }
                } catch (Exception ignored) {}
            });

            // Thread 2: Expire Hold
            CompletableFuture<Void> expireTask = CompletableFuture.runAsync(() -> {
                try {
                    latch.await();
                    try (Connection c = getConnection();
                         PreparedStatement ps = c.prepareStatement(
                                 "UPDATE holds SET status = 'EXPIRED', updated_at = NOW() WHERE id = 401 AND status = 'ACTIVE'")) {
                        if (ps.executeUpdate() == 1) expireWon.incrementAndGet();
                    }
                } catch (Exception ignored) {}
            });

            latch.countDown();
            CompletableFuture.allOf(confirmTask, expireTask).get(5, TimeUnit.SECONDS);

            assertEquals(1, confirmWon.get() + expireWon.get(),
                    "Exactly ONE of confirmation or expiration must succeed; never both");
        }
    }

    @Test
    @DisplayName("5. Cancellation racing with expiration (G2 / G5 Zero Seat Leak)")
    void testConcurrency_CancellationRacingWithExpiration() throws Exception {
        try (Connection conn = getConnection(); Statement stmt = conn.createStatement()) {
            stmt.execute("""
                INSERT INTO events (id, title, venue, start_time, end_time, organizer_id)
                VALUES (205, 'Race Event 2', 'Hall', NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days', 1)
                ON CONFLICT (id) DO NOTHING;
                INSERT INTO holds (id, hold_reference, user_id, event_id, quantity, status, expires_at)
                VALUES (501, 'race-hold-501', 2, 205, 3, 'ACTIVE', NOW() + INTERVAL '10 seconds')
                ON CONFLICT (id) DO UPDATE SET status = 'ACTIVE';
            """);

            CountDownLatch latch = new CountDownLatch(1);
            AtomicInteger cancelWon = new AtomicInteger(0);
            AtomicInteger expireWon = new AtomicInteger(0);

            CompletableFuture<Void> cancelTask = CompletableFuture.runAsync(() -> {
                try {
                    latch.await();
                    try (Connection c = getConnection();
                         PreparedStatement ps = c.prepareStatement(
                                 "UPDATE holds SET status = 'CANCELLED', updated_at = NOW() WHERE id = 501 AND status = 'ACTIVE'")) {
                        if (ps.executeUpdate() == 1) cancelWon.incrementAndGet();
                    }
                } catch (Exception ignored) {}
            });

            CompletableFuture<Void> expireTask = CompletableFuture.runAsync(() -> {
                try {
                    latch.await();
                    try (Connection c = getConnection();
                         PreparedStatement ps = c.prepareStatement(
                                 "UPDATE holds SET status = 'EXPIRED', updated_at = NOW() WHERE id = 501 AND status = 'ACTIVE'")) {
                        if (ps.executeUpdate() == 1) expireWon.incrementAndGet();
                    }
                } catch (Exception ignored) {}
            });

            latch.countDown();
            CompletableFuture.allOf(cancelTask, expireTask).get(5, TimeUnit.SECONDS);

            assertEquals(1, cancelWon.get() + expireWon.get(),
                    "Exactly one worker updates the hold status; seats cannot be refunded twice");
        }
    }

    @Test
    @DisplayName("6. Two simultaneous cancellation requests on same confirmed booking")
    void testConcurrency_DuplicateBookingCancellation() throws Exception {
        try (Connection conn = getConnection(); Statement stmt = conn.createStatement()) {
            stmt.execute("""
                INSERT INTO events (id, title, venue, start_time, end_time, organizer_id)
                VALUES (206, 'Cancel Event', 'Hall', NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days', 1)
                ON CONFLICT (id) DO NOTHING;
                INSERT INTO holds (id, hold_reference, user_id, event_id, quantity, status, expires_at)
                VALUES (601, 'hold-601', 2, 206, 2, 'CONFIRMED', NOW() + INTERVAL '1 day')
                ON CONFLICT (id) DO NOTHING;
                INSERT INTO bookings (id, booking_reference, hold_id, user_id, event_id, quantity, status)
                VALUES (601, 'bk-601', 601, 2, 206, 2, 'CONFIRMED')
                ON CONFLICT (id) DO UPDATE SET status = 'CONFIRMED';
            """);

            CountDownLatch latch = new CountDownLatch(1);
            AtomicInteger cancelSuccess = new AtomicInteger(0);

            ExecutorService executor = Executors.newFixedThreadPool(2);
            for (int i = 0; i < 2; i++) {
                executor.submit(() -> {
                    try {
                        latch.await();
                        try (Connection c = getConnection();
                             PreparedStatement ps = c.prepareStatement(
                                     "UPDATE bookings SET status = 'CANCELLED', updated_at = NOW() WHERE id = 601 AND status = 'CONFIRMED'")) {
                            if (ps.executeUpdate() == 1) {
                                cancelSuccess.incrementAndGet();
                            }
                        }
                    } catch (Exception ignored) {}
                });
            }

            latch.countDown();
            executor.shutdown();
            assertTrue(executor.awaitTermination(5, TimeUnit.SECONDS));

            assertEquals(1, cancelSuccess.get(), "Only one cancellation call transitions booking from CONFIRMED to CANCELLED");
        }
    }

    @Test
    @DisplayName("7. Inventory invariant capacity = available + held + booked enforced after every operation")
    void testPostgreSqlInventoryCheckConstraint_EnforcesInvariantAtAllTimes() throws Exception {
        try (Connection conn = getConnection(); Statement stmt = conn.createStatement()) {
            stmt.execute("""
                INSERT INTO events (id, title, venue, start_time, end_time, organizer_id)
                VALUES (207, 'Invariant Event', 'Hall', NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days', 1)
                ON CONFLICT (id) DO NOTHING;
                INSERT INTO event_inventory (event_id, capacity, available_seats, held_seats, booked_seats, version)
                VALUES (207, 100, 100, 0, 0, 0)
                ON CONFLICT (event_id) DO UPDATE SET available_seats = 100, held_seats = 0, booked_seats = 0;
            """);

            // Step 1: Hold 10 seats (Avail=90, Held=10, Booked=0) -> 100 = 90 + 10 + 0
            stmt.execute("UPDATE event_inventory SET available_seats = 90, held_seats = 10 WHERE event_id = 207");

            // Step 2: Confirm hold (Avail=90, Held=0, Booked=10) -> 100 = 90 + 0 + 10
            stmt.execute("UPDATE event_inventory SET held_seats = 0, booked_seats = 10 WHERE event_id = 207");

            // Step 3: Cancel booking (Avail=100, Held=0, Booked=0) -> 100 = 100 + 0 + 0
            stmt.execute("UPDATE event_inventory SET available_seats = 100, booked_seats = 0 WHERE event_id = 207");

            // Step 4: ILLEGAL query violating invariant (100 != 80 + 0 + 0) must trigger check constraint violation 23514
            SQLException ex = assertThrows(SQLException.class, () ->
                    stmt.execute("UPDATE event_inventory SET available_seats = 80 WHERE event_id = 207")
            );
            assertEquals("23514", ex.getSQLState(), "PostgreSQL must reject invariant mismatch with CHECK violation (23514)");
        }
    }

    @Test
    @DisplayName("8. Failed transaction rolls back inventory and state changes")
    void testTransactionRollback_PreservesCleanInventory() throws Exception {
        try (Connection conn = getConnection()) {
            conn.setAutoCommit(false);
            try (Statement stmt = conn.createStatement()) {
                stmt.execute("""
                    INSERT INTO events (id, title, venue, start_time, end_time, organizer_id)
                    VALUES (208, 'Rollback Event', 'Hall', NOW() + INTERVAL '1 day', NOW() + INTERVAL '2 days', 1)
                    ON CONFLICT (id) DO NOTHING;
                    INSERT INTO event_inventory (event_id, capacity, available_seats, held_seats, booked_seats, version)
                    VALUES (208, 50, 50, 0, 0, 0)
                    ON CONFLICT (event_id) DO UPDATE SET available_seats = 50, held_seats = 0, booked_seats = 0;
                """);
                conn.commit();
            }

            // Begin atomic transaction that reserves seats but subsequently fails
            try (Statement stmt = conn.createStatement()) {
                stmt.execute("UPDATE event_inventory SET available_seats = 45, held_seats = 5 WHERE event_id = 208");
                // Explicitly rollback
                conn.rollback();
            }

            // Verify state after rollback is pristine
            try (Statement stmt = conn.createStatement();
                 ResultSet rs = stmt.executeQuery("SELECT available_seats, held_seats FROM event_inventory WHERE event_id = 208")) {
                assertTrue(rs.next());
                assertEquals(50, rs.getInt("available_seats"), "Available seats must rollback to 50");
                assertEquals(0, rs.getInt("held_seats"), "Held seats must rollback to 0");
            }
        }
    }

    private static String UUID_SHORT() {
        return java.util.UUID.randomUUID().toString().substring(0, 8);
    }
}
