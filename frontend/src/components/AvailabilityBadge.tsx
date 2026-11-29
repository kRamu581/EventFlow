import React from 'react';
import { EventInventory } from '../types';
import { Users } from 'lucide-react';

interface AvailabilityBadgeProps {
  inventory?: Partial<EventInventory>;
  detailed?: boolean;
}

export const AvailabilityBadge: React.FC<AvailabilityBadgeProps> = ({ inventory, detailed = false }) => {
  const cap = inventory?.capacity ?? 0;
  const avail = inventory?.availableSeats ?? 0;
  const held = inventory?.heldSeats ?? 0;
  const booked = inventory?.bookedSeats ?? 0;
  const isSoldOut = avail === 0;

  if (!detailed) {
    if (isSoldOut) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
          Sold Out
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
        {avail} / {cap} seats left
      </span>
    );
  }

  // Detailed breakdown view
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          Real-Time Inventory Status
        </span>
        {isSoldOut ? (
          <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-rose-100 text-rose-800">
            Sold Out
          </span>
        ) : (
          <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-100 text-emerald-800">
            Available
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
          <div className="text-xs text-slate-500 font-medium">Total</div>
          <div className="text-lg font-bold text-slate-900">{cap}</div>
        </div>
        <div className="bg-white p-2.5 rounded-lg border border-emerald-200 shadow-2xs">
          <div className="text-xs text-emerald-700 font-medium">Available</div>
          <div className="text-lg font-bold text-emerald-600">{avail}</div>
        </div>
        <div className="bg-white p-2.5 rounded-lg border border-amber-200 shadow-2xs">
          <div className="text-xs text-amber-700 font-medium">Held</div>
          <div className="text-lg font-bold text-amber-600">{held}</div>
        </div>
        <div className="bg-white p-2.5 rounded-lg border border-indigo-200 shadow-2xs">
          <div className="text-xs text-indigo-700 font-medium">Booked</div>
          <div className="text-lg font-bold text-indigo-600">{booked}</div>
        </div>
      </div>

      {/* Progress Bar of Capacity */}
      <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden flex">
        <div
          title={`Booked: ${booked}`}
          className="bg-indigo-600 h-full transition-all duration-300"
          style={{ width: `${cap > 0 ? (booked / cap) * 100 : 0}%` }}
        />
        <div
          title={`Held: ${held}`}
          className="bg-amber-500 h-full transition-all duration-300"
          style={{ width: `${cap > 0 ? (held / cap) * 100 : 0}%` }}
        />
        <div
          title={`Available: ${avail}`}
          className="bg-emerald-500 h-full transition-all duration-300"
          style={{ width: `${cap > 0 ? (avail / cap) * 100 : 0}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
        <span>Capacity: {cap}</span>
        <span>Invariant Preserved: {cap === (avail + held + booked) ? '✓' : '✗'}</span>
      </div>
    </div>
  );
};
