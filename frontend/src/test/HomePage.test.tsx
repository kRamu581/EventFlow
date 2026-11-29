import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '../pages/HomePage';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../services/api', () => ({
  eventService: {
    getEvents: vi.fn().mockResolvedValue({
      content: [
        {
          id: 1,
          title: 'Global Cloud & AI Summit 2026',
          description: 'The premier conference for distributed systems and cloud computing.',
          venue: 'Convention Center Hall A, San Francisco, CA',
          startTime: '2026-12-06T09:00:00Z',
          endTime: '2026-12-07T18:00:00Z',
          capacity: 100,
          availableSeats: 100,
          heldSeats: 0,
          bookedSeats: 0,
          inventory: {
            id: 1,
            eventId: 1,
            capacity: 100,
            availableSeats: 100,
            heldSeats: 0,
            bookedSeats: 0,
            version: 0,
          },
          organizer: { id: 1, email: 'organizer@eventflow.com', name: 'Sarah Connor' },
          createdAt: '2026-11-29T10:00:00Z',
        },
      ],
      totalPages: 1,
      number: 0,
      totalElements: 1,
    }),
  },
  getErrorMessage: () => 'Error',
}));

describe('HomePage Component Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders hero headline, brand tagline, and main action buttons', async () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <HomePage />
        </ToastProvider>
      </MemoryRouter>
    );

    // Hero Section
    expect(screen.getByRole('heading', { level: 1, name: /discover events that inspire you/i })).toBeInTheDocument();
    expect(screen.getByText(/discover • connect • experience/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /explore events/i })).toHaveAttribute('href', '/events');
    const organizerLinks = screen.getAllByRole('link', { name: /become an organizer/i });
    expect(organizerLinks.length).toBeGreaterThan(0);
    expect(organizerLinks[0]).toHaveAttribute('href', '/register');

    // Editorial About Section
    expect(screen.getByText(/the premier platform for live experiences & concurrency-safe reservations/i)).toBeInTheDocument();

    // Featured Showcase Section
    expect(screen.getByText(/our next event/i)).toBeInTheDocument();

    // Upcoming Events Section
    expect(screen.getByRole('heading', { level: 2, name: /upcoming events/i })).toBeInTheDocument();

    // Testimonials
    expect(screen.getByText(/ananya patel/i)).toBeInTheDocument();
    expect(screen.getByText(/marcus reed/i)).toBeInTheDocument();

    // Spotlight Highlights
    expect(screen.getByRole('heading', { level: 2, name: /event highlights/i })).toBeInTheDocument();

    // Dual CTA Banner
    expect(screen.getByText(/join our eventflow community/i)).toBeInTheDocument();
    expect(screen.getByText(/host an event on eventflow/i)).toBeInTheDocument();
  });
});
