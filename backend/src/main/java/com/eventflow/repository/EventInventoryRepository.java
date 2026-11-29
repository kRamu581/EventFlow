package com.eventflow.repository;

import com.eventflow.entity.EventInventory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface EventInventoryRepository extends JpaRepository<EventInventory, Long> {

    Optional<EventInventory> findByEventId(Long eventId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM EventInventory i WHERE i.eventId = :eventId")
    Optional<EventInventory> findByEventIdWithLock(@Param("eventId") Long eventId);

    /**
     * G1 / G5: Atomically reserves seats by moving seats from available to held.
     * Uses conditional WHERE available_seats >= :quantity to guarantee no overselling.
     *
     * @return number of affected rows (1 if successful, 0 if insufficient seats)
     */
    @Modifying(clearAutomatically = true)
    @Query("""
        UPDATE EventInventory i
        SET i.availableSeats = i.availableSeats - :quantity,
            i.heldSeats = i.heldSeats + :quantity,
            i.version = i.version + 1,
            i.updatedAt = :now
        WHERE i.eventId = :eventId
          AND i.availableSeats >= :quantity
    """)
    int reserveSeatsAtomic(
            @Param("eventId") Long eventId,
            @Param("quantity") int quantity,
            @Param("now") Instant now
    );

    /**
     * G2 / G5: Converts held seats into booked seats on hold confirmation.
     *
     * @return number of affected rows (1 if successful, 0 if held seats insufficient)
     */
    @Modifying(clearAutomatically = true)
    @Query("""
        UPDATE EventInventory i
        SET i.heldSeats = i.heldSeats - :quantity,
            i.bookedSeats = i.bookedSeats + :quantity,
            i.version = i.version + 1,
            i.updatedAt = :now
        WHERE i.eventId = :eventId
          AND i.heldSeats >= :quantity
    """)
    int confirmHoldAtomic(
            @Param("eventId") Long eventId,
            @Param("quantity") int quantity,
            @Param("now") Instant now
    );

    /**
     * G2 / G5: Releases held seats back to available seats upon hold expiration or cancellation.
     *
     * @return number of affected rows (1 if successful, 0 if already released)
     */
    @Modifying(clearAutomatically = true)
    @Query("""
        UPDATE EventInventory i
        SET i.heldSeats = i.heldSeats - :quantity,
            i.availableSeats = i.availableSeats + :quantity,
            i.version = i.version + 1,
            i.updatedAt = :now
        WHERE i.eventId = :eventId
          AND i.heldSeats >= :quantity
    """)
    int releaseHoldAtomic(
            @Param("eventId") Long eventId,
            @Param("quantity") int quantity,
            @Param("now") Instant now
    );

    /**
     * G5: Releases confirmed booked seats back to available seats upon booking cancellation.
     *
     * @return number of affected rows (1 if successful, 0 if already cancelled)
     */
    @Modifying(clearAutomatically = true)
    @Query("""
        UPDATE EventInventory i
        SET i.bookedSeats = i.bookedSeats - :quantity,
            i.availableSeats = i.availableSeats + :quantity,
            i.version = i.version + 1,
            i.updatedAt = :now
        WHERE i.eventId = :eventId
          AND i.bookedSeats >= :quantity
    """)
    int cancelBookingAtomic(
            @Param("eventId") Long eventId,
            @Param("quantity") int quantity,
            @Param("now") Instant now
    );
}
