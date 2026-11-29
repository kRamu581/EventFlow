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
    <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-gray-400" />
            Real-Time Inventory Status
          </span>
        </div>
        {isSoldOut ? (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            Sold Out
          </span>
        ) : (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Active Availability
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-3 text-center">
        <div className="bg-[#F8FAFC] p-3 rounded-xl border border-gray-200/80">
          <div className="text-[11px] text-gray-500 font-medium uppercase tracking-wider">Total</div>
          <div className="text-xl font-bold text-gray-900 mt-0.5">{cap}</div>
        </div>
        <div className="bg-emerald-50/50 p-3 rounded-xl border border-emerald-200/60">
          <div className="text-[11px] text-emerald-700 font-medium uppercase tracking-wider">Available</div>
          <div className="text-xl font-bold text-emerald-600 mt-0.5">{avail}</div>
        </div>
        <div className="bg-amber-50/50 p-3 rounded-xl border border-amber-200/60">
          <div className="text-[11px] text-amber-700 font-medium uppercase tracking-wider">Held</div>
          <div className="text-xl font-bold text-amber-600 mt-0.5">{held}</div>
        </div>
        <div className="bg-slate-100/70 p-3 rounded-xl border border-slate-200">
          <div className="text-[11px] text-slate-700 font-medium uppercase tracking-wider">Booked</div>
          <div className="text-xl font-bold text-slate-900 mt-0.5">{booked}</div>
        </div>
      </div>

      {/* Progress Bar of Capacity */}
      <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden flex">
        <div
          title={`Booked: ${booked}`}
          className="bg-gray-900 h-full transition-all duration-300"
          style={{ width: `${cap > 0 ? (booked / cap) * 100 : 0}%` }}
        />
        <div
          title={`Held: ${held}`}
          className="bg-amber-400 h-full transition-all duration-300"
          style={{ width: `${cap > 0 ? (held / cap) * 100 : 0}%` }}
        />
        <div
          title={`Available: ${avail}`}
          className="bg-emerald-500 h-full transition-all duration-300"
          style={{ width: `${cap > 0 ? (avail / cap) * 100 : 0}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
        <div className="flex items-center gap-4 text-[11px]">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Available</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400"></span> Held (TTL)</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-gray-900"></span> Booked</span>
        </div>
        <span className="font-mono text-[11px]">
          Invariant: <strong className={cap === (avail + held + booked) ? 'text-emerald-600' : 'text-rose-600'}>{cap === (avail + held + booked) ? '✓ OK' : '✗ Broken'}</strong>
        </span>
      </div>
    </div>
  );
};
