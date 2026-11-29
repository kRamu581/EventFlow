package com.eventflow.service.auth;

import com.eventflow.dto.auth.AuthResponse;
import com.eventflow.dto.auth.LoginRequest;
import com.eventflow.dto.auth.RegisterRequest;
import com.eventflow.dto.auth.UserSummaryDto;
import com.eventflow.entity.User;
import com.eventflow.enums.UserRole;
import com.eventflow.repository.UserRepository;
import com.eventflow.security.UserPrincipal;
import com.eventflow.security.jwt.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private JwtTokenProvider jwtTokenProvider;

    @Mock
    private Authentication authentication;

    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(userRepository, passwordEncoder, authenticationManager, jwtTokenProvider);
    }

    @Test
    @DisplayName("Successful registration: hashes password, assigns ROLE_USER, and normalizes email")
    void testRegister_Success() {
        RegisterRequest request = RegisterRequest.builder()
                .firstName("Alice")
                .lastName("Smith")
                .email("  Alice.Smith@Example.COM ")
                .password("securePassword123")
                .build();

        when(userRepository.existsByEmail("alice.smith@example.com")).thenReturn(false);
        when(passwordEncoder.encode("securePassword123")).thenReturn("$2a$10$hashedPasswordVal");

        User savedUser = User.builder()
                .id(1L)
                .firstName("Alice")
                .lastName("Smith")
                .email("alice.smith@example.com")
                .passwordHash("$2a$10$hashedPasswordVal")
                .role(UserRole.ROLE_USER)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        when(userRepository.save(any(User.class))).thenReturn(savedUser);

        UserSummaryDto result = authService.register(request);

        assertNotNull(result);
        assertEquals(1L, result.getId());
        assertEquals("alice.smith@example.com", result.getEmail());
        assertEquals("Alice", result.getFirstName());
        assertEquals("Smith", result.getLastName());
        assertEquals(UserRole.ROLE_USER, result.getRole());

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        User captured = userCaptor.getValue();
        assertEquals("alice.smith@example.com", captured.getEmail(), "Email must be normalized to lowercase and trimmed");
        assertEquals("$2a$10$hashedPasswordVal", captured.getPasswordHash(), "Password must be BCrypt encoded");
        assertEquals(UserRole.ROLE_USER, captured.getRole(), "Registration must enforce ROLE_USER");
    }

    @Test
    @DisplayName("Duplicate email registration is rejected with IllegalArgumentException")
    void testRegister_DuplicateEmail_ThrowsException() {
        RegisterRequest request = RegisterRequest.builder()
                .firstName("Bob")
                .lastName("Jones")
                .email("bob@example.com")
                .password("password123")
                .build();

        when(userRepository.existsByEmail("bob@example.com")).thenReturn(true);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> authService.register(request));
        assertTrue(ex.getMessage().contains("already registered"));
        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("Successful login: authenticates credentials and returns JWT with user summary")
    void testLogin_Success() {
        LoginRequest request = LoginRequest.builder()
                .email("alice@example.com")
                .password("securePassword123")
                .build();

        User user = User.builder()
                .id(1L)
                .email("alice@example.com")
                .firstName("Alice")
                .lastName("Smith")
                .role(UserRole.ROLE_USER)
                .createdAt(Instant.now())
                .build();

        UserPrincipal principal = UserPrincipal.create(user);

        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(authentication);
        when(authentication.getPrincipal()).thenReturn(principal);
        when(jwtTokenProvider.generateToken(authentication)).thenReturn("mock.jwt.token");
        when(jwtTokenProvider.getExpirationMs()).thenReturn(86400000L);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        AuthResponse response = authService.login(request);

        assertNotNull(response);
        assertEquals("mock.jwt.token", response.getToken());
        assertEquals("Bearer", response.getTokenType());
        assertEquals(86400000L, response.getExpiresInMs());
        assertEquals("alice@example.com", response.getUser().getEmail());
    }

    @Test
    @DisplayName("Login with incorrect password propagates BadCredentialsException")
    void testLogin_IncorrectPassword_ThrowsException() {
        LoginRequest request = LoginRequest.builder()
                .email("alice@example.com")
                .password("wrongPassword")
                .build();

        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThrows(BadCredentialsException.class, () -> authService.login(request));
        verify(jwtTokenProvider, never()).generateToken(any());
    }
}
