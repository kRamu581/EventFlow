import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { EventResponse } from '../types';
import { eventService, getErrorMessage } from '../services/api';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { Calendar, MapPin, User, Search, Loader2, AlertCircle, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

export const EventsPage: React.FC = () => {
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const fetchEvents = async (page: number) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await eventService.getEvents(page, 9);
      setEvents(data?.content || []);
      setTotalPages(data?.totalPages || 0);
      setCurrentPage(data?.number || 0);
    } catch (err) {
      setErrorMessage(getErrorMessage(err));
      setEvents([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents(currentPage);
  }, [currentPage]);

  const eventList = Array.isArray(events) ? events : [];
  const filteredEvents = eventList.filter((e) =>
    e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.venue.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (e.description && e.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const formatDate = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Discover Events</h1>
          <p className="text-slate-600 mt-1">
            Browse upcoming limited-capacity events with live seat reservation
          </p>
        </div>

        {/* Search bar */}
        <div className="relative max-w-xs w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events or venues..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-600 shadow-2xs"
          />
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="min-h-[400px] flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
          <p className="text-sm font-medium text-slate-500">Loading events & real-time seat inventory...</p>
        </div>
      )}

      {/* Error state */}
      {!isLoading && errorMessage && (
        <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-center max-w-lg mx-auto">
          <AlertCircle className="w-10 h-10 text-rose-600 mx-auto mb-2" />
          <h3 className="text-lg font-bold text-rose-900 mb-1">Failed to load events</h3>
          <p className="text-sm text-rose-700 mb-4">{errorMessage}</p>
          <button
            onClick={() => fetchEvents(currentPage)}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-sm font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !errorMessage && filteredEvents.length === 0 && (
        <div className="p-12 text-center bg-white border border-slate-200 rounded-2xl max-w-md mx-auto">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-900 mb-1">No Events Found</h3>
          <p className="text-sm text-slate-500">
            {searchQuery
              ? 'No events match your search criteria. Try a different query.'
              : 'There are currently no upcoming events scheduled. Please check back later.'}
          </p>
        </div>
      )}

      {/* Event Cards Grid */}
      {!isLoading && !errorMessage && filteredEvents.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map((event) => (
            <div
              key={event.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <h3 className="text-lg font-bold text-slate-900 leading-snug line-clamp-1">
                    {event.title}
                  </h3>
                  <AvailabilityBadge inventory={event.inventory} />
                </div>

                <p className="text-sm text-slate-600 line-clamp-2 mb-4">
                  {event.description}
                </p>

                <div className="space-y-2 text-xs text-slate-600 mb-6">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-brand-600 shrink-0" />
                    <span className="font-medium text-slate-800">{formatDate(event.startTime)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Until {formatDate(event.endTime)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{event.venue}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Hosted by {event.organizer?.firstName || 'Event'} {event.organizer?.lastName || 'Organizer'}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  Capacity: <span className="font-semibold text-slate-800">{event.inventory?.capacity ?? event.capacity ?? 0}</span>
                </div>
                <Link
                  to={`/events/${event.id}`}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors"
                >
                  View & Reserve &rarr;
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination controls */}
      {!isLoading && totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <button
            onClick={() => setCurrentPage((prev) => Math.max(0, prev - 1))}
            disabled={currentPage === 0}
            className="p-2 border border-slate-300 rounded-xl disabled:opacity-40 hover:bg-slate-50 transition-colors"
            aria-label="Previous Page"
          >
            <ChevronLeft className="w-5 h-5 text-slate-600" />
          </button>
          <span className="text-sm text-slate-600 font-medium px-3">
            Page {currentPage + 1} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1))}
            disabled={currentPage >= totalPages - 1}
            className="p-2 border border-slate-300 rounded-xl disabled:opacity-40 hover:bg-slate-50 transition-colors"
            aria-label="Next Page"
          >
            <ChevronRight className="w-5 h-5 text-slate-600" />
          </button>
        </div>
      )}
    </div>
  );
};
