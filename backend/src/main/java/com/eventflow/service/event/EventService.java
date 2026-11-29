package com.eventflow.service.event;

import com.eventflow.dto.event.CreateEventRequest;
import com.eventflow.dto.event.EventResponse;
import com.eventflow.dto.event.OrganizerSummaryDto;
import com.eventflow.dto.event.UpdateEventRequest;
import com.eventflow.entity.Event;
import com.eventflow.entity.EventInventory;
import com.eventflow.entity.User;
import com.eventflow.exception.ResourceNotFoundException;
import com.eventflow.exception.UnauthorizedOperationException;
import com.eventflow.repository.EventInventoryRepository;
import com.eventflow.repository.EventRepository;
import com.eventflow.repository.UserRepository;
import com.eventflow.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EventService {

    private final EventRepository eventRepository;
    private final EventInventoryRepository inventoryRepository;
    private final UserRepository userRepository;

    @Autowired
    public EventService(
            EventRepository eventRepository,
            EventInventoryRepository inventoryRepository,
            UserRepository userRepository
    ) {
        this.eventRepository = eventRepository;
        this.inventoryRepository = inventoryRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public EventResponse createEvent(CreateEventRequest request, UserPrincipal principal) {
        if (!request.getEndTime().isAfter(request.getStartTime())) {
            throw new IllegalArgumentException("Event end time must be strictly after start time");
        }
        if (request.getCapacity() <= 0) {
            throw new IllegalArgumentException("Capacity must be greater than zero");
        }

        User organizer = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", principal.getId()));

        Event event = Event.builder()
                .title(request.getTitle().trim())
                .description(request.getDescription())
                .venue(request.getVenue().trim())
                .startTime(request.getStartTime())
                .endTime(request.getEndTime())
                .organizer(organizer)
                .build();

        Event savedEvent = eventRepository.save(event);

        // Transactional initialization of inventory (capacity = available, held = 0, booked = 0)
        EventInventory inventory = EventInventory.builder()
                .event(savedEvent)
                .eventId(savedEvent.getId())
                .capacity(request.getCapacity())
                .availableSeats(request.getCapacity())
                .heldSeats(0)
                .bookedSeats(0)
                .version(0L)
                .build();

        EventInventory savedInventory = inventoryRepository.save(inventory);
        savedEvent.setInventory(savedInventory);

        return mapToResponse(savedEvent, savedInventory);
    }

    @Transactional(readOnly = true)
    public Page<EventResponse> getAllEvents(Pageable pageable) {
        return eventRepository.findAllWithInventoryAndOrganizer(pageable)
                .map(event -> mapToResponse(event, event.getInventory()));
    }

    @Transactional(readOnly = true)
    public EventResponse getEventById(Long eventId) {
        Event event = eventRepository.findByIdWithInventoryAndOrganizer(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event", "id", eventId));

        return mapToResponse(event, event.getInventory());
    }

    @Transactional
    public EventResponse updateEvent(Long eventId, UpdateEventRequest request, UserPrincipal principal) {
        Event event = eventRepository.findByIdWithInventoryAndOrganizer(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event", "id", eventId));

        // Server-side ownership validation
        if (!event.getOrganizer().getId().equals(principal.getId())) {
            throw new UnauthorizedOperationException("Only the event organizer can modify this event");
        }

        if (!request.getEndTime().isAfter(request.getStartTime())) {
            throw new IllegalArgumentException("Event end time must be strictly after start time");
        }

        EventInventory inventory = event.getInventory();

        if (request.getCapacity() != null) {
            if (request.getCapacity() <= 0) {
                throw new IllegalArgumentException("Capacity must be greater than zero");
            }

            int activeReserved = inventory.getHeldSeats() + inventory.getBookedSeats();
            if (request.getCapacity() < activeReserved) {
                throw new IllegalStateException(
                        String.format("Cannot reduce capacity to %d; %d seats are already held or booked",
                                request.getCapacity(), activeReserved)
                );
            }

            int capacityDelta = request.getCapacity() - inventory.getCapacity();
            inventory.setCapacity(request.getCapacity());
            inventory.setAvailableSeats(inventory.getAvailableSeats() + capacityDelta);
            inventoryRepository.save(inventory);
        }

        event.setTitle(request.getTitle().trim());
        event.setDescription(request.getDescription());
        event.setVenue(request.getVenue().trim());
        event.setStartTime(request.getStartTime());
        event.setEndTime(request.getEndTime());

        Event updatedEvent = eventRepository.save(event);
        return mapToResponse(updatedEvent, inventory);
    }

    @Transactional
    public void deleteEvent(Long eventId, UserPrincipal principal) {
        Event event = eventRepository.findByIdWithInventoryAndOrganizer(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event", "id", eventId));

        // Server-side ownership validation
        if (!event.getOrganizer().getId().equals(principal.getId())) {
            throw new UnauthorizedOperationException("Only the event organizer can delete this event");
        }

        EventInventory inventory = event.getInventory();
        if (inventory.getHeldSeats() > 0 || inventory.getBookedSeats() > 0) {
            throw new IllegalStateException("Cannot delete event with active holds or confirmed bookings");
        }

        eventRepository.delete(event);
    }

    private EventResponse mapToResponse(Event event, EventInventory inventory) {
        OrganizerSummaryDto organizerDto = OrganizerSummaryDto.builder()
                .id(event.getOrganizer().getId())
                .name(event.getOrganizer().getFirstName() + " " + event.getOrganizer().getLastName())
                .email(event.getOrganizer().getEmail())
                .build();

        return EventResponse.builder()
                .id(event.getId())
                .title(event.getTitle())
                .description(event.getDescription())
                .venue(event.getVenue())
                .startTime(event.getStartTime())
                .endTime(event.getEndTime())
                .organizer(organizerDto)
                .capacity(inventory != null ? inventory.getCapacity() : 0)
                .availableSeats(inventory != null ? inventory.getAvailableSeats() : 0)
                .heldSeats(inventory != null ? inventory.getHeldSeats() : 0)
                .bookedSeats(inventory != null ? inventory.getBookedSeats() : 0)
                .createdAt(event.getCreatedAt())
                .build();
    }
}
