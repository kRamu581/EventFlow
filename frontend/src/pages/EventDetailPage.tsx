import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { EventResponse, HoldResponse, BookingResponse } from '../types';
import { eventService, holdService, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { CountdownTimer } from '../components/CountdownTimer';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  Calendar,
  MapPin,
  User,
  Clock,
  Ticket,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  ShieldCheck
} from 'lucide-react';

export const EventDetailPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [event, setEvent] = useState<EventResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Hold state
  const [quantity, setQuantity] = useState<number>(1);
  const [activeHold, setActiveHold] = useState<HoldResponse | null>(null);
  const [isHolding, setIsHolding] = useState(false);
  const [holdError, setHoldError] = useState<string | null>(null);

  // Confirmation state
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmationError, setConfirmationError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingResponse | null>(null);

  // Cancellation modal state
  const [showCancelHoldModal, setShowCancelHoldModal] = useState(false);
  const [isCancellingHold, setIsCancellingHold] = useState(false);

  // Idempotency key per logical confirmation attempt
  // Requirement: "Reuse the same key when retrying that same logical request. Never generate a new key merely because a network retry occurred."
  const idempotencyKeyRef = useRef<string | null>(null);

  const fetchEventDetails = useCallback(async () => {
    if (!eventId) return;
    try {
      const data = await eventService.getEventById(Number(eventId));
      setEvent(data);
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    fetchEventDetails();
  }, [fetchEventDetails]);

  // Check if user has an existing active hold for this event
  useEffect(() => {
    if (!isAuthenticated || !eventId) return;

    const checkExistingHold = async () => {
      try {
        const myHolds = await holdService.getMyHolds();
        const existing = myHolds.find(
          (h) => h.eventId === Number(eventId) && h.status === 'ACTIVE' && new Date(h.expiresAt).getTime() > Date.now()
        );
        if (existing) {
          setActiveHold(existing);
          // Initialize or preserve idempotency key for this hold
          if (!idempotencyKeyRef.current) {
            idempotencyKeyRef.current = `confirm-${existing.holdReference}-${Date.now()}`;
          }
        }
      } catch {
        // Ignore failure on background hold check
      }
    };

    checkExistingHold();
  }, [isAuthenticated, eventId]);

  // 1. Create Hold
  const handleCreateHold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/events/${eventId}` } });
      return;
    }

    if (!eventId || !event) return;

    if (quantity < 1 || quantity > event.inventory.availableSeats) {
      setHoldError(`Please choose between 1 and ${event.inventory.availableSeats} seats.`);
      return;
    }

    setIsHolding(true);
    setHoldError(null);
    setConfirmationError(null);

    try {
      const hold = await holdService.createHold(Number(eventId), { quantity });
      setActiveHold(hold);
      // Generate a new idempotency key for this new hold
      idempotencyKeyRef.current = `confirm-${hold.holdReference}-${Date.now()}`;
      showToast(`Reserved ${hold.quantity} seat(s) for 2 minutes!`, 'success');
      // Refresh event inventory availability
      await fetchEventDetails();
    } catch (err) {
      const msg = getErrorMessage(err);
      setHoldError(msg);
      showToast(msg, 'error');
      // Refresh inventory in case seats were taken
      await fetchEventDetails();
    } finally {
      setIsHolding(false);
    }
  };

  // 2. Confirm Hold into Booking (Idempotent)
  const handleConfirmHold = async () => {
    if (!activeHold) return;

    setIsConfirming(true);
    setConfirmationError(null);

    // Ensure idempotency key exists
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `confirm-${activeHold.holdReference}-${Date.now()}`;
    }

    const currentKey = idempotencyKeyRef.current;

    try {
      const booking = await holdService.confirmHold(activeHold.holdReference, currentKey);
      setConfirmedBooking(booking);
      setActiveHold(null);
      showToast('Booking successfully confirmed!', 'success');
      // Refresh inventory
      await fetchEventDetails();
    } catch (err) {
      const msg = getErrorMessage(err);
      setConfirmationError(msg);
      showToast(msg, 'error');
      // Note: We deliberately DO NOT reset idempotencyKeyRef.current here,
      // so if the user clicks "Retry Confirmation", it reuses the exact same key!
    } finally {
      setIsConfirming(false);
    }
  };

  // 3. Cancel Active Hold
  const handleCancelHold = async () => {
    if (!activeHold) return;
    setIsCancellingHold(true);
    try {
      await holdService.cancelHold(activeHold.holdReference);
      setActiveHold(null);
      setShowCancelHoldModal(false);
      showToast('Seat hold released successfully.', 'info');
      await fetchEventDetails();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setIsCancellingHold(false);
    }
  };

  const handleHoldExpired = useCallback(() => {
    if (activeHold) {
      showToast('Your seat hold has expired and seats were released.', 'warning');
      setActiveHold(null);
      fetchEventDetails();
    }
  }, [activeHold, fetchEventDetails, showToast]);

  const formatDate = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleDateString(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
        <p className="text-sm font-medium text-slate-500">Loading event details...</p>
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center">
        <AlertCircle className="w-10 h-10 text-rose-600 mx-auto mb-2" />
        <h2 className="text-xl font-bold text-rose-900 mb-2">Event Not Found</h2>
        <p className="text-sm text-rose-700 mb-6">{loadError || 'The requested event could not be found.'}</p>
        <Link
          to="/events"
          className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-xl text-sm font-medium hover:bg-rose-700"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Events
        </Link>
      </div>
    );
  }

  const isSoldOut = event.inventory.availableSeats <= 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Back button */}
      <Link
        to="/events"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-800 mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Event Catalog
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Event Profile (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brand-50 text-brand-700 border border-brand-200">
                Live Event
              </span>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs text-slate-500">Event ID: #{event.id}</span>
            </div>

            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-4">
              {event.title}
            </h1>

            <p className="text-base text-slate-600 leading-relaxed whitespace-pre-line mb-8">
              {event.description}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-brand-600 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Starts</div>
                  <div className="text-sm font-medium text-slate-900">{formatDate(event.startTime)}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Ends</div>
                  <div className="text-sm font-medium text-slate-900">{formatDate(event.endTime)}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-brand-600 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Venue</div>
                  <div className="text-sm font-medium text-slate-900">{event.venue}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <User className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Organizer</div>
                  <div className="text-sm font-medium text-slate-900">
                    {event.organizer.firstName} {event.organizer.lastName}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Real-Time Inventory Card */}
          <AvailabilityBadge inventory={event.inventory} detailed={true} />
        </div>

        {/* Right Column: Reservation & Hold Actions (1 col) */}
        <div className="space-y-6">
          {/* Confirmed Booking Banner */}
          {confirmedBooking && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 text-emerald-950 shadow-sm animate-scale-up">
              <div className="flex items-center gap-2 mb-2 text-emerald-700">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <h3 className="text-lg font-bold">Booking Confirmed!</h3>
              </div>
              <p className="text-xs text-emerald-800 leading-relaxed mb-4">
                Your seats are permanently secured. Your confirmation reference is ready.
              </p>

              <div className="bg-white p-3.5 rounded-xl border border-emerald-200 space-y-1.5 mb-4 text-xs font-mono">
                <div><span className="text-slate-500">Reference:</span> <span className="font-bold text-emerald-700">{confirmedBooking.bookingReference}</span></div>
                <div><span className="text-slate-500">Seats Booked:</span> <span className="font-bold text-slate-800">{confirmedBooking.quantity}</span></div>
                <div><span className="text-slate-500">Attendee:</span> <span className="text-slate-800">{confirmedBooking.userName}</span></div>
              </div>

              <Link
                to="/bookings"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
              >
                <Ticket className="w-4 h-4" />
                View in My Bookings &rarr;
              </Link>
            </div>
          )}

          {/* Active Hold Box */}
          {activeHold && !confirmedBooking && (
            <div className="bg-white border border-brand-200 rounded-2xl p-6 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-brand-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-brand-600" />
                  Active Seat Hold
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-brand-100 text-brand-800 font-semibold">
                  {activeHold.quantity} {activeHold.quantity === 1 ? 'Seat' : 'Seats'}
                </span>
              </div>

              {/* TTL Countdown */}
              <CountdownTimer
                expiresAt={activeHold.expiresAt}
                onExpired={handleHoldExpired}
              />

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
                <div><span className="font-semibold text-slate-700">Hold Ref:</span> <span className="font-mono text-[11px] text-slate-500">{activeHold.holdReference}</span></div>
                <div><span className="font-semibold text-slate-700">Idempotency Key:</span> <span className="font-mono text-[11px] text-slate-500 truncate block">{idempotencyKeyRef.current}</span></div>
              </div>

              {confirmationError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold">Confirmation Issue:</span>
                    <p className="mt-0.5">{confirmationError}</p>
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={handleConfirmHold}
                  disabled={isConfirming}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
                >
                  {isConfirming ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Confirming Booking...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm & Book Seats Now</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowCancelHoldModal(true)}
                  disabled={isConfirming}
                  className="w-full py-2.5 px-4 border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium rounded-xl text-xs transition-colors"
                >
                  Release / Cancel Hold
                </button>
              </div>
            </div>
          )}

          {/* New Hold Reservation Form */}
          {!activeHold && !confirmedBooking && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-1">Reserve Your Seats</h2>
              <p className="text-xs text-slate-500 mb-6">
                Seats are held atomically for 2 minutes to allow you to confirm your booking.
              </p>

              {holdError && (
                <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{holdError}</span>
                </div>
              )}

              {isSoldOut ? (
                <div className="p-4 bg-slate-100 rounded-xl text-center text-slate-600 text-sm font-medium">
                  This event is currently completely sold out.
                </div>
              ) : (
                <form onSubmit={handleCreateHold} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                      Number of Seats
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min={1}
                        max={Math.min(10, event.inventory.availableSeats)}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-24 px-3 py-2 border border-slate-300 rounded-xl text-center font-bold text-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600"
                      />
                      <span className="text-xs text-slate-500">
                        Max {Math.min(10, event.inventory.availableSeats)} per transaction
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isHolding || isSoldOut}
                    className="w-full py-3 px-4 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
                  >
                    {isHolding ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Holding Seats...</span>
                      </>
                    ) : (
                      <>
                        <Ticket className="w-4 h-4" />
                        <span>Hold {quantity} Seat{quantity > 1 ? 's' : ''} (2 min TTL)</span>
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-slate-400 text-center leading-normal">
                    {isAuthenticated
                      ? 'Seat hold holds inventory in real-time. Unconfirmed holds automatically expire.'
                      : 'You will be asked to sign in before securing your seats.'}
                  </p>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Cancel Hold Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showCancelHoldModal}
        title="Release Active Hold?"
        message="Are you sure you want to cancel this hold? The held seats will immediately become available to other attendees."
        confirmText="Release Seats"
        cancelText="Keep My Hold"
        isDangerous={true}
        isLoading={isCancellingHold}
        onConfirm={handleCancelHold}
        onCancel={() => setShowCancelHoldModal(false)}
      />
    </div>
  );
};
