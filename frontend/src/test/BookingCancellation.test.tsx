import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { bookingService } from '../services/api';

vi.mock('../services/api', () => ({
  authService: {
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
  bookingService: {
    getMyBookings: vi.fn(),
    cancelBooking: vi.fn(),
  },
  getErrorMessage: (err: any) => err?.message || 'Error occurred',
}));

describe('Booking Cancellation Flow Tests', () => {
  const mockBooking = {
    id: 12,
    bookingReference: 'BK-SAMPLE-12',
    holdReference: 'HLD-SAMPLE-12',
    eventId: 3,
    eventTitle: 'DevOps & Cloud Conclave',
    eventVenue: 'Auditorium 1',
    eventStartTime: '2026-12-10T09:00:00Z',
    userId: 1,
    userName: 'John Doe',
    quantity: 2,
    status: 'CONFIRMED' as const,
    createdAt: '2026-11-29T10:00:00Z',
    updatedAt: '2026-11-29T10:00:00Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders user bookings and cancels a confirmed booking with modal confirmation', async () => {
    vi.mocked(bookingService.getMyBookings).mockResolvedValueOnce([mockBooking]);

    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <MyBookingsPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('DevOps & Cloud Conclave')).toBeInTheDocument();
    expect(screen.getByText('BK-SAMPLE-12')).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();

    const cancelButton = screen.getByRole('button', { name: /Cancel Booking/i });
    fireEvent.click(cancelButton);

    // Confirmation dialog should pop up
    expect(await screen.findByText(/Cancel This Booking\?/i)).toBeInTheDocument();
    expect(screen.getByText(/permanently release 2 seat\(s\) back into public inventory/i)).toBeInTheDocument();

    // Mock successful cancellation
    vi.mocked(bookingService.cancelBooking).mockResolvedValueOnce({
      ...mockBooking,
      status: 'CANCELLED',
    });
    // Subsequent fetch returns cancelled status
    vi.mocked(bookingService.getMyBookings).mockResolvedValueOnce([
      { ...mockBooking, status: 'CANCELLED' },
    ]);

    const confirmModalBtn = screen.getByRole('button', { name: /Yes, Cancel Booking/i });
    fireEvent.click(confirmModalBtn);

    await waitFor(() => {
      expect(bookingService.cancelBooking).toHaveBeenCalledWith('BK-SAMPLE-12');
      expect(screen.getByText('CANCELLED')).toBeInTheDocument();
    });
  });
});
