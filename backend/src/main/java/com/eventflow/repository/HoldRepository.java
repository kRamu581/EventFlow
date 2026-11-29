package com.eventflow.repository;

import com.eventflow.entity.Hold;
import com.eventflow.enums.HoldStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Repository
public interface HoldRepository extends JpaRepository<Hold, Long> {

    Optional<Hold> findByHoldReference(String holdReference);

    Optional<Hold> findByHoldReferenceAndUserId(String holdReference, Long userId);

    @Query("""
        SELECT h FROM Hold h
        JOIN FETCH h.event e
        JOIN FETCH h.user u
        WHERE h.id = :id
    """)
    Optional<Hold> findByIdWithEventAndUser(@Param("id") Long id);

    @Query("""
        SELECT h FROM Hold h
        JOIN FETCH h.event e
        JOIN FETCH h.user u
        WHERE h.holdReference = :ref
    """)
    Optional<Hold> findByHoldReferenceWithEventAndUser(@Param("ref") String ref);

    @Query("""
        SELECT h FROM Hold h
        JOIN FETCH h.event e
        WHERE h.user.id = :userId
        ORDER BY h.createdAt DESC
    """)
    List<Hold> findByUserIdWithEventOrderByCreatedAtDesc(@Param("userId") Long userId);

    @Query("""
        SELECT h FROM Hold h
        WHERE h.status = :status AND h.expiresAt <= :cutoff
    """)
    List<Hold> findByStatusAndExpiresAtBefore(
            @Param("status") HoldStatus status,
            @Param("cutoff") Instant cutoff
    );

    @Modifying(clearAutomatically = true)
    @Query("""
        UPDATE Hold h
        SET h.status = :newStatus, h.updatedAt = :now
        WHERE h.id = :holdId AND h.status = :expectedStatus
    """)
    int transitionStatusAtomic(
            @Param("holdId") Long holdId,
            @Param("expectedStatus") HoldStatus expectedStatus,
            @Param("newStatus") HoldStatus newStatus,
            @Param("now") Instant now
    );

    @Modifying(clearAutomatically = true)
    @Query("""
        UPDATE Hold h
        SET h.status = :newStatus, h.updatedAt = :now
        WHERE h.event.id = :eventId AND h.status = :expectedStatus AND h.expiresAt <= :cutoff
    """)
    int transitionEventExpiredHoldsAtomic(
            @Param("eventId") Long eventId,
            @Param("expectedStatus") HoldStatus expectedStatus,
            @Param("newStatus") HoldStatus newStatus,
            @Param("cutoff") Instant cutoff,
            @Param("now") Instant now
    );

    @Query("""
        SELECT COALESCE(SUM(h.quantity), 0) FROM Hold h
        WHERE h.event.id = :eventId AND h.status = 'ACTIVE' AND h.expiresAt > :now
    """)
    int sumActiveHeldSeats(@Param("eventId") Long eventId, @Param("now") Instant now);
}
