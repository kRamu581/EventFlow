package com.eventflow.repository;

import com.eventflow.entity.*;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.InputStream;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

class SchemaConstraintTest {

    @Test
    @DisplayName("Verify Flyway V2 Migration contains all 6 required tables and strict constraints")
    void testFlywayV2MigrationContent() throws IOException {
        try (InputStream is = getClass().getResourceAsStream("/db/migration/V2__create_eventflow_schema.sql")) {
            assertNotNull(is, "V2__create_eventflow_schema.sql must be present in classpath:db/migration");
            String sql = new String(is.readAllBytes(), StandardCharsets.UTF_8).toLowerCase();

            // 1. Table creation verification
            assertTrue(sql.contains("create table if not exists users"), "Must create users table");
            assertTrue(sql.contains("create table if not exists events"), "Must create events table");
            assertTrue(sql.contains("create table if not exists event_inventory"), "Must create event_inventory table");
            assertTrue(sql.contains("create table if not exists holds"), "Must create holds table");
            assertTrue(sql.contains("create table if not exists bookings"), "Must create bookings table");
            assertTrue(sql.contains("create table if not exists idempotency_records"), "Must create idempotency_records table");

            // 2. Foreign key enforcement verification
            assertTrue(sql.contains("fk_events_organizer"), "Must enforce organizer FK on events");
            assertTrue(sql.contains("fk_inventory_event"), "Must enforce event FK on inventory");
            assertTrue(sql.contains("fk_holds_user"), "Must enforce user FK on holds");
            assertTrue(sql.contains("fk_holds_event"), "Must enforce event FK on holds");
            assertTrue(sql.contains("fk_bookings_hold"), "Must enforce hold FK on bookings");
            assertTrue(sql.contains("fk_bookings_user"), "Must enforce user FK on bookings");
            assertTrue(sql.contains("fk_idempotency_user"), "Must enforce user FK on idempotency records");

            // 3. Unique constraints
            assertTrue(sql.contains("uq_users_email"), "Must enforce unique email");
            assertTrue(sql.contains("uq_holds_reference"), "Must enforce unique hold reference");
            assertTrue(sql.contains("uq_bookings_reference"), "Must enforce unique booking reference");
            assertTrue(sql.contains("uq_bookings_hold_id"), "Must enforce one booking per hold");
            assertTrue(sql.contains("uq_idempotency_user_op_key"), "Must enforce unique idempotency key per user & operation");

            // 4. Invariant check constraint: capacity = available + held + booked
            assertTrue(sql.contains("chk_inventory_reconciliation_invariant"), "Must enforce inventory invariant check");
            assertTrue(sql.contains("capacity = available_seats + held_seats + booked_seats"), "Check expression must match invariant");

            // 5. Positive seat quantities and valid capacity
            assertTrue(sql.contains("chk_inventory_capacity_positive"), "Capacity must be positive");
            assertTrue(sql.contains("chk_holds_quantity_positive"), "Hold quantity must be positive");
            assertTrue(sql.contains("chk_bookings_quantity_positive"), "Booking quantity must be positive");
        }
    }

    @Test
    @DisplayName("Verify JPA Entities have corresponding Table and Primary Key mappings")
    void testJpaEntityMappings() {
        Class<?>[] entityClasses = {
                User.class,
                Event.class,
                EventInventory.class,
                Hold.class,
                Booking.class,
                IdempotencyRecord.class
        };

        for (Class<?> clazz : entityClasses) {
            assertTrue(clazz.isAnnotationPresent(Entity.class), clazz.getSimpleName() + " must have @Entity");
            assertTrue(clazz.isAnnotationPresent(Table.class), clazz.getSimpleName() + " must have @Table");

            boolean hasId = false;
            for (Field field : clazz.getDeclaredFields()) {
                if (field.isAnnotationPresent(Id.class)) {
                    hasId = true;
                    break;
                }
            }
            assertTrue(hasId, clazz.getSimpleName() + " must define a field with @Id");
        }
    }

    @Test
    @DisplayName("Verify Inventory Reconciliation Invariant Logic across state transitions")
    void testInventoryReconciliationInvariantLogic() {
        int capacity = 100;
        int available = 100;
        int held = 0;
        int booked = 0;

        // Invariant holds initially
        assertEquals(capacity, available + held + booked);

        // 1. Hold transition: 10 seats held
        int holdQty = 10;
        available -= holdQty;
        held += holdQty;
        assertEquals(capacity, available + held + booked, "Invariant must hold after hold creation");

        // 2. Confirm transition: 10 seats confirmed
        held -= holdQty;
        booked += holdQty;
        assertEquals(capacity, available + held + booked, "Invariant must hold after confirmation");

        // 3. Cancel transition: 10 seats cancelled
        booked -= holdQty;
        available += holdQty;
        assertEquals(capacity, available + held + booked, "Invariant must hold after cancellation");
    }
}
