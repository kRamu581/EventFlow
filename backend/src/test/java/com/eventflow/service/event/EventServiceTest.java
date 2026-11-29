package com.eventflow.service.event;

import com.eventflow.dto.event.CreateEventRequest;
import com.eventflow.dto.event.EventResponse;
import com.eventflow.dto.event.UpdateEventRequest;
import com.eventflow.entity.Event;
import com.eventflow.entity.EventInventory;
import com.eventflow.entity.User;
import com.eventflow.enums.UserRole;
import com.eventflow.exception.UnauthorizedOperationException;
import com.eventflow.repository.EventInventoryRepository;
import com.eventflow.repository.EventRepository;
import com.eventflow.repository.UserRepository;
import com.eventflow.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EventServiceTest {

    @Mock
    private EventRepository eventRepository;

    @Mock
    private EventInventoryRepository inventoryRepository;

    @Mock
    private UserRepository userRepository;

    private EventService eventService;

    private User organizer;
    private UserPrincipal organizerPrincipal;
    private UserPrincipal otherUserPrincipal;

    @BeforeEach
    void setUp() {
        eventService = new EventService(eventRepository, inventoryRepository, userRepository);

        organizer = User.builder()
                .id(100L)
                .email("organizer@example.com")
                .firstName("Event")
                .lastName("Organizer")
                .role(UserRole.ROLE_ORGANIZER)
                .build();

        organizerPrincipal = UserPrincipal.create(organizer);

        User normalUser = User.builder()
                .id(200L)
                .email("user@example.com")
                .firstName("Normal")
                .lastName("User")
                .role(UserRole.ROLE_USER)
                .build();

        otherUserPrincipal = UserPrincipal.create(normalUser);
    }

    @Test
    @DisplayName("Create event initializes event and inventory with capacity invariant in one transaction")
    void testCreateEvent_Success() {
        Instant start = Instant.now().plus(1, ChronoUnit.DAYS);
        Instant end = start.plus(2, ChronoUnit.HOURS);

        CreateEventRequest request = CreateEventRequest.builder()
                .title("Tech Conference 2026")
                .description("Annual Developer Summit")
                .venue("Hall A")
                .startTime(start)
                .endTime(end)
                .capacity(500)
                .build();

        when(userRepository.findById(100L)).thenReturn(Optional.of(organizer));

        Event savedEvent = Event.builder()
                .id(1L)
                .title(request.getTitle())
                .description(request.getDescription())
                .venue(request.getVenue())
                .startTime(start)
                .endTime(end)
                .organizer(organizer)
                .build();

        EventInventory savedInventory = EventInventory.builder()
                .eventId(1L)
                .event(savedEvent)
                .capacity(500)
                .availableSeats(500)
                .heldSeats(0)
                .bookedSeats(0)
                .version(0L)
                .build();

        when(eventRepository.save(any(Event.class))).thenReturn(savedEvent);
        when(inventoryRepository.save(any(EventInventory.class))).thenReturn(savedInventory);

        EventResponse response = eventService.createEvent(request, organizerPrincipal);

        assertNotNull(response);
        assertEquals(1L, response.getId());
        assertEquals("Tech Conference 2026", response.getTitle());
        assertEquals(500, response.getCapacity());
        assertEquals(500, response.getAvailableSeats());
        assertEquals(0, response.getHeldSeats());
        assertEquals(0, response.getBookedSeats());

        ArgumentCaptor<EventInventory> invCaptor = ArgumentCaptor.forClass(EventInventory.class);
        verify(inventoryRepository).save(invCaptor.capture());
        EventInventory capturedInv = invCaptor.getValue();
        assertEquals(500, capturedInv.getCapacity());
        assertEquals(500, capturedInv.getAvailableSeats());
        assertEquals(0, capturedInv.getHeldSeats());
        assertEquals(0, capturedInv.getBookedSeats());
    }

    @Test
    @DisplayName("Create event with invalid date range is rejected")
    void testCreateEvent_InvalidDateRange_ThrowsException() {
        Instant start = Instant.now().plus(1, ChronoUnit.DAYS);
        Instant end = start.minus(1, ChronoUnit.HOURS); // end before start

        CreateEventRequest request = CreateEventRequest.builder()
                .title("Bad Event")
                .venue("Venue")
                .startTime(start)
                .endTime(end)
                .capacity(100)
                .build();

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> eventService.createEvent(request, organizerPrincipal));
        assertTrue(ex.getMessage().contains("strictly after start time"));
    }

    @Test
    @DisplayName("Create event with zero or negative capacity is rejected")
    void testCreateEvent_InvalidCapacity_ThrowsException() {
        Instant start = Instant.now().plus(1, ChronoUnit.DAYS);
        Instant end = start.plus(2, ChronoUnit.HOURS);

        CreateEventRequest request = CreateEventRequest.builder()
                .title("Bad Capacity Event")
                .venue("Venue")
                .startTime(start)
                .endTime(end)
                .capacity(0)
                .build();

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> eventService.createEvent(request, organizerPrincipal));
        assertTrue(ex.getMessage().contains("greater than zero"));
    }

    @Test
    @DisplayName("Update event enforces ownership; unauthorized user is rejected")
    void testUpdateEvent_UnauthorizedUser_ThrowsException() {
        Event event = Event.builder()
                .id(1L)
                .organizer(organizer)
                .build();

        when(eventRepository.findByIdWithInventoryAndOrganizer(1L)).thenReturn(Optional.of(event));

        UpdateEventRequest request = UpdateEventRequest.builder()
                .title("Updated Title")
                .venue("Venue")
                .startTime(Instant.now().plus(1, ChronoUnit.DAYS))
                .endTime(Instant.now().plus(2, ChronoUnit.DAYS))
                .build();

        assertThrows(UnauthorizedOperationException.class,
                () -> eventService.updateEvent(1L, request, otherUserPrincipal));
    }

    @Test
    @DisplayName("Update event prevents capacity reduction below existing reservations")
    void testUpdateEvent_CapacityReductionBelowReservations_ThrowsException() {
        Instant start = Instant.now().plus(1, ChronoUnit.DAYS);
        Instant end = start.plus(2, ChronoUnit.HOURS);

        Event event = Event.builder()
                .id(1L)
                .organizer(organizer)
                .startTime(start)
                .endTime(end)
                .build();

        EventInventory inventory = EventInventory.builder()
                .eventId(1L)
                .capacity(100)
                .availableSeats(40)
                .heldSeats(20)
                .bookedSeats(40) // 20 held + 40 booked = 60 active reservations
                .build();
        event.setInventory(inventory);

        when(eventRepository.findByIdWithInventoryAndOrganizer(1L)).thenReturn(Optional.of(event));

        UpdateEventRequest request = UpdateEventRequest.builder()
                .title("Updated Title")
                .venue("Venue")
                .startTime(start)
                .endTime(end)
                .capacity(50) // 50 is less than 60 active reservations
                .build();

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> eventService.updateEvent(1L, request, organizerPrincipal));
        assertTrue(ex.getMessage().contains("Cannot reduce capacity"));
    }

    @Test
    @DisplayName("Delete event with active holds or confirmed bookings is rejected")
    void testDeleteEvent_WithActiveReservations_ThrowsException() {
        Event event = Event.builder()
                .id(1L)
                .organizer(organizer)
                .build();

        EventInventory inventory = EventInventory.builder()
                .eventId(1L)
                .capacity(100)
                .availableSeats(90)
                .heldSeats(10) // 10 active held seats
                .bookedSeats(0)
                .build();
        event.setInventory(inventory);

        when(eventRepository.findByIdWithInventoryAndOrganizer(1L)).thenReturn(Optional.of(event));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> eventService.deleteEvent(1L, organizerPrincipal));
        assertTrue(ex.getMessage().contains("Cannot delete event with active holds or confirmed bookings"));
        verify(eventRepository, never()).delete(any());
    }

    @Test
    @DisplayName("Delete event with zero active reservations succeeds")
    void testDeleteEvent_Success() {
        Event event = Event.builder()
                .id(1L)
                .organizer(organizer)
                .build();

        EventInventory inventory = EventInventory.builder()
                .eventId(1L)
                .capacity(100)
                .availableSeats(100)
                .heldSeats(0)
                .bookedSeats(0)
                .build();
        event.setInventory(inventory);

        when(eventRepository.findByIdWithInventoryAndOrganizer(1L)).thenReturn(Optional.of(event));

        eventService.deleteEvent(1L, organizerPrincipal);
        verify(eventRepository).delete(event);
    }
}
