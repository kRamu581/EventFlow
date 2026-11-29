package com.eventflow.service.idempotency;

import com.eventflow.entity.IdempotencyRecord;
import com.eventflow.entity.User;
import com.eventflow.enums.IdempotencyStatus;
import com.eventflow.exception.IdempotencyConflictException;
import com.eventflow.repository.IdempotencyRecordRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.Optional;

@Slf4j
@Service
public class IdempotencyService {

    private final IdempotencyRecordRepository repository;
    private final ObjectMapper objectMapper;

    @Autowired
    public IdempotencyService(IdempotencyRecordRepository repository) {
        this.repository = repository;
        this.objectMapper = new ObjectMapper().findAndRegisterModules();
    }

    public String computeFingerprint(String operationType, Long userId, String keyPayload) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            String raw = String.format("%d:%s:%s", userId, operationType, keyPayload);
            byte[] hash = digest.digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm not available", e);
        }
    }

    @Transactional(readOnly = true)
    public Optional<IdempotencyRecord> getRecord(Long userId, String operationType, String key) {
        return repository.findByUserIdAndOperationTypeAndIdempotencyKey(userId, operationType, key);
    }

    public <T> T deserializePayload(String json, Class<T> clazz) {
        try {
            return objectMapper.readValue(json, clazz);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to deserialize cached idempotency payload", e);
        }
    }

    public String serializePayload(Object object) {
        try {
            return objectMapper.writeValueAsString(object);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize idempotency payload", e);
        }
    }

    @Transactional
    public void recordSuccess(
            User user,
            String operationType,
            String idempotencyKey,
            String requestHash,
            Object responsePayload
    ) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(24, ChronoUnit.HOURS);

        IdempotencyRecord record = IdempotencyRecord.builder()
                .user(user)
                .operationType(operationType)
                .idempotencyKey(idempotencyKey)
                .requestHash(requestHash)
                .responsePayload(serializePayload(responsePayload))
                .status(IdempotencyStatus.COMPLETED)
                .createdAt(now)
                .expiresAt(expiresAt)
                .build();

        repository.save(record);
    }
}
