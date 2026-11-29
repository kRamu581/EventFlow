import React from 'react';
import { BookingResponse, EventResponse } from '../types';
import { X, Share2, Info, CheckCircle2, Printer } from 'lucide-react';

interface EventTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: BookingResponse | null;
  event: EventResponse | null;
  attendeeName?: string;
}

export const EventTicketModal: React.FC<EventTicketModalProps> = ({
  isOpen,
  onClose,
  booking,
  event,
  attendeeName,
}) => {
  if (!isOpen || !booking) return null;

  const eventTitle = booking.eventTitle || event?.title || 'Event Reservation';
  const startTime = event?.startTime || booking.eventStartTime || new Date().toISOString();
  const dateObj = new Date(startTime);

  const dayMonth = dateObj.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

  const finalAttendee =
    attendeeName || booking.userName || 'Registered Attendee';

  const verificationUrl = `https://eventflow.app/verify/${booking.bookingReference}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=4&data=${encodeURIComponent(
    verificationUrl
  )}`;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Event Ticket"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fade-in"
    >
      <div className="relative w-full max-w-sm sm:max-w-[390px] mx-auto my-auto text-gray-900 max-h-[96vh] flex flex-col">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between pb-2 px-1 text-white shrink-0">
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors shadow-xs"
            aria-label="Close ticket modal"
          >
            <X className="w-4 h-4" />
          </button>
          <span className="font-semibold text-xs sm:text-sm tracking-wide text-white/95">
            Event Ticket
          </span>
          <div className="w-7" />
        </div>

        {/* The Digital Pass Card (Matching Image 1) */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-y-auto border border-gray-100 p-5 pt-0 relative">
          {/* Top Notch / Semicircle punch hole (as seen in Apple Wallet passes) */}
          <div className="w-12 h-3.5 bg-black/60 rounded-b-xl mx-auto -mt-0.5 mb-3 shadow-inner" />

          {/* Ticket Header Row */}
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            {/* Left: EventFlow Logo */}
            <div className="flex items-center">
              <img
                src="/eventflow-logo.png"
                alt="EventFlow"
                className="h-6 w-auto object-contain"
              />
            </div>

            {/* Center: Stylized Ticket Script */}
            <div className="font-serif italic font-extrabold text-xl tracking-tight text-gray-900 select-none">
              Ticket
            </div>

            {/* Right: Date & Time in 2 lines */}
            <div className="text-right text-[11px] leading-tight">
              <div className="font-semibold text-gray-900">{dayMonth}</div>
              <div className="text-gray-500 font-mono text-[10px] mt-0.5">{timeStr}</div>
            </div>
          </div>

          {/* Ticket Body Content */}
          <div className="py-3 space-y-3 text-left">
            {/* EVENT */}
            <div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-gray-400">
                EVENT
              </div>
              <div className="text-sm sm:text-base font-bold text-gray-900 tracking-tight leading-snug mt-0.5 truncate">
                {eventTitle}
              </div>
            </div>

            {/* TICKET TYPE / PREISLISTE */}
            <div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-gray-400">
                TICKET CATEGORY
              </div>
              <div className="text-xs font-medium text-gray-800 mt-0.5 flex items-center justify-between">
                <span>Standard Admission, {booking.quantity} {booking.quantity === 1 ? 'Attendee' : 'Attendees'}</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3" />
                  CONFIRMED
                </span>
              </div>
            </div>

            {/* ATTENDEE / KÄUFER */}
            <div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-gray-400">
                ATTENDEE
              </div>
              <div className="text-xs font-semibold text-gray-900 mt-0.5">
                {finalAttendee}
              </div>
            </div>

            {/* BOOKING REFERENCE */}
            <div className="bg-[#F8FAFC] p-2 rounded-lg border border-gray-200/80">
              <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-wider text-gray-400 mb-0.5">
                <span>Reference Code</span>
                <span>Verified</span>
              </div>
              <div className="font-mono text-xs font-semibold text-gray-900 select-all truncate">
                Pass #{booking.bookingReference}
              </div>
            </div>
          </div>

          {/* Prominent Center QR Code */}
          <div className="py-2 flex flex-col items-center justify-center">
            <div className="p-2.5 bg-white border border-gray-200 rounded-xl shadow-2xs relative">
              <img
                src={qrCodeUrl}
                alt={`QR code for ${booking.bookingReference}`}
                className="w-36 h-36 sm:w-40 sm:h-40 object-contain"
                loading="eager"
              />
            </div>

            {/* Bottom Row Icons (Share / Info as in reference) */}
            <div className="w-full flex items-center justify-between px-3 mt-2 text-gray-400">
              <button
                type="button"
                onClick={() => {
                  if (navigator.share) {
                    navigator.share({
                      title: eventTitle,
                      text: `My ticket for ${eventTitle} (Ref: ${booking.bookingReference})`,
                      url: verificationUrl,
                    }).catch(() => {});
                  }
                }}
                className="hover:text-gray-700 transition-colors p-1"
                aria-label="Share ticket"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
              <span className="text-[9px] text-gray-400 tracking-wider uppercase font-mono">
                SCAN AT ENTRANCE
              </span>
              <span className="p-1 text-gray-400" title="Cryptographically verified admission">
                <Info className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          {/* Subtext info */}
          <div className="pt-2 pb-1 border-t border-gray-100 text-center">
            <p className="text-[10px] text-gray-500 leading-normal max-w-xs mx-auto">
              This pass is issued securely by EventFlow with PostgreSQL atomic seat confirmation.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="mt-3 pt-2 flex items-center gap-2">
            <button
              onClick={handlePrint}
              type="button"
              className="flex-1 py-2 px-3 bg-gray-900 hover:bg-black text-white text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Pass</span>
            </button>
            <button
              onClick={onClose}
              type="button"
              className="py-2 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-lg transition-colors shadow-2xs"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
