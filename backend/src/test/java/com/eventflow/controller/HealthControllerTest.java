package com.eventflow.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.SQLException;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HealthControllerTest {

    @Mock
    private DataSource dataSource;

    @Mock
    private Connection connection;

    @Mock
    private DatabaseMetaData metaData;

    private HealthController healthController;

    @BeforeEach
    void setUp() {
        healthController = new HealthController(dataSource);
    }

    @Test
    void testGetHealth_WhenDatabaseIsHealthy() throws SQLException {
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.isValid(2)).thenReturn(true);
        when(connection.getMetaData()).thenReturn(metaData);
        when(metaData.getDatabaseProductName()).thenReturn("PostgreSQL");
        when(metaData.getDatabaseProductVersion()).thenReturn("16.1");

        ResponseEntity<Map<String, Object>> response = healthController.getHealth();

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("UP", response.getBody().get("status"));
        assertEquals("EventFlow API", response.getBody().get("application"));

        @SuppressWarnings("unchecked")
        Map<String, Object> db = (Map<String, Object>) response.getBody().get("database");
        assertNotNull(db);
        assertEquals(true, db.get("connected"));
        assertEquals("PostgreSQL", db.get("productName"));
    }

    @Test
    void testGetHealth_WhenDatabaseConnectionFails() throws SQLException {
        when(dataSource.getConnection()).thenThrow(new SQLException("Connection refused"));

        ResponseEntity<Map<String, Object>> response = healthController.getHealth();

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("DEGRADED", response.getBody().get("status"));

        @SuppressWarnings("unchecked")
        Map<String, Object> db = (Map<String, Object>) response.getBody().get("database");
        assertNotNull(db);
        assertEquals(false, db.get("connected"));
        assertEquals("Connection refused", db.get("error"));
    }
}
