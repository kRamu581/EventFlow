package com.eventflow.config;

import com.eventflow.dto.event.CreateEventRequest;
import com.eventflow.entity.User;
import com.eventflow.enums.UserRole;
import com.eventflow.repository.EventRepository;
import com.eventflow.repository.UserRepository;
import com.eventflow.security.UserPrincipal;
import com.eventflow.service.event.EventService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Slf4j
@Component
@Profile("dev")
@RequiredArgsConstructor
public class DevDataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final EventRepository eventRepository;
    private final EventService eventService;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        log.info("Dev profile active: Initializing sample data for local testing...");

        // 1. Seed Organizer
        User organizer = userRepository.findByEmail("organizer@eventflow.com").orElseGet(() -> {
            User orgUser = User.builder()
                    .email("organizer@eventflow.com")
                    .passwordHash(passwordEncoder.encode("Password123!"))
                    .firstName("Sarah")
                    .lastName("Connor")
                    .role(UserRole.ROLE_ORGANIZER)
                    .build();
            return userRepository.save(orgUser);
        });

        // 2. Seed Standard User
        userRepository.findByEmail("user@eventflow.com").orElseGet(() -> {
            User regUser = User.builder()
                    .email("user@eventflow.com")
                    .passwordHash(passwordEncoder.encode("Password123!"))
                    .firstName("John")
                    .lastName("Doe")
                    .role(UserRole.ROLE_USER)
                    .build();
            return userRepository.save(regUser);
        });

        // 3. Seed Sample Events if empty
        if (eventRepository.count() == 0) {
            UserPrincipal organizerPrincipal = UserPrincipal.create(organizer);

            eventService.createEvent(
                    CreateEventRequest.builder()
                            .title("Global Cloud & AI Summit 2026")
                            .description("The premier conference for distributed systems, cloud computing, and high-concurrency architectures.")
                            .venue("Convention Center Hall A, San Francisco, CA")
                            .startTime(Instant.now().plus(7, ChronoUnit.DAYS))
                            .endTime(Instant.now().plus(8, ChronoUnit.DAYS))
                            .capacity(100)
                            .build(),
                    organizerPrincipal
            );

            eventService.createEvent(
                    CreateEventRequest.builder()
                            .title("Cybersecurity & Distributed Systems Workshop")
                            .description("Deep dive into transactional guarantees, idempotency protocols, and zero-trust security.")
                            .venue("Tech Hub Auditorium, New York, NY")
                            .startTime(Instant.now().plus(14, ChronoUnit.DAYS))
                            .endTime(Instant.now().plus(14, ChronoUnit.DAYS).plus(4, ChronoUnit.HOURS))
                            .capacity(45)
                            .build(),
                    organizerPrincipal
            );

            eventService.createEvent(
                    CreateEventRequest.builder()
                            .title("React & Next-Gen Web Development Masterclass")
                            .description("Master modern frontend engineering with React 19, Vite, and high-performance SPA design.")
                            .venue("Innovation Campus, Austin, TX")
                            .startTime(Instant.now().plus(21, ChronoUnit.DAYS))
                            .endTime(Instant.now().plus(22, ChronoUnit.DAYS))
                            .capacity(60)
                            .build(),
                    organizerPrincipal
            );

            log.info("Sample events and inventories initialized successfully.");
        }
    }
}
