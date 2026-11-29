package com.eventflow.repository;

import com.eventflow.entity.IdempotencyRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface IdempotencyRecordRepository extends JpaRepository<IdempotencyRecord, Long> {

    Optional<IdempotencyRecord> findByUserIdAndOperationTypeAndIdempotencyKey(
            Long userId,
            String operationType,
            String idempotencyKey
    );

    void deleteByExpiresAtBefore(Instant cutoff);
}
