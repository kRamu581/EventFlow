import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { EventResponse } from '../types';
import { eventService, getErrorMessage } from '../services/api';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { EVENT_IMAGES, getEventImageUrl } from '../utils/eventImages';
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  ArrowRight,
  Loader2,
  AlertCircle,
  X,
} from 'lucide-react';

export const CalendarPage: React.FC = () => {
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Calendar current view state (defaulting to December 2026 where sample events are seeded)
  const [currentDate, setCurrentDate] = useState(() => new Date(2026, 11, 1)); // December 2026
  const [activeCategory, setActiveCategory] = useState<'ALL' | 'EVENTFLOW' | 'WORKSHOPS'>('ALL');
  const [selectedEvent, setSelectedEvent] = useState<EventResponse | null>(null);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    setErrorMessage(null);

    eventService
      .getEvents(0, 100)
      .then((res) => {
        if (mounted && res && Array.isArray(res.content)) {
          setEvents(res.content);
        }
      })
      .catch((err) => {
        if (mounted) {
          setErrorMessage(getErrorMessage(err));
        }
      })
      .finally(() => {
        if (mounted) {
          setIsLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Filter events by category
  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (activeCategory === 'ALL') return true;
      if (activeCategory === 'EVENTFLOW') {
        return e.title.toLowerCase().includes('summit') || e.title.toLowerCase().includes('cloud');
      }
      if (activeCategory === 'WORKSHOPS') {
        return e.title.toLowerCase().includes('workshop') || e.title.toLowerCase().includes('masterclass');
      }
      return true;
    });
  }, [events, activeCategory]);

  // Calendar grid calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const prevMonthName = monthNames[(month + 11) % 12];
  const nextMonthName = monthNames[(month + 1) % 12];
  const currentMonthName = monthNames[month];

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sunday

  // Days array for rendering
  const calendarCells = useMemo(() => {
    const cells: { day: number | null; dateStr: string | null; isCurrentMonth: boolean }[] = [];

    // Leading empty days from prev month
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      cells.push({
        day: prevMonthDays - i,
        dateStr: null,
        isCurrentMonth: false,
      });
    }

    // Days in current month
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        day: d,
        dateStr,
        isCurrentMonth: true,
      });
    }

    // Trailing days to fill 35 or 42 cells (full weeks)
    const totalCells = Math.ceil(cells.length / 7) * 7;
    const remaining = totalCells - cells.length;
    for (let d = 1; d <= remaining; d++) {
      cells.push({
        day: d,
        dateStr: null,
        isCurrentMonth: false,
      });
    }

    return cells;
  }, [year, month, daysInMonth, firstDayIndex]);

  // Map events to date strings
  const eventsByDate = useMemo(() => {
    const map: { [key: string]: EventResponse[] } = {};
    filteredEvents.forEach((ev) => {
      const evDate = new Date(ev.startTime);
      const key = `${evDate.getFullYear()}-${String(evDate.getMonth() + 1).padStart(2, '0')}-${String(
        evDate.getDate()
      ).padStart(2, '0')}`;
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    });
    return map;
  }, [filteredEvents]);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedEvent(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedEvent(null);
  };

  const handleToday = () => {
    setCurrentDate(new Date(2026, 11, 1)); // Default sample data year
    setSelectedEvent(null);
  };

  const formatEventTime = (isoString: string) => {
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Color chips based on event type
  const getEventChipStyle = (title: string) => {
    const lower = title.toLowerCase();
    if (lower.includes('cloud') || lower.includes('summit')) {
      return 'bg-purple-900/90 text-white border-purple-800 hover:bg-purple-950';
    }
    if (lower.includes('cyber') || lower.includes('security')) {
      return 'bg-[#E11D48] text-white border-rose-700 hover:bg-rose-800';
    }
    if (lower.includes('react') || lower.includes('web')) {
      return 'bg-amber-600 text-white border-amber-700 hover:bg-amber-700';
    }
    return 'bg-gray-800 text-white border-gray-900 hover:bg-black';
  };

  return (
    <div className="bg-white min-h-[calc(100vh-4rem)] pb-16">
      {/* Hero Banner (Inspired by Reference Screenshot 4) */}
      <div className="relative bg-gray-950 border-b border-gray-800 overflow-hidden">
        <div className="absolute inset-0 opacity-40">
          <img
            src={EVENT_IMAGES.lightTunnel}
            alt="Calendar Background"
            className="w-full h-full object-cover filter brightness-[0.7]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-gray-950 via-gray-950/60 to-transparent" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-rose-300 bg-rose-950/80 border border-rose-800/80 mb-4 shadow-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
            CALENDAR
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            Upcoming Events
          </h1>
          <p className="mt-3 text-sm sm:text-base text-gray-300 max-w-xl mx-auto leading-relaxed">
            Discover scheduled conferences, masterclasses, and executive summits with real-time seat tracking.
          </p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
        {/* Filter Bar & Month Navigation */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-gray-200/90">
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-500 mr-1 hidden sm:inline">
              Filter by Events:
            </span>
            <button
              onClick={() => setActiveCategory('ALL')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeCategory === 'ALL'
                  ? 'bg-gray-900 text-white shadow-xs'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
              }`}
            >
              All Events
            </button>
            <button
              onClick={() => setActiveCategory('EVENTFLOW')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeCategory === 'EVENTFLOW'
                  ? 'bg-[#E11D48] text-white shadow-xs'
                  : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200/60'
              }`}
            >
              EventFlow Summits
            </button>
            <button
              onClick={() => setActiveCategory('WORKSHOPS')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeCategory === 'WORKSHOPS'
                  ? 'bg-purple-900 text-white shadow-xs'
                  : 'bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200/60'
              }`}
            >
              Workshops & Masterclasses
            </button>
          </div>

          {/* Month Navigation */}
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrevMonth}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 hover:text-gray-900 bg-white border border-gray-300 hover:bg-gray-50 transition-colors shadow-2xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>« {prevMonthName}</span>
            </button>

            <span className="text-sm font-bold text-gray-900 px-2 min-w-36 text-center">
              {currentMonthName} {year}
            </span>

            <button
              onClick={handleNextMonth}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 hover:text-gray-900 bg-white border border-gray-300 hover:bg-gray-50 transition-colors shadow-2xs"
            >
              <span>{nextMonthName} »</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={handleToday}
              className="hidden sm:inline-block px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:text-gray-800 hover:bg-gray-100"
            >
              Dec 2026
            </button>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-gray-500">
            <Loader2 className="w-8 h-8 animate-spin text-[#E11D48]" />
            <p className="text-sm font-medium">Loading events calendar...</p>
          </div>
        )}

        {/* Error State */}
        {!isLoading && errorMessage && (
          <div className="my-12 p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center max-w-lg mx-auto">
            <AlertCircle className="w-8 h-8 text-[#E11D48] mx-auto mb-2" />
            <h3 className="text-base font-bold text-gray-900">Unable to load calendar events</h3>
            <p className="text-xs text-gray-600 mt-1">{errorMessage}</p>
          </div>
        )}

        {/* Calendar Grid Container (Matching Screenshot 4) */}
        {!isLoading && !errorMessage && (
          <div className="mt-8 relative">
            <div className="border border-gray-300 rounded-2xl overflow-hidden shadow-xs bg-white">
              {/* Day Headers (Black charcoal bar as in Reference Screenshot 4) */}
              <div className="grid grid-cols-7 bg-[#111827] text-white text-[11px] font-bold uppercase tracking-wider text-center divide-x divide-gray-800">
                {['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'].map((d) => (
                  <div key={d} className="py-3 px-1 sm:px-2">
                    <span className="hidden sm:inline">{d}</span>
                    <span className="sm:hidden">{d.slice(0, 3)}</span>
                  </div>
                ))}
              </div>

              {/* Day Grid Cells */}
              <div className="grid grid-cols-7 divide-x divide-y divide-gray-200 bg-gray-50/50">
                {calendarCells.map((cell, idx) => {
                  const dayEvents = cell.dateStr ? eventsByDate[cell.dateStr] || [] : [];
                  const isToday =
                    cell.isCurrentMonth &&
                    cell.day === 6 &&
                    month === 11 &&
                    year === 2026;

                  return (
                    <div
                      key={idx}
                      className={`min-h-[105px] sm:min-h-[125px] p-1.5 sm:p-2.5 transition-colors flex flex-col justify-between ${
                        cell.isCurrentMonth ? 'bg-white' : 'bg-gray-50/80 text-gray-400'
                      } ${isToday ? 'ring-2 ring-inset ring-[#E11D48]/40' : ''}`}
                    >
                      {/* Day Number Header */}
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs sm:text-sm font-semibold inline-flex items-center justify-center w-6 h-6 rounded-full ${
                            isToday
                              ? 'bg-[#E11D48] text-white font-bold'
                              : cell.isCurrentMonth
                              ? 'text-gray-900'
                              : 'text-gray-400'
                          }`}
                        >
                          {cell.day}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="text-[10px] font-bold text-gray-400 sm:hidden">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      {/* Event Chips List */}
                      <div className="space-y-1.5 mt-1.5 flex-1">
                        {dayEvents.map((ev) => {
                          const chipStyle = getEventChipStyle(ev.title);
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => setSelectedEvent(ev)}
                              className={`w-full text-left px-2 py-1 rounded-md text-[11px] font-semibold leading-tight border transition-all truncate block shadow-2xs ${chipStyle}`}
                              title={`${ev.title} - Click for details`}
                            >
                              <span className="truncate block">{ev.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Event Preview Popover Card (Matching the floating card from Screenshot 4) */}
            {selectedEvent && (
              <div
                role="dialog"
                aria-label="Event Preview"
                className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-scale-up"
              >
                <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-gray-200 relative text-left">
                  {/* Close Button */}
                  <button
                    onClick={() => setSelectedEvent(null)}
                    className="absolute right-3.5 top-3.5 p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                    aria-label="Close preview"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  {/* Popover Thumbnail & Header */}
                  <div className="flex items-start gap-3 mb-3 pr-6">
                    <img
                      src={getEventImageUrl(selectedEvent.title, selectedEvent.id)}
                      alt={selectedEvent.title}
                      className="w-14 h-14 rounded-xl object-cover shrink-0 border border-gray-200"
                    />
                    <div>
                      <div className="inline-block text-[10px] font-bold uppercase tracking-wider text-[#E11D48] mb-0.5">
                        Selected Event
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-gray-900 leading-snug line-clamp-2">
                        {selectedEvent.title}
                      </h3>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="space-y-2 text-xs text-gray-600 bg-gray-50 p-3 rounded-xl border border-gray-200/80 mb-4">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{formatEventTime(selectedEvent.startTime)} - {formatEventTime(selectedEvent.endTime)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">{selectedEvent.venue}</span>
                    </div>
                    <div className="pt-1 flex items-center justify-between">
                      <span className="text-[11px] text-gray-500">Live Availability:</span>
                      <AvailabilityBadge inventory={selectedEvent.inventory} />
                    </div>
                  </div>

                  {/* Action Link */}
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/events/${selectedEvent.id}`}
                      className="flex-1 py-2.5 px-4 bg-gray-900 hover:bg-black text-white text-xs font-semibold rounded-xl shadow-xs transition-colors text-center inline-flex items-center justify-center gap-1.5"
                    >
                      <span>Reserve Seats</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      onClick={() => setSelectedEvent(null)}
                      className="py-2.5 px-3 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-xl transition-colors"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Feature Request Bar (From Screenshot 4) */}
        <div className="mt-8 text-center text-xs text-gray-500">
          Do you have an event you would like featured on our calendar? Email us at{' '}
          <a href="mailto:organizers@eventflow.com" className="text-[#E11D48] hover:underline font-semibold">
            organizers@eventflow.com
          </a>
        </div>

        {/* Bottom CTA Banner (Matching Screenshot 4) */}
        <div className="mt-14 p-8 sm:p-12 rounded-2xl bg-[#F8FAFC] border border-gray-200 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E11D48] mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
            EVENT REGISTRATION
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight mb-3">
            Would You Like To Attend Our Next Event?
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto mb-6 leading-relaxed">
            All tickets are backed by atomic seat holds and verified against our real-time PostgreSQL database.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/events"
              className="w-full sm:w-auto px-6 py-2.5 bg-gray-900 hover:bg-black text-white rounded-lg text-xs sm:text-sm font-semibold shadow-xs transition-colors"
            >
              Browse Event Catalog
            </Link>
            <Link
              to="/register"
              className="w-full sm:w-auto px-6 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs sm:text-sm font-semibold shadow-2xs transition-colors"
            >
              Create Attendee Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
