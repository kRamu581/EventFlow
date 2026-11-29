package com.eventflow.controller.auth;

import com.eventflow.dto.auth.AuthResponse;
import com.eventflow.dto.auth.LoginRequest;
import com.eventflow.dto.auth.RegisterRequest;
import com.eventflow.dto.auth.UserSummaryDto;
import com.eventflow.dto.common.ApiResponse;
import com.eventflow.security.UserPrincipal;
import com.eventflow.service.auth.AuthService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    @Autowired
    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<UserSummaryDto>> register(
            @Valid @RequestBody RegisterRequest request
    ) {
        UserSummaryDto user = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(user, "User registered successfully"));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request
    ) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(ApiResponse.success(response, "Login successful"));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserSummaryDto>> getCurrentUser(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        UserSummaryDto user = authService.getCurrentUserProfile(principal);
        return ResponseEntity.ok(ApiResponse.success(user, "User profile retrieved successfully"));
    }
}
