import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { EventsPage } from '../pages/EventsPage';
import { eventService } from '../services/api';

vi.mock('../services/api', () => ({
  eventService: {
    getEvents: vi.fn(),
  },
  getErrorMessage: (err: any) => err?.message || 'Error',
}));

describe('EventsPage Component Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders event list and displays real-time seat inventory numbers', async () => {
    vi.mocked(eventService.getEvents).mockResolvedValueOnce({
      content: [
        {
          id: 101,
          title: 'Snovasys Tech Summit 2026',
          description: 'Premier tech conference in Hyderabad',
          venue: 'HITEC City Hall',
          startTime: '2026-12-15T09:00:00Z',
          endTime: '2026-12-15T18:00:00Z',
          organizer: { id: 10, email: 'org@eventflow.com', firstName: 'Alice', lastName: 'Org', role: 'ROLE_ORGANIZER' },
          inventory: {
            id: 1,
            eventId: 101,
            capacity: 50,
            availableSeats: 35,
            heldSeats: 5,
            bookedSeats: 10,
            version: 1,
          },
          createdAt: '2026-11-29T10:00:00Z',
          updatedAt: '2026-11-29T10:00:00Z',
        },
      ],
      totalElements: 1,
      totalPages: 1,
      size: 9,
      number: 0,
      first: true,
      last: true,
      empty: false,
    });

    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Discover Events/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Snovasys Tech Summit 2026')).toBeInTheDocument();
      expect(screen.getByText('HITEC City Hall')).toBeInTheDocument();
      expect(screen.getByText(/35 \/ 50 seats left/i)).toBeInTheDocument();
      expect(screen.getByText('View & Reserve →')).toBeInTheDocument();
    });
  });

  it('displays empty state when no events exist', async () => {
    vi.mocked(eventService.getEvents).mockResolvedValueOnce({
      content: [],
      totalElements: 0,
      totalPages: 0,
      size: 9,
      number: 0,
      first: true,
      last: true,
      empty: true,
    });

    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/No Events Found/i)).toBeInTheDocument();
    });
  });

  it('handles API failure and allows retry', async () => {
    vi.mocked(eventService.getEvents).mockRejectedValueOnce(new Error('Network error'));

    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Failed to load events/i)).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
    });
  });
});
