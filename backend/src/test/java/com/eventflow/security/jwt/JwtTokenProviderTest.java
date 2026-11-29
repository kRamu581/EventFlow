package com.eventflow.security.jwt;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import javax.crypto.SecretKey;
import java.util.Date;

import static org.junit.jupiter.api.Assertions.*;

class JwtTokenProviderTest {

    private static final String TEST_SECRET = "EventFlowSecureSigningKeyWithAtLeast512BitsOfEntropyForProductionUse2026SecureKey";
    private static final long EXPIRATION_MS = 3600000; // 1 hour

    private JwtTokenProvider tokenProvider;

    @BeforeEach
    void setUp() {
        tokenProvider = new JwtTokenProvider(TEST_SECRET, EXPIRATION_MS);
    }

    @Test
    @DisplayName("Generate token and verify claims extraction (userId, email, role)")
    void testGenerateTokenAndExtractClaims() {
        String token = tokenProvider.generateTokenForUser(42L, "user@example.com", "ROLE_USER");

        assertNotNull(token);
        assertTrue(tokenProvider.validateToken(token));
        assertEquals("user@example.com", tokenProvider.getEmailFromToken(token));
        assertEquals(42L, tokenProvider.getUserIdFromToken(token));
        assertEquals("ROLE_USER", tokenProvider.getRoleFromToken(token));
    }

    @Test
    @DisplayName("Reject tampered JWT token")
    void testValidateToken_TamperedToken_ReturnsFalse() {
        String validToken = tokenProvider.generateTokenForUser(42L, "user@example.com", "ROLE_USER");
        String tamperedToken = validToken + "tamperedExtraBytes";

        assertFalse(tokenProvider.validateToken(tamperedToken));
    }

    @Test
    @DisplayName("Reject expired JWT token")
    void testValidateToken_ExpiredToken_ReturnsFalse() {
        SecretKey key = Keys.hmacShaKeyFor(TEST_SECRET.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        Date past = new Date(System.currentTimeMillis() - 100000);

        String expiredToken = Jwts.builder()
                .subject("expired@example.com")
                .claim("userId", 99L)
                .claim("role", "ROLE_USER")
                .issuedAt(new Date(past.getTime() - 100000))
                .expiration(past)
                .signWith(key, Jwts.SIG.HS256)
                .compact();

        assertFalse(tokenProvider.validateToken(expiredToken));
    }

    @Test
    @DisplayName("Reject malformed or empty token")
    void testValidateToken_MalformedToken_ReturnsFalse() {
        assertFalse(tokenProvider.validateToken("not.a.valid.jwt.token"));
        assertFalse(tokenProvider.validateToken(""));
        assertFalse(tokenProvider.validateToken(null));
    }
}
