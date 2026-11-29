import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { EventResponse, HoldResponse, BookingResponse } from '../types';
import { eventService, holdService, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { CountdownTimer } from '../components/CountdownTimer';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EventTicketModal } from '../components/EventTicketModal';
import { EVENT_IMAGES, getEventImageUrl } from '../utils/eventImages';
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
  ShieldCheck,
  Building,
  CreditCard,
} from 'lucide-react';

export const EventDetailPage: React.FC = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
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
  const [showTicketModal, setShowTicketModal] = useState(false);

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
      setShowTicketModal(true);
      showToast('Booking successfully confirmed! Digital ticket issued.', 'success');
      await fetchEventDetails();
    } catch (err) {
      const msg = getErrorMessage(err);
      setConfirmationError(msg);
      showToast(msg, 'error');
      // Note: We deliberately DO NOT reset idempotencyKeyRef.current here,
      // so if the user retries, it reuses the exact same key!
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
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#E11D48]" />
        <p className="text-sm font-medium text-gray-500">Loading event details...</p>
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-rose-50/70 border border-rose-200 rounded-2xl text-center shadow-xs">
        <div className="w-12 h-12 rounded-xl bg-rose-100 flex items-center justify-center mx-auto mb-3 text-[#E11D48]">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Event Not Found</h2>
        <p className="text-sm text-gray-600 mb-6 leading-relaxed">{loadError || 'The requested event could not be found.'}</p>
        <Link
          to="/events"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-black text-white rounded-lg text-sm font-semibold transition-colors shadow-xs"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Event Catalog
        </Link>
      </div>
    );
  }

  const isSoldOut = event.inventory.availableSeats <= 0;
  const eventImage = getEventImageUrl(event.title, event.id);

  return (
    <div className="bg-white min-h-[calc(100vh-4rem)] pb-16">
      {/* Top Breadcrumb & Hero */}
      <div className="border-b border-gray-100 bg-[#F8FAFC]/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Event Catalog
          </Link>
        </div>
      </div>

      {/* Hero Banner Container */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <div className="relative rounded-2xl overflow-hidden border border-gray-200 shadow-xs aspect-[18/8] sm:aspect-[2.4/1] bg-gray-900">
          <img
            src={eventImage}
            alt={event.title}
            className="w-full h-full object-cover filter brightness-[0.85]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-gray-950/90 via-gray-950/40 to-transparent flex flex-col justify-end p-6 sm:p-10">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#E11D48] text-white">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  Live Event
                </span>
                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-white/20 backdrop-blur-xs text-white">
                  ID: #{event.id}
                </span>
              </div>
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight mb-2">
                {event.title}
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-gray-200">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-rose-300" />
                  {formatDate(event.startTime)}
                </span>
                <span className="hidden sm:inline text-gray-400">•</span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-gray-300" />
                  {event.venue}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Event Narrative & Details (7 cols) */}
          <div className="lg:col-span-7 space-y-8">
            {/* About The Event */}
            <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-xs">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight mb-4">
                About The Event
              </h2>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed whitespace-pre-line">
                {event.description}
              </p>
            </div>

            {/* Additional Information */}
            <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
              <h3 className="text-lg font-bold text-gray-900 tracking-tight">
                Additional Information
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                    <User className="w-3.5 h-3.5 text-gray-400" />
                    Speakers & Host
                  </div>
                  <p className="font-semibold text-gray-900">
                    {event.organizer?.firstName} {event.organizer?.lastName}
                  </p>
                  <p className="text-xs text-gray-500">{event.organizer?.email}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    Schedule
                  </div>
                  <p className="text-xs text-gray-700">Starts: {formatDate(event.startTime)}</p>
                  <p className="text-xs text-gray-500">Ends: {formatDate(event.endTime)}</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                    <Building className="w-3.5 h-3.5 text-gray-400" />
                    Venue
                  </div>
                  <p className="font-semibold text-gray-900">{event.venue}</p>
                  <p className="text-xs text-gray-500">Verified event hall</p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gray-500">
                    <CreditCard className="w-3.5 h-3.5 text-gray-400" />
                    Admission Cost
                  </div>
                  <p className="font-semibold text-emerald-600">Complimentary Entry</p>
                  <p className="text-xs text-gray-500">Standard general admission</p>
                </div>
              </div>
            </div>

            {/* Curated Gallery Strip (Inspired by Reference #2) */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Venue & Atmosphere Preview
              </h3>
              <div className="grid grid-cols-4 gap-2 sm:gap-3 rounded-2xl overflow-hidden border border-gray-200">
                <img
                  src={EVENT_IMAGES.lightTunnel}
                  alt="Gallery Tunnel"
                  className="w-full aspect-square object-cover hover:scale-105 transition-transform duration-300"
                />
                <img
                  src={EVENT_IMAGES.honeycombCeiling}
                  alt="Gallery Ceiling"
                  className="w-full aspect-square object-cover hover:scale-105 transition-transform duration-300"
                />
                <img
                  src={EVENT_IMAGES.fiberOptics}
                  alt="Gallery Fiber"
                  className="w-full aspect-square object-cover hover:scale-105 transition-transform duration-300"
                />
                <img
                  src={EVENT_IMAGES.glassFacade}
                  alt="Gallery Glass"
                  className="w-full aspect-square object-cover hover:scale-105 transition-transform duration-300"
                />
              </div>
            </div>

            {/* Detailed Real-Time Inventory Card */}
            <AvailabilityBadge inventory={event.inventory} detailed={true} />
          </div>

          {/* Right Column: Sticky Reservation & Hold Panel (5 cols) */}
          <div className="lg:col-span-5 sticky top-24 self-start space-y-6">
            {/* Confirmed Booking Banner */}
            {confirmedBooking && (
              <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-6 text-emerald-950 shadow-xs">
                <div className="flex items-center gap-2.5 mb-2.5 text-emerald-700">
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                  <h3 className="text-lg font-bold">Booking Confirmed!</h3>
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed mb-4">
                  Your seats are permanently secured. Your confirmation reference is ready below.
                </p>

                <div className="bg-white p-4 rounded-xl border border-emerald-200 space-y-2 mb-5 text-xs font-mono">
                  <div>
                    <span className="text-gray-500">Reference:</span>{' '}
                    <span className="font-bold text-emerald-700">{confirmedBooking.bookingReference}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Seats Booked:</span>{' '}
                    <span className="font-bold text-gray-900">{confirmedBooking.quantity}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Attendee:</span>{' '}
                    <span className="text-gray-900">
                      {confirmedBooking.userName ||
                        `${user?.firstName || ''} ${user?.lastName || ''}`.trim() ||
                        'Registered Attendee'}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowTicketModal(true)}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-gray-900 hover:bg-black text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
                  >
                    <Ticket className="w-4 h-4 text-[#E11D48]" />
                    <span>View Digital Ticket Pass</span>
                  </button>

                  <Link
                    to="/bookings"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-2xs transition-colors"
                  >
                    <span>View in My Bookings &rarr;</span>
                  </Link>
                </div>
              </div>
            )}

            {/* Active Hold Box */}
            {activeHold && !confirmedBooking && (
              <div className="bg-white border border-[#E11D48]/30 rounded-2xl p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#E11D48] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#E11D48]" />
                    Active Seat Hold
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                    {activeHold.quantity} {activeHold.quantity === 1 ? 'Seat' : 'Seats'}
                  </span>
                </div>

                {/* TTL Countdown */}
                <CountdownTimer
                  expiresAt={activeHold.expiresAt}
                  onExpired={handleHoldExpired}
                />

                <div className="bg-[#F8FAFC] p-3.5 rounded-xl border border-gray-200 text-xs text-gray-600 space-y-1.5 font-mono">
                  <div>
                    <span className="font-sans font-semibold text-gray-700">Hold Ref:</span>{' '}
                    <span className="text-[11px] text-gray-500">{activeHold.holdReference}</span>
                  </div>
                  <div>
                    <span className="font-sans font-semibold text-gray-700">Idempotency Key:</span>{' '}
                    <span className="text-[11px] text-gray-500 truncate block">{idempotencyKeyRef.current}</span>
                  </div>
                </div>

                {confirmationError && (
                  <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <div>
                      <span className="font-semibold">Confirmation Issue:</span>
                      <p className="mt-0.5">{confirmationError}</p>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleConfirmHold}
                    disabled={isConfirming}
                    className="w-full py-3 px-4 bg-gray-900 hover:bg-black text-white font-bold rounded-lg shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
                  >
                    {isConfirming ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Confirming Booking...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Confirm & Book Seats Now</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCancelHoldModal(true)}
                    disabled={isConfirming}
                    className="w-full py-2.5 px-4 border border-gray-300 hover:bg-gray-50 text-gray-700 font-medium rounded-lg text-xs transition-colors shadow-xs"
                  >
                    Release / Cancel Hold
                  </button>
                </div>
              </div>
            )}

            {/* New Hold Reservation Form */}
            {!activeHold && !confirmedBooking && (
              <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-7 shadow-xs">
                <div className="mb-5">
                  <h2 className="text-xl font-bold text-gray-900 tracking-tight">Reserve Your Seats</h2>
                  <p className="text-xs sm:text-sm text-gray-500 mt-1 leading-relaxed">
                    Seats are temporarily held for 2 minutes while you complete your booking.
                  </p>
                </div>

                {holdError && (
                  <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{holdError}</span>
                  </div>
                )}

                {isSoldOut ? (
                  <div className="p-5 bg-gray-50 border border-gray-200 rounded-xl text-center text-gray-600 text-sm font-medium">
                    This event is currently completely sold out.
                  </div>
                ) : (
                  <form onSubmit={handleCreateHold} className="space-y-5">
                    <div>
                      <div className="flex justify-between items-center mb-1.5">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-gray-700">
                          Number of Seats
                        </label>
                        <span className="text-xs text-gray-500">
                          {event.inventory.availableSeats} available
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="number"
                          min={1}
                          max={Math.min(10, event.inventory.availableSeats)}
                          value={quantity}
                          onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-24 px-3 py-2.5 border border-gray-300 rounded-lg text-center font-bold text-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#E11D48]/15 focus:border-[#E11D48] shadow-xs"
                        />
                        <span className="text-xs text-gray-500 leading-normal">
                          Max {Math.min(10, event.inventory.availableSeats)} seats per reservation
                        </span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isHolding || isSoldOut}
                      className="w-full py-3 px-4 bg-gray-900 hover:bg-black text-white font-bold rounded-lg shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
                    >
                      {isHolding ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Holding Seats...</span>
                        </>
                      ) : (
                        <>
                          <Ticket className="w-4 h-4 text-[#E11D48]" />
                          <span>Hold {quantity} Seat{quantity > 1 ? 's' : ''} (2 min TTL)</span>
                        </>
                      )}
                    </button>

                    <p className="text-[11px] text-gray-400 text-center leading-normal">
                      {isAuthenticated
                        ? 'Holding seats temporarily locks inventory. Unconfirmed holds automatically expire.'
                        : 'You will be redirected to sign in to hold seats.'}
                    </p>
                  </form>
                )}
              </div>
            )}
          </div>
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

      {/* Digital Event Ticket Pass (Apple Wallet Style Modal) */}
      <EventTicketModal
        isOpen={showTicketModal}
        onClose={() => setShowTicketModal(false)}
        booking={confirmedBooking}
        event={event}
        attendeeName={
          confirmedBooking?.userName ||
          (user ? `${user.firstName} ${user.lastName}` : undefined)
        }
      />
    </div>
  );
};
