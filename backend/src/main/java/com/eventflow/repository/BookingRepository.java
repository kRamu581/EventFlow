package com.eventflow.repository;

import com.eventflow.entity.Booking;
import com.eventflow.enums.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface BookingRepository extends JpaRepository<Booking, Long> {

    Optional<Booking> findByBookingReference(String bookingReference);

    Optional<Booking> findByBookingReferenceAndUserId(String bookingReference, Long userId);

    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.event e
        JOIN FETCH b.user u
        JOIN FETCH b.hold h
        WHERE b.id = :id
    """)
    Optional<Booking> findByIdWithDetails(@Param("id") Long id);

    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.event e
        JOIN FETCH b.user u
        JOIN FETCH b.hold h
        WHERE b.bookingReference = :ref
    """)
    Optional<Booking> findByBookingReferenceWithDetails(@Param("ref") String ref);

    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.event e
        JOIN FETCH b.hold h
        WHERE b.user.id = :userId
        ORDER BY b.createdAt DESC
    """)
    List<Booking> findByUserIdWithDetailsOrderByCreatedAtDesc(@Param("userId") Long userId);

    Optional<Booking> findByHoldId(Long holdId);

    @Query("""
        SELECT b FROM Booking b
        JOIN FETCH b.event e
        JOIN FETCH b.user u
        JOIN FETCH b.hold h
        WHERE b.hold.id = :holdId
    """)
    Optional<Booking> findByHoldIdWithDetails(@Param("holdId") Long holdId);

    boolean existsByHoldId(Long holdId);

    @Modifying(clearAutomatically = true)
    @Query("""
        UPDATE Booking b
        SET b.status = :newStatus, b.updatedAt = :now
        WHERE b.id = :bookingId AND b.status = :expectedStatus
    """)
    int transitionStatusAtomic(
            @Param("bookingId") Long bookingId,
            @Param("expectedStatus") BookingStatus expectedStatus,
            @Param("newStatus") BookingStatus newStatus,
            @Param("now") Instant now
    );

    @Query("""
        SELECT COALESCE(SUM(b.quantity), 0) FROM Booking b
        WHERE b.event.id = :eventId AND b.status = 'CONFIRMED'
    """)
    int sumConfirmedBookedSeats(@Param("eventId") Long eventId);
}
