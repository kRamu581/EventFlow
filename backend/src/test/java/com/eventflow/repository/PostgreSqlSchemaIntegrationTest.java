package com.eventflow.repository;

import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Real PostgreSQL container integration test verifying database-level constraints.
 * Automatically activates whenever a local or CI Docker daemon is available.
 */
@Testcontainers(disabledWithoutDocker = true)
class PostgreSqlSchemaIntegrationTest {

    @Container
    private static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("eventflow_db")
            .withUsername("eventflow_user")
            .withPassword("eventflow_secret");

    @Test
    void testPostgreSqlInventoryCheckConstraint_ReconciliationInvariant() throws SQLException {
        try (Connection conn = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             Statement stmt = conn.createStatement()) {

            // Create inventory table matching V2 definition
            stmt.execute("""
                CREATE TABLE IF NOT EXISTS test_inventory (
                    event_id BIGINT PRIMARY KEY,
                    capacity INT NOT NULL,
                    available_seats INT NOT NULL,
                    held_seats INT NOT NULL DEFAULT 0,
                    booked_seats INT NOT NULL DEFAULT 0,
                    CONSTRAINT chk_test_inv_invariant CHECK (capacity = available_seats + held_seats + booked_seats),
                    CONSTRAINT chk_test_inv_capacity_positive CHECK (capacity > 0)
                )
            """);

            // 1. Valid insertion: 100 = 100 + 0 + 0
            stmt.execute("INSERT INTO test_inventory VALUES (1, 100, 100, 0, 0)");

            // 2. Invalid insertion violating reconciliation invariant: 100 != 90 + 0 + 0
            SQLException ex1 = assertThrows(SQLException.class, () -> {
                stmt.execute("INSERT INTO test_inventory VALUES (2, 100, 90, 0, 0)");
            });
            assertTrue(ex1.getMessage().toLowerCase().contains("check") || "23514".equals(ex1.getSQLState()));

            // 3. Invalid capacity <= 0
            SQLException ex2 = assertThrows(SQLException.class, () -> {
                stmt.execute("INSERT INTO test_inventory VALUES (3, 0, 0, 0, 0)");
            });
            assertTrue(ex2.getMessage().toLowerCase().contains("check") || "23514".equals(ex2.getSQLState()));
        }
    }

    @Test
    void testConcurrentSeatReservation_GuaranteesNoOverselling() throws Exception {
        try (Connection conn = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             Statement stmt = conn.createStatement()) {

            stmt.execute("""
                CREATE TABLE IF NOT EXISTS test_concurrent_inv (
                    event_id BIGINT PRIMARY KEY,
                    capacity INT NOT NULL,
                    available_seats INT NOT NULL,
                    held_seats INT NOT NULL DEFAULT 0,
                    booked_seats INT NOT NULL DEFAULT 0
                )
            """);

            // Seed inventory with capacity 5, available 5
            stmt.execute("INSERT INTO test_concurrent_inv VALUES (10, 5, 5, 0, 0) ON CONFLICT (event_id) DO UPDATE SET available_seats = 5, held_seats = 0");

            int threads = 10;
            java.util.concurrent.ExecutorService executor = java.util.concurrent.Executors.newFixedThreadPool(threads);
            java.util.concurrent.CountDownLatch latch = new java.util.concurrent.CountDownLatch(1);
            java.util.concurrent.atomic.AtomicInteger successCount = new java.util.concurrent.atomic.AtomicInteger(0);

            for (int i = 0; i < threads; i++) {
                executor.submit(() -> {
                    try {
                        latch.await();
                        try (Connection threadConn = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
                             java.sql.PreparedStatement ps = threadConn.prepareStatement(
                                     "UPDATE test_concurrent_inv SET available_seats = available_seats - 1, held_seats = held_seats + 1 WHERE event_id = 10 AND available_seats >= 1")) {
                            int updated = ps.executeUpdate();
                            if (updated == 1) {
                                successCount.incrementAndGet();
                            }
                        }
                    } catch (Exception ignored) {
                    }
                });
            }

            latch.countDown();
            executor.shutdown();
            executor.awaitTermination(5, java.util.concurrent.TimeUnit.SECONDS);

            // Exactly 5 reservations must succeed, 5 must fail
            org.junit.jupiter.api.Assertions.assertEquals(5, successCount.get(), "Exactly 5 threads must succeed in reserving seats");

            // Verify final state
            try (ResultSet rs = stmt.executeQuery("SELECT available_seats, held_seats FROM test_concurrent_inv WHERE event_id = 10")) {
                assertTrue(rs.next());
                org.junit.jupiter.api.Assertions.assertEquals(0, rs.getInt("available_seats"), "Available seats must be exactly 0");
                org.junit.jupiter.api.Assertions.assertEquals(5, rs.getInt("held_seats"), "Held seats must be exactly 5");
            }
        }
    }
}
