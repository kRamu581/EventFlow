import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { EventResponse } from '../types';
import { eventService, getErrorMessage } from '../services/api';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { getEventImageUrl } from '../utils/eventImages';
import {
  Calendar,
  MapPin,
  User,
  Search,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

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
  const filteredEvents = eventList.filter(
    (e) =>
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
    <div className="bg-white min-h-[calc(100vh-4rem)]">
      {/* Top Page Header */}
      <div className="border-b border-gray-100 bg-[#F8FAFC]/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E11D48] mb-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
                EVENTS
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight leading-tight">
                Discover Events
              </h1>
              <p className="mt-2 text-sm sm:text-base text-gray-600 leading-relaxed">
                Explore upcoming events, workshops and conferences with secure real-time seat reservations.
              </p>
            </div>

            {/* Event Search Input on Desktop Right */}
            <div className="w-full md:w-80 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search events or venues..."
                  className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#E11D48]/15 focus:border-[#E11D48] shadow-xs transition-colors"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Body */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        {/* Loading Skeletons */}
        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white border border-gray-200/90 rounded-2xl overflow-hidden shadow-xs"
              >
                <div className="aspect-[16/10] bg-gray-100 w-full" />
                <div className="p-6 space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="h-4 bg-gray-200 rounded w-1/3" />
                    <div className="h-4 bg-gray-200 rounded w-1/4" />
                  </div>
                  <div className="h-6 bg-gray-200 rounded w-3/4" />
                  <div className="space-y-2">
                    <div className="h-3 bg-gray-100 rounded w-full" />
                    <div className="h-3 bg-gray-100 rounded w-5/6" />
                  </div>
                  <div className="pt-4 border-t border-gray-100 flex justify-between items-center">
                    <div className="h-4 bg-gray-200 rounded w-20" />
                    <div className="h-8 bg-gray-200 rounded-lg w-28" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error State */}
        {!isLoading && errorMessage && (
          <div className="p-8 bg-rose-50/70 border border-rose-200 rounded-2xl text-center max-w-lg mx-auto shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-rose-100 flex items-center justify-center mx-auto mb-3 text-[#E11D48]">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 tracking-tight mb-1">Failed to load events</h3>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">{errorMessage}</p>
            <button
              onClick={() => fetchEvents(currentPage)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gray-900 hover:bg-black text-white rounded-lg text-sm font-semibold transition-colors shadow-xs"
            >
              <RefreshCw className="w-4 h-4" />
              Retry
            </button>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !errorMessage && filteredEvents.length === 0 && (
          <div className="py-16 px-6 text-center bg-white border border-gray-200 rounded-2xl max-w-lg mx-auto shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-gray-50 border border-gray-200/80 flex items-center justify-center mx-auto mb-4 text-gray-400">
              <Calendar className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 tracking-tight mb-1.5">No Events Found</h3>
            <p className="text-sm text-gray-600 max-w-sm mx-auto leading-relaxed mb-6">
              {searchQuery
                ? 'No events match your search query. Try searching for a different title or venue.'
                : 'There are currently no upcoming events scheduled. Please check back soon.'}
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors shadow-xs"
              >
                Clear Search Filter
              </button>
            )}
          </div>
        )}

        {/* 3-Column Event Grid */}
        {!isLoading && !errorMessage && filteredEvents.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((event) => {
              const imageUrl = getEventImageUrl(event.title, event.id);
              return (
                <div
                  key={event.id}
                  className="group bg-white border border-gray-200/90 hover:border-gray-300 rounded-2xl overflow-hidden shadow-xs hover:shadow-sm transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    {/* Event Photo */}
                    <div className="aspect-[16/10] bg-gray-100 overflow-hidden relative border-b border-gray-100">
                      <img
                        src={imageUrl}
                        alt={event.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        loading="lazy"
                      />
                      <div className="absolute top-3 right-3">
                        <AvailabilityBadge inventory={event.inventory} />
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="p-6">
                      <h3 className="text-lg font-bold text-gray-900 tracking-tight group-hover:text-[#E11D48] transition-colors leading-snug mb-2">
                        {event.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-gray-600 line-clamp-2 leading-relaxed mb-5">
                        {event.description}
                      </p>

                      <div className="space-y-2.5 text-xs text-gray-600">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
                          <span className="font-medium text-gray-900">{formatDate(event.startTime)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span>Until {formatDate(event.endTime)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span className="truncate">{event.venue}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span className="truncate">
                            Hosted by {event.organizer?.firstName || 'Event'}{' '}
                            {event.organizer?.lastName || 'Organizer'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="p-6 pt-0 mt-4">
                    <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                      <div className="text-xs text-gray-500">
                        Capacity: <span className="font-semibold text-gray-900">{event.inventory.capacity}</span>
                      </div>
                      <Link
                        to={`/events/${event.id}`}
                        className="inline-flex items-center gap-1 px-4 py-2 bg-gray-900 hover:bg-black text-white text-xs font-semibold rounded-lg shadow-xs transition-colors"
                      >
                        <span>View & Reserve &rarr;</span>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {!isLoading && totalPages > 1 && (
          <div className="mt-12 flex items-center justify-center gap-2">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(0, prev - 1))}
              disabled={currentPage === 0}
              className="p-2 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 text-gray-700 transition-colors shadow-xs"
              aria-label="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm text-gray-600 font-medium px-4">
              Page {currentPage + 1} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1))}
              disabled={currentPage >= totalPages - 1}
              className="p-2 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 text-gray-700 transition-colors shadow-xs"
              aria-label="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
