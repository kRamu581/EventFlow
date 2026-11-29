import React from 'react';
import { Link } from 'react-router-dom';
import { Ticket, ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#0B0F15] text-slate-400 text-sm border-t border-slate-800">
      {/* Main Footer Directory */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="inline-flex items-center gap-2 group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-500 via-pink-500 to-amber-500 flex items-center justify-center text-white shadow-md shadow-rose-950/40">
                <Ticket className="w-4 h-4" />
              </div>
              <span className="font-extrabold text-xl tracking-tight text-white">
                Event<span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-amber-400">Flow</span>
              </span>
            </Link>

            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              Discover. Connect. Experience. EventFlow is the high-concurrency event discovery and reservation platform engineered for zero-oversell seat allocation and real-time inventory integrity.
            </p>

            <div className="pt-2 text-xs text-slate-500 space-y-1">
              <p>HITEC City Innovation Corridor, Hyderabad, India</p>
              <p>Email: <a href="mailto:support@eventflow.com" className="text-slate-400 hover:text-white transition-colors">support@eventflow.com</a></p>
            </div>

            <div className="flex items-center gap-3 pt-3 text-slate-400">
              <a href="https://linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center hover:text-white hover:border-slate-700 transition-colors">
                <span className="text-xs font-bold">in</span>
              </a>
              <a href="https://twitter.com" target="_blank" rel="noreferrer" aria-label="X (Twitter)" className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center hover:text-white hover:border-slate-700 transition-colors">
                <span className="text-xs font-bold">𝕏</span>
              </a>
              <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube" className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center hover:text-white hover:border-slate-700 transition-colors">
                <span className="text-xs font-bold">yt</span>
              </a>
              <a href="https://github.com" target="_blank" rel="noreferrer" aria-label="GitHub" className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center hover:text-white hover:border-slate-700 transition-colors">
                <span className="text-xs font-bold">gh</span>
              </a>
            </div>
          </div>

          {/* Column 1: Explore */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-white">Our Events</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/events" className="hover:text-white transition-colors">Browse All Events</Link>
              </li>
              <li>
                <Link to="/calendar" className="hover:text-white transition-colors">Event Calendar</Link>
              </li>
              <li>
                <Link to="/events" className="hover:text-white transition-colors">Featured Summits</Link>
              </li>
              <li>
                <Link to="/events" className="hover:text-white transition-colors">Workshops & Masterclasses</Link>
              </li>
            </ul>
          </div>

          {/* Column 2: Platform */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-white">Platform</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/login" className="hover:text-white transition-colors">Sign In</Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-white transition-colors">Attendee Registration</Link>
              </li>
              <li>
                <Link to="/organizer" className="hover:text-white transition-colors">Organizer Portal</Link>
              </li>
              <li>
                <Link to="/bookings" className="hover:text-white transition-colors">Manage Reservations</Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Architecture & Guarantees */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-white">Core Guarantees</h4>
            <ul className="space-y-2 text-xs">
              <li className="flex items-center gap-1.5 text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Zero Overselling (G1)</span>
              </li>
              <li className="flex items-center gap-1.5 text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>2-Min TTL Hold Sweeper (G2)</span>
              </li>
              <li className="flex items-center gap-1.5 text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Strict Idempotency Keys (G3)</span>
              </li>
              <li className="flex items-center gap-1.5 text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>DB Invariant Protection (G5)</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Credits */}
        <div className="mt-12 pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            &copy; {new Date().getFullYear()} <span className="text-slate-300 font-semibold">EventFlow</span>. Snovasys Fresher Hiring Challenge 2026.
          </div>
          <div className="flex items-center gap-6">
            <span>Powered by PostgreSQL 16 & Spring Boot 3.3</span>
            <span className="hidden sm:inline">&bull;</span>
            <span>React 19 & Vite</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
