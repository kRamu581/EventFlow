import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { BookingResponse } from '../types';
import { bookingService, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventTicketModal } from '../components/EventTicketModal';
import {
  Ticket,
  Calendar,
  MapPin,
  Clock,
  AlertCircle,
  Loader2,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Ban,
  RefreshCw,
  QrCode,
} from 'lucide-react';

export const MyBookingsPage: React.FC = () => {
  const { showToast } = useToast();
  const { user } = useAuth();
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Cancellation modal state
  const [selectedBooking, setSelectedBooking] = useState<BookingResponse | null>(null);
  const [ticketBooking, setTicketBooking] = useState<BookingResponse | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const fetchBookings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await bookingService.getMyBookings();
      setBookings(data);
    } catch (err) {
      setErrorMessage(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleCancelBooking = async () => {
    if (!selectedBooking) return;

    setIsCancelling(true);
    try {
      await bookingService.cancelBooking(selectedBooking.bookingReference);
      showToast('Booking cancelled. Seats returned to public availability.', 'info');
      setSelectedBooking(null);
      await fetchBookings();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setIsCancelling(false);
    }
  };

  const formatDate = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="bg-white min-h-[calc(100vh-4rem)] pb-16">
      {/* Top Page Header */}
      <div className="border-b border-gray-100 bg-[#F8FAFC]/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E11D48] mb-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
                RESERVATIONS
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight leading-tight">
                My Bookings
              </h1>
              <p className="mt-2 text-sm sm:text-base text-gray-600 leading-relaxed max-w-2xl">
                Review your confirmed event tickets, access your digital passes, and manage reservations.
              </p>
            </div>

            <Link
              to="/events"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-black text-white text-xs sm:text-sm font-semibold rounded-lg shadow-xs transition-colors self-start md:self-auto"
            >
              <span>Explore More Events &rarr;</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        {/* Loading State */}
        {isLoading && (
          <div className="min-h-[300px] flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#E11D48]" />
            <p className="text-sm font-medium text-gray-500">Loading your reservations...</p>
          </div>
        )}

        {/* Error State */}
        {!isLoading && errorMessage && (
          <div className="p-8 bg-rose-50/70 border border-rose-200 rounded-2xl text-center max-w-lg mx-auto shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-rose-100 flex items-center justify-center mx-auto mb-3 text-[#E11D48]">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 tracking-tight mb-1">Failed to load bookings</h3>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">{errorMessage}</p>
            <button
              onClick={fetchBookings}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-black text-white rounded-lg text-sm font-semibold transition-colors shadow-xs"
            >
              <RefreshCw className="w-4 h-4" />
              Retry
            </button>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !errorMessage && bookings.length === 0 && (
          <div className="py-16 px-6 text-center bg-white border border-gray-200 rounded-2xl max-w-lg mx-auto shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-gray-50 border border-gray-200/80 flex items-center justify-center mx-auto mb-4 text-gray-400">
              <Ticket className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 tracking-tight mb-1.5">No Bookings Yet</h3>
            <p className="text-sm text-gray-600 max-w-sm mx-auto leading-relaxed mb-6">
              You haven't reserved any event tickets yet. Explore upcoming summits, conferences, and workshops to secure your seats.
            </p>
            <Link
              to="/events"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-black text-white rounded-lg text-sm font-semibold transition-colors shadow-xs"
            >
              Discover Events
            </Link>
          </div>
        )}

        {/* Bookings List */}
        {!isLoading && !errorMessage && bookings.length > 0 && (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const isConfirmed = booking.status === 'CONFIRMED';
              return (
                <div
                  key={booking.id}
                  className="bg-white border border-gray-200/90 rounded-2xl p-6 shadow-xs hover:shadow-sm transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                          isConfirmed
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-gray-100 text-gray-600 border border-gray-200'
                        }`}
                      >
                        {isConfirmed ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            CONFIRMED
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5 text-gray-400" />
                            CANCELLED
                          </>
                        )}
                      </span>
                      <span className="font-mono text-xs text-gray-400">
                        Ref: <span className="font-bold text-gray-800">{booking.bookingReference}</span>
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-gray-900 tracking-tight leading-snug">
                      {booking.eventTitle}
                    </h3>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 pt-1">
                      <div className="flex items-center gap-1.5">
                        <Ticket className="w-4 h-4 text-[#E11D48]" />
                        <span className="font-semibold text-gray-900">
                          {booking.quantity} Seat{booking.quantity > 1 ? 's' : ''}
                        </span>
                      </div>
                      {booking.eventStartTime && (
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-gray-400" />
                          <span>{formatDate(booking.eventStartTime)}</span>
                        </div>
                      )}
                      {booking.eventVenue && (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-4 h-4 text-gray-400" />
                          <span className="truncate max-w-xs">{booking.eventVenue}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 text-gray-400">
                        <Clock className="w-4 h-4" />
                        <span>Booked {formatDate(booking.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t md:border-t-0 pt-4 md:pt-0">
                    {isConfirmed && (
                      <button
                        onClick={() => setTicketBooking(booking)}
                        className="px-4 py-2.5 bg-gray-900 hover:bg-black text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#E11D48]" />
                        <span>View Ticket</span>
                      </button>
                    )}

                    <Link
                      to={`/events/${booking.eventId}`}
                      className="p-2.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View Event</span>
                    </Link>

                    {isConfirmed && (
                      <button
                        onClick={() => setSelectedBooking(booking)}
                        className="px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Cancel Booking</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Booking Cancellation Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!selectedBooking}
        title="Cancel This Booking?"
        message={`Are you sure you want to cancel booking ${selectedBooking?.bookingReference}? This will permanently release ${selectedBooking?.quantity} seat(s) back into public inventory.`}
        confirmText="Yes, Cancel Booking"
        cancelText="Keep My Booking"
        isDangerous={true}
        isLoading={isCancelling}
        onConfirm={handleCancelBooking}
        onCancel={() => setSelectedBooking(null)}
      />

      {/* Digital Event Ticket Pass (Apple Wallet Style Modal) */}
      <EventTicketModal
        isOpen={!!ticketBooking}
        onClose={() => setTicketBooking(null)}
        booking={ticketBooking}
        event={null}
        attendeeName={
          ticketBooking?.userName ||
          (user ? `${user.firstName} ${user.lastName}` : undefined)
        }
      />
    </div>
  );
};
