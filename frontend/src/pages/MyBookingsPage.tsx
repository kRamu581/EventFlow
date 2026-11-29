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
  Ban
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">My Bookings</h1>
        <p className="text-slate-600 mt-1">
          Review your reserved event tickets and manage booking confirmations
        </p>
      </div>

      {isLoading && (
        <div className="min-h-[400px] flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
          <p className="text-sm font-medium text-slate-500">Loading your bookings...</p>
        </div>
      )}

      {!isLoading && errorMessage && (
        <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-center max-w-lg mx-auto">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto mb-2" />
          <h3 className="text-lg font-bold text-rose-900 mb-1">Failed to load bookings</h3>
          <p className="text-sm text-rose-700 mb-4">{errorMessage}</p>
          <button
            onClick={fetchBookings}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !errorMessage && bookings.length === 0 && (
        <div className="p-12 text-center bg-white border border-slate-200 rounded-2xl max-w-md mx-auto shadow-2xs">
          <Ticket className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-900 mb-1">No Bookings Found</h3>
          <p className="text-sm text-slate-500 mb-6">
            You have not booked any event tickets yet. Explore upcoming events and reserve your seats now!
          </p>
          <Link
            to="/events"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors"
          >
            Browse Events &rarr;
          </Link>
        </div>
      )}

      {!isLoading && !errorMessage && bookings.length > 0 && (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const isConfirmed = booking.status === 'CONFIRMED';

            return (
              <div
                key={booking.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs hover:shadow-sm transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                        isConfirmed
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {isConfirmed ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          CONFIRMED
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-slate-500" />
                          CANCELLED
                        </>
                      )}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      Ref: <span className="font-bold text-slate-700">{booking.bookingReference}</span>
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-slate-900">
                    {booking.eventTitle}
                  </h3>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                    <div className="flex items-center gap-1.5">
                      <Ticket className="w-4 h-4 text-brand-600" />
                      <span className="font-semibold text-slate-800">{booking.quantity} Seat{booking.quantity > 1 ? 's' : ''}</span>
                    </div>
                    {booking.eventStartTime && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        <span>{formatDate(booking.eventStartTime)}</span>
                      </div>
                    )}
                    {booking.eventVenue && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-slate-400" />
                        <span>{booking.eventVenue}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-slate-400">
                      <Clock className="w-4 h-4" />
                      <span>Booked {formatDate(booking.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t md:border-t-0 pt-4 md:pt-0">
                  {isConfirmed && (
                    <button
                      onClick={() => setTicketBooking(booking)}
                      className="px-3.5 py-2 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                    >
                      <Ticket className="w-3.5 h-3.5 text-[#E11D48]" />
                      <span>View Ticket</span>
                    </button>
                  )}

                  <Link
                    to={`/events/${booking.eventId}`}
                    className="p-2 text-slate-600 hover:text-gray-900 hover:bg-slate-100 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Event</span>
                  </Link>

                  {isConfirmed && (
                    <button
                      onClick={() => setSelectedBooking(booking)}
                      className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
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
