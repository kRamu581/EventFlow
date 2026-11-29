-- ============================================================================
-- EventFlow Baseline Migration
-- Phase 1: Database Initialization and Flyway Connectivity Verification
-- ============================================================================

CREATE TABLE IF NOT EXISTS schema_version_check (
    id SERIAL PRIMARY KEY,
    initialized_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    description VARCHAR(255) NOT NULL
);

INSERT INTO schema_version_check (description) 
VALUES ('EventFlow Phase 1 Database Connection & Flyway Baseline Initialized');
