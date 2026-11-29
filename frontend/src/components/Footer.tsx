import React from 'react';
import { Link } from 'react-router-dom';
import { Ticket, ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#111827] text-gray-400 text-xs border-t border-gray-800">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-[#E11D48] flex items-center justify-center text-white">
                <Ticket className="w-3 h-3" />
              </div>
              <span className="font-bold text-sm tracking-tight text-white">
                Event<span className="text-[#E11D48]">Flow</span>
              </span>
            </Link>

            <p className="text-gray-400 max-w-sm leading-relaxed text-xs">
              A modern, concurrency-safe event reservation platform. Real-time availability, automatic expired hold cleanup, and guaranteed seat integrity.
            </p>

            <p className="text-gray-500 pt-1 text-[11px]">
              Hyderabad Innovation Corridor &bull; support@eventflow.com
            </p>
          </div>

          {/* Column 1: Explore */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-200">Events</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/events" className="hover:text-white transition-colors">Browse Events</Link>
              </li>
              <li>
                <Link to="/calendar" className="hover:text-white transition-colors">Calendar</Link>
              </li>
              <li>
                <Link to="/events" className="hover:text-white transition-colors">Summits & Keynotes</Link>
              </li>
              <li>
                <Link to="/events" className="hover:text-white transition-colors">Technical Workshops</Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Platform */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-200">Platform</h4>
            <ul className="space-y-2">
              <li>
                <Link to="/login" className="hover:text-white transition-colors">Sign In</Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">Create Account</Link>
              </li>
              <li>
                <Link to="/organizer" className="hover:text-white transition-colors">Organizer Portal</Link>
              </li>
              <li>
                <Link to="/bookings" className="hover:text-white transition-colors">My Reservations</Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Guarantees */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-200">Guarantees</h4>
            <ul className="space-y-2 text-gray-400">
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Zero Overselling (G1)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>2-Min TTL Hold Sweeper (G2)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Idempotent Booking (G3)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Invariant Protection (G5)</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Credits */}
        <div className="mt-12 pt-6 border-t border-gray-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-gray-500">
          <div>
            &copy; {new Date().getFullYear()} EventFlow. Snovasys Fresher Hiring Challenge.
          </div>
          <div className="flex items-center gap-4">
            <span>PostgreSQL 16 &amp; Spring Boot 3.3</span>
            <span>&bull;</span>
            <span>React 19 &amp; Vite</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
