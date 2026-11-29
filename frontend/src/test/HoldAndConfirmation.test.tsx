import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { EventDetailPage } from '../pages/EventDetailPage';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { eventService, holdService, authService } from '../services/api';

vi.mock('../services/api', () => ({
  authService: {
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
  eventService: {
    getEventById: vi.fn(),
  },
  holdService: {
    createHold: vi.fn(),
    confirmHold: vi.fn(),
    cancelHold: vi.fn(),
    getMyHolds: vi.fn(),
  },
  getErrorMessage: (err: any) => err?.message || 'Error occurred',
}));

describe('Hold Creation and Idempotent Confirmation Flow', () => {
  const mockEvent = {
    id: 5,
    title: 'Spring Concurrency Workshop',
    description: 'Learn safe multithreaded transactions in Spring Boot',
    venue: 'Hall A',
    startTime: '2026-12-20T10:00:00Z',
    endTime: '2026-12-20T17:00:00Z',
    organizer: { id: 2, email: 'org@test.com', firstName: 'Mark', lastName: 'Org', role: 'ROLE_ORGANIZER' as const },
    inventory: {
      id: 5,
      eventId: 5,
      capacity: 100,
      availableSeats: 20,
      heldSeats: 0,
      bookedSeats: 80,
      version: 2,
    },
    createdAt: '2026-11-29T10:00:00Z',
    updatedAt: '2026-11-29T10:00:00Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem('token', 'auth-token');
    localStorage.setItem(
      'user',
      JSON.stringify({ id: 1, email: 'user@test.com', firstName: 'John', lastName: 'Doe', role: 'ROLE_USER' })
    );

    vi.mocked(authService.getCurrentUser).mockResolvedValue({
      id: 1,
      email: 'user@test.com',
      firstName: 'John',
      lastName: 'Doe',
      role: 'ROLE_USER',
    });
    vi.mocked(eventService.getEventById).mockResolvedValue(mockEvent);
    vi.mocked(holdService.getMyHolds).mockResolvedValue([]);
  });

  it('creates a seat hold and renders 2-minute countdown timer', async () => {
    const futureExpiry = new Date(Date.now() + 120000).toISOString();
    vi.mocked(holdService.createHold).mockResolvedValueOnce({
      id: 42,
      holdReference: 'hold-uuid-42',
      eventId: 5,
      eventTitle: 'Spring Concurrency Workshop',
      userId: 1,
      quantity: 3,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      expiresAt: futureExpiry,
      remainingSeconds: 120,
    });

    render(
      <MemoryRouter initialEntries={['/events/5']}>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<div>Login Page</div>} />
              <Route path="/events/:eventId" element={<EventDetailPage />} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Spring Concurrency Workshop')).toBeInTheDocument();

    const quantityInput = screen.getByRole('spinbutton');
    fireEvent.change(quantityInput, { target: { value: '3' } });

    const holdButton = screen.getByRole('button', { name: /Hold 3 Seats/i });
    fireEvent.click(holdButton);

    await waitFor(() => {
      expect(holdService.createHold).toHaveBeenCalledWith(5, { quantity: 3 });
      expect(screen.getByText(/Active Seat Hold/i)).toBeInTheDocument();
      expect(screen.getByText(/Temporary Seat Hold Reserved/i)).toBeInTheDocument();
      expect(screen.getAllByText(/hold-uuid-42/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole('button', { name: /Confirm & Book Seats Now/i })).toBeInTheDocument();
    });
  });

  it('confirms hold and reuses the exact same idempotency key upon retry after failure', async () => {
    const futureExpiry = new Date(Date.now() + 120000).toISOString();
    vi.mocked(holdService.createHold).mockResolvedValueOnce({
      id: 42,
      holdReference: 'hold-uuid-42',
      eventId: 5,
      eventTitle: 'Spring Concurrency Workshop',
      userId: 1,
      quantity: 2,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      expiresAt: futureExpiry,
      remainingSeconds: 120,
    });

    render(
      <MemoryRouter initialEntries={['/events/5']}>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<div>Login Page</div>} />
              <Route path="/events/:eventId" element={<EventDetailPage />} />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    await screen.findByText('Spring Concurrency Workshop');

    // Create the hold
    fireEvent.click(screen.getByRole('button', { name: /Hold 1 Seat/i }));
    await screen.findByText(/Active Seat Hold/i);

    // First confirmation attempt fails (e.g. temporary network glitch or timeout)
    vi.mocked(holdService.confirmHold).mockRejectedValueOnce(new Error('Network connection timeout'));

    const confirmButton = screen.getByRole('button', { name: /Confirm & Book Seats Now/i });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(holdService.confirmHold).toHaveBeenCalledTimes(1);
      expect(screen.getAllByText(/Network connection timeout/i).length).toBeGreaterThanOrEqual(1);
    });

    const firstKey = vi.mocked(holdService.confirmHold).mock.calls[0][1];
    expect(firstKey).toContain('confirm-hold-uuid-42');

    // Second confirmation attempt succeeds: MUST reuse the identical idempotency key
    vi.mocked(holdService.confirmHold).mockResolvedValueOnce({
      id: 99,
      bookingReference: 'BK-RETRY-SUCCESS',
      holdReference: 'hold-uuid-42',
      eventId: 5,
      eventTitle: 'Spring Concurrency Workshop',
      eventVenue: 'Hall A',
      eventStartTime: '2026-12-20T10:00:00Z',
      userId: 1,
      userName: 'John Doe',
      quantity: 2,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(holdService.confirmHold).toHaveBeenCalledTimes(2);
      const secondKey = vi.mocked(holdService.confirmHold).mock.calls[1][1];
      // Core guarantee: Key is NEVER regenerated merely because a retry occurred
      expect(secondKey).toBe(firstKey);
      expect(screen.getByText(/Booking Confirmed!/i)).toBeInTheDocument();
      expect(screen.getByText('BK-RETRY-SUCCESS')).toBeInTheDocument();
    });
  });
});
